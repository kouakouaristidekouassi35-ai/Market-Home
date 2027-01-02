import 'server-only'
import type { TransactionSql } from 'postgres'
import { audit, notify, system } from '../db'
import { METHODS, date, isRestaurantType, type Method } from '../format'
import { NEED_EMAIL, launch, newReference, payer, providerFor, providers } from './registry'
import type { Charge, ProviderEvent } from './types'

export const HOME = '/partenaire/abonnement'
const day = (d: Date) => date(d, { dateStyle: 'long' })
/** Prix mensuel, réglable dans l'administration. */
export const readPrice = (v: string | undefined) => { const n = Number(v); return Number.isInteger(n) && n >= 100 ? n : 5000 }

/** Un mois de vente. Payer en avance prolonge la période en cours. Aucun prélèvement automatique. */
export async function openSubscription(partnerId: string, userId: string, method: Method): Promise<{ url: string } | { error: string }> {
  const provider = providerFor(method)
  if (!provider) return { error: `${METHODS[method]} n’est pas encore disponible.` }
  const who = await payer(userId, provider)
  if (!who) return { error: NEED_EMAIL }
  const made = await system(async (tx) => {
    const [p] = await tx`select name, type, status, is_house, is_demo, setting('abonnement_vendeur') as price, setting('market_place') = 'non' as ferme from partners where id = ${partnerId} for update`
    if (!p || p.is_house || p.is_demo) return { error: 'Ce commerce n’a pas d’abonnement à payer.' }
    if (p.status !== 'approved') return { error: 'L’abonnement se paie une fois votre commerce validé par Market Home.' }
    if (p.ferme && !isRestaurantType(p.type)) return { error: 'Le Market Place est fermé pour le moment : rien à payer.' }
    const old = await tx<Charge[]>`update subscriptions set status = 'cancelled', updated_at = now() where partner_id = ${partnerId} and status in ('pending','processing') returning *`
    const [s] = await tx<Charge[]>`insert into subscriptions(reference, partner_id, user_id, method, provider, amount, is_sandbox)
      values (${newReference('MHA')}, ${partnerId}, ${userId}, ${method}, ${provider.key}, ${readPrice(p.price)}, ${provider.sandbox}) returning *`
    return { s, old }
  })
  if ('error' in made) return { error: made.error! }
  await Promise.allSettled(made.old.map((o) => providers[o.provider]?.expire?.(o)))
  return launch('subscriptions', made.s, provider, who, HOME, 'Abonnement vendeur Market Home, 1 mois')
}

/** Suite d'une notification authentifiée portant sur un abonnement. Appelé dans la transaction de `applyEvent`. */
export async function applySubscription(tx: TransactionSql, provider: string, e: ProviderEvent): Promise<string> {
  const [found] = await tx`select partner_id from subscriptions where reference = ${e.reference} and provider = ${provider}`
  if (!found) return 'unknown_reference'
  const [partner] = await tx`select id, free_until from partners where id = ${found.partner_id} for update`
  const [s] = await tx`select * from subscriptions where reference = ${e.reference} for update`
  if (s.status === 'succeeded') return 'already_succeeded'
  if (e.status !== 'succeeded') {
    const r = await tx`update subscriptions set status = ${e.status}, error = ${e.error ?? null}, updated_at = now() where id = ${s.id} and status in ('pending','processing') returning id`
    return r.length ? e.status : 'ignored'
  }
  if (e.currency !== 'XOF' || e.amount !== s.amount) {
    await audit(tx, null, 'abonnement.montant_incoherent', 'subscriptions', s.id, { attendu: s.amount, recu: e.amount, devise: e.currency })
    return 'amount_mismatch'
  }
  // Un mois payé en test ne s'ajoute jamais à un mois payé pour de vrai
  const [last] = await tx`select max(period_end) as end from subscriptions where partner_id = ${partner.id} and status = 'succeeded' and is_sandbox = ${s.is_sandbox}`
  const [done] = await tx`update subscriptions set status = 'succeeded', error = null, method = coalesce(${e.method ?? null}::payment_method, method), updated_at = now(),
      period_start = greatest(now(), ${last.end}::timestamptz, ${partner.free_until}::timestamptz), period_end = greatest(now(), ${last.end}::timestamptz, ${partner.free_until}::timestamptz) + interval '1 month' where id = ${s.id} returning period_end`
  await tx`update partners set paid_until = ${done.period_end} where id = ${partner.id}`
  for (const m of await tx`select user_id from partner_members where partner_id = ${partner.id}`)
    await notify(tx, m.user_id, 'Abonnement actif', `Vos articles sont en vente jusqu’au ${day(done.period_end)}.`, HOME)
  await audit(tx, null, 'abonnement.paye', 'partners', partner.id, { reference: s.reference, montant: s.amount })
  return 'succeeded'
}

/** En mode réel, seuls les abonnements réellement payés donnent le droit de vendre. */
export const dropTestSubscriptions = () => system((tx) => tx`update partners p set paid_until = greatest(r.until, p.free_until)
  from (select x.id, max(s.period_end) filter (where not s.is_sandbox) as until from partners x join subscriptions s on s.partner_id = x.id and s.status = 'succeeded' group by x.id) r
  where r.id = p.id and p.paid_until is distinct from greatest(r.until, p.free_until)`)

/** Prévient le vendeur cinq jours avant la fin, puis le jour où ses articles sortent de la vente. */
export const remindSubscriptions = () => system(async (tx) => {
  const list = await tx`select s.id, s.partner_id, s.period_end, s.period_end <= now() as over from subscriptions s join partners p on p.id = s.partner_id and p.paid_until = s.period_end
    where s.status = 'succeeded' and p.status = 'approved' and ((s.reminded = 0 and s.period_end <= now() + interval '5 days') or (s.reminded = 1 and s.period_end <= now())) order by s.period_end limit 100 for update of s skip locked`
  for (const s of list) {
    await tx`update subscriptions set reminded = ${s.over ? 2 : 1} where id = ${s.id}`
    for (const m of await tx`select user_id from partner_members where partner_id = ${s.partner_id}`)
      await notify(tx, m.user_id, s.over ? 'Abonnement terminé' : 'Votre abonnement se termine bientôt', s.over ? 'Vos articles ne sont plus en vente. Renouvelez votre abonnement pour les remettre en ligne.' : `Renouvelez avant le ${day(s.period_end)} pour rester en vente.`, HOME)
  }
  // Fin du mois offert, quand rien n'a encore été payé pour la suite
  const offered = await tx`select id, free_until, free_until <= now() as over from partners where status = 'approved' and paid_until = free_until and ((free_reminded = 0 and free_until <= now() + interval '5 days') or (free_reminded = 1 and free_until <= now())) order by free_until limit 100 for update skip locked`
  for (const p of offered) {
    await tx`update partners set free_reminded = ${p.over ? 2 : 1} where id = ${p.id}`
    for (const m of await tx`select user_id from partner_members where partner_id = ${p.id}`)
      await notify(tx, m.user_id, p.over ? 'Mois offert terminé' : 'Votre mois offert se termine bientôt', p.over ? 'Vos articles ne sont plus en vente. Payez votre abonnement pour les remettre en ligne.' : `Payez votre abonnement avant le ${day(p.free_until)} pour rester en vente.`, HOME)
  }
  return list.length + offered.length
})
