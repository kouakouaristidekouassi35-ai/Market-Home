import 'server-only'
import { audit, notify, system, type Tx } from '../db'
import { METHODS, type Method } from '../format'
import { NEED_EMAIL, launch, newReference, payer, providerFor, providers } from './registry'
import { applySubscription } from './subscriptions'
import type { Charge, PaymentRow, ProviderEvent } from './types'

export { availableMethods, isLive, providerFor, providers } from './registry'

/** Ouvre une tentative de paiement pour un checkout. Une seule peut être ouverte à la fois (contrainte en base). */
export async function openPayment(checkoutId: string, userId: string, method: Method): Promise<{ url: string } | { error: string }> {
  const provider = providerFor(method)
  if (!provider) return { error: `${METHODS[method]} n’est pas encore disponible.` }
  const who = await payer(userId, provider)
  if (!who) return { error: NEED_EMAIL }
  const made = await system(async (tx) => {
    const [c] = await tx`select * from checkouts where id = ${checkoutId} and user_id = ${userId} for update`
    if (!c) return { error: 'Commande introuvable.' }
    const [due] = await tx`select coalesce(sum(total), 0)::int as amount, array_agg(id) as ids, bool_or(expires_at < now()) as late from orders where checkout_id = ${c.id} and status = 'pending'`
    if (!due.amount || due.late) return { error: 'Cette commande n’attend plus de paiement.' }
    const old = await tx<PaymentRow[]>`update payments set status = 'cancelled', updated_at = now() where checkout_id = ${c.id} and status in ('pending','processing') returning *`
    const [p] = await tx<PaymentRow[]>`insert into payments(reference, checkout_id, user_id, method, provider, amount, order_ids, is_sandbox)
      values (${newReference('MHP')}, ${c.id}, ${userId}, ${method}, ${provider.key}, ${due.amount}, ${due.ids}::uuid[], ${provider.sandbox}) returning *`
    return { p, old }
  })
  if ('error' in made) return { error: made.error! }
  const { p, old } = made
  await Promise.allSettled(old.map((o) => providers[o.provider]?.expire?.(o)))
  return launch('payments', p, provider, who, `/commande/${checkoutId}`, 'Commande Market Home')
}

/** Paiements et abonnements récents que le prestataire n'a pas encore confirmés.
 *  Le tour de rôle se fait par client : ouvrir beaucoup de paiements ne repousse jamais ceux des autres. */
export const openCharges = (provider: string, want: { reference?: string; amount?: number } = {}) => system((tx) => tx<Charge[]>`select id, reference, amount, method, provider, provider_ref, status from (
  select c.*, row_number() over (partition by user_id order by (status in ('pending','processing')) desc, created_at desc) as turn from (
    select id, reference, amount, method, provider, provider_ref, status, user_id, created_at, checked_at from payments where provider = ${provider} and provider_ref is not null and status not in ('succeeded','refunded','partially_refunded') and created_at > now() - interval '2 days'
    union all select id, reference, amount, method, provider, provider_ref, status, user_id, created_at, checked_at from subscriptions where provider = ${provider} and provider_ref is not null and status <> 'succeeded' and created_at > now() - interval '2 days'
  ) c where ${want.reference ? tx`reference = ${want.reference}` : want.amount ? tx`amount = ${want.amount}` : tx`true`}
  ) c order by ${want.amount ? tx`turn, created_at desc` : tx`checked_at nulls first, turn, created_at`} limit 100`)
/** Rattrape une notification perdue ou en retard : on demande l'état au prestataire.
 *  Un même paiement est relu au plus une fois toutes les 10 secondes, quel que soit le nombre de pages ouvertes. */
export async function recheck(p: Charge) {
  const provider = providers[p.provider]
  if (!provider?.check || !provider.configured()) return
  try {
    const [mine] = await system((tx) => tx`update ${tx(p.reference.startsWith('MHA') ? 'subscriptions' : 'payments')} set checked_at = now() where id = ${p.id} and (checked_at is null or checked_at < now() - interval '10 seconds') returning id`)
    if (!mine) return
    const e = await provider.check(p)
    if (e) return await applyEvent(p.provider, e)
  } catch (e) { console.error('Relecture du paiement impossible', p.reference, e) }
}
export async function recheckAll() {
  for (const p of Object.values(providers)) if (p.check && p.configured()) await recheckEach(await openCharges(p.key))
}
async function recheckEach(list: Charge[]) {
  for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(recheck))
}
/** Avant d'annuler des commandes en retard : leur paiement a pu aboutir sans que la notification arrive. */
export async function recheckCheckouts(ids: string[]) {
  if (ids.length) await recheckEach(await system((tx) => tx<Charge[]>`select * from (select p.*, row_number() over (partition by checkout_id order by created_at desc) as turn from payments p
    where checkout_id = any(${ids}::uuid[]) and provider_ref is not null and status not in ('succeeded','refunded','partially_refunded')) p where turn <= 3`))
}

/** Seul chemin qui confirme un paiement. Rejouable sans effet : un événement n'est traité qu'une fois. */
export async function applyEvent(providerKey: string, e: ProviderEvent): Promise<string> {
  type Late = { p: PaymentRow; orderId?: string; amount: number }
  const { outcome, refund } = await system(async (tx): Promise<{ outcome: string; refund?: Late[] }> => {
    const [fresh] = await tx`insert into payment_events(provider, event_id, type, payload) values (${providerKey}, ${e.eventId}, ${e.type}, ${tx.json(e.payload as never)})
      on conflict (provider, event_id) do nothing returning id`
    if (!fresh) return { outcome: 'duplicate' }
    const done = async (outcome: string, paymentId: string | null, refund?: Late[]) => {
      await tx`update payment_events set outcome = ${outcome}, payment_id = ${paymentId} where id = ${fresh.id}`
      return { outcome, refund }
    }
    if (e.reference.startsWith('MHA')) return done(await applySubscription(tx, providerKey, e), null)
    const [found] = await tx`select checkout_id from payments where reference = ${e.reference} and provider = ${providerKey}`
    if (!found) return done('unknown_reference', null)
    await tx`select 1 from checkouts where id = ${found.checkout_id} for update`
    const [p] = await tx<PaymentRow[]>`select * from payments where reference = ${e.reference} for update`
    if (e.status === 'processing') {
      await tx`update payments set status = 'processing', error = ${e.error ?? null}, updated_at = now() where id = ${p.id} and status = 'pending'`
      return done('processing', p.id)
    }
    if (e.status === 'failed') {
      const r = await tx`update payments set status = 'failed', error = ${e.error ?? 'Paiement refusé'}, updated_at = now() where id = ${p.id} and status in ('pending','processing') returning id`
      return done(r.length ? 'failed' : 'ignored', p.id)
    }
    if (['succeeded', 'refunded', 'partially_refunded'].includes(p.status)) return done('already_succeeded', p.id)
    if (e.currency !== 'XOF' || e.amount !== p.amount) {
      await audit(tx, null, 'paiement.montant_incoherent', 'payments', p.id, { attendu: p.amount, recu: e.amount, devise: e.currency })
      return done('amount_mismatch', p.id)
    }
    const [other] = await tx`select id from payments where checkout_id = ${p.checkout_id} and id <> ${p.id} and status in ('succeeded','refunded','partially_refunded')`
    if (other) {
      await tx`update payments set status = 'failed', error = 'Double paiement : à rembourser', updated_at = now() where id = ${p.id}`
      await audit(tx, null, 'paiement.double', 'payments', p.id, { reference: p.reference })
      return done('duplicate_payment', p.id, [{ p, amount: p.amount }])
    }
    await tx`update payments set status = 'cancelled' where checkout_id = ${p.checkout_id} and id <> ${p.id} and status in ('pending','processing')`
    await tx`update payments set status = 'succeeded', error = null, method = coalesce(${e.method ?? null}::payment_method, method), provider_ref = coalesce(${e.providerRef ?? null}, provider_ref), updated_at = now() where id = ${p.id}`
    const orders = await tx`select id, number, status, total, partner_id from orders where checkout_id = ${p.checkout_id} order by id for update`
    const late: Late[] = []
    for (const o of orders) {
      if (o.status === 'pending') {
        await tx`update orders set status = 'paid', expires_at = null where id = ${o.id}`
        await tx`insert into order_events(order_id, from_status, to_status, note) values (${o.id}, 'pending', 'paid', ${'Paiement ' + p.reference})`
        for (const m of await tx`select user_id from partner_members where partner_id = ${o.partner_id}`)
          await notify(tx, m.user_id, 'Nouvelle commande', `${o.number} est payée et attend votre validation.`, `/partenaire/commandes/${o.id}`)
      } else if (o.status === 'cancelled' && p.order_ids.includes(o.id)) late.push({ p, orderId: o.id, amount: o.total }) // annulée après l'ouverture de ce paiement, donc réellement payée
    }
    await notify(tx, p.user_id, 'Paiement confirmé', `Votre paiement ${p.reference} est confirmé.`, `/commande/${p.checkout_id}`)
    return done('succeeded', p.id, late)
  })
  for (const r of refund ?? []) await refundPayment(r.p, r.amount, r.orderId)
  return outcome
}

/** Rembourse tout ou partie. Si le prestataire ne le permet pas par API, la demande reste « à traiter » dans l'administration. */
export async function refundPayment(p: PaymentRow, amount: number, orderId?: string) {
  const [r] = await system((tx) => tx`insert into refunds(payment_id, order_id, amount) values (${p.id}, ${orderId ?? null}, ${amount}) on conflict do nothing returning id`)
  if (!r) return
  let status = 'pending', error: string | null = null
  try {
    if ((await providers[p.provider].refund(p, amount)) === 'done') status = 'succeeded'
    else error = 'Remboursement à effectuer depuis l’espace marchand du prestataire'
  } catch (e) { status = 'failed'; error = String(e).slice(0, 500) }
  await system((tx) => settleRefund(tx, r.id, status, error))
}
export async function settleRefund(tx: Tx, refundId: string, status: string, error: string | null) {
  const [r] = await tx`update refunds set status = ${status}, error = ${error} where id = ${refundId} and status <> 'succeeded' returning *`
  if (!r || status !== 'succeeded') return
  const [p] = await tx`update payments set refunded = refunded + ${r.amount}, status = case when ${!r.order_id} then status when refunded + ${r.amount} >= amount then 'refunded' else 'partially_refunded' end::payment_status, updated_at = now()
    where id = ${r.payment_id} returning user_id, checkout_id`
  await notify(tx, p.user_id, 'Remboursement effectué', `${r.amount.toLocaleString('fr-FR')} FCFA vous ont été remboursés.`, `/commande/${p.checkout_id}`)
}
