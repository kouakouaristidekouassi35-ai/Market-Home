import 'server-only'
import { randomBytes } from 'node:crypto'
import { audit, notify, system, type Tx } from '../db'
import { METHODS, type Method } from '../format'
import { cinetpay } from './cinetpay'
import { sandbox } from './sandbox'
import type { PaymentProvider, PaymentRow, ProviderEvent } from './types'
import { wave } from './wave'

export const providers: Record<string, PaymentProvider> = { sandbox, wave, cinetpay }
export const isLive = () => process.env.PAYMENT_MODE === 'live'
export const providerFor = (m: Method) => Object.values(providers).find((p) => p.configured() && p.methods.includes(m))
export const availableMethods = () => (Object.keys(METHODS) as Method[]).map((key) => ({ key, label: METHODS[key], available: !!providerFor(key) }))
const site = () => (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')

/** Ouvre une tentative de paiement pour un checkout. Une seule peut être ouverte à la fois (contrainte en base). */
export async function openPayment(checkoutId: string, userId: string, method: Method): Promise<{ url: string } | { error: string }> {
  const provider = providerFor(method)
  if (!provider) return { error: `${METHODS[method]} n’est pas encore disponible.` }
  const made = await system(async (tx) => {
    const [c] = await tx`select * from checkouts where id = ${checkoutId} and user_id = ${userId} for update`
    if (!c) return { error: 'Commande introuvable.' }
    const [due] = await tx`select coalesce(sum(total), 0)::int as amount, bool_or(expires_at < now()) as late from orders where checkout_id = ${c.id} and status = 'pending'`
    if (!due.amount || due.late) return { error: 'Cette commande n’attend plus de paiement.' }
    const old = await tx<PaymentRow[]>`update payments set status = 'cancelled', updated_at = now() where checkout_id = ${c.id} and status in ('pending','processing') returning *`
    const [p] = await tx<PaymentRow[]>`insert into payments(reference, checkout_id, user_id, method, provider, amount, is_sandbox)
      values (${'MHP' + randomBytes(8).toString('hex').toUpperCase()}, ${c.id}, ${userId}, ${method}, ${provider.key}, ${due.amount}, ${provider.sandbox}) returning *`
    return { p, old }
  })
  if ('error' in made) return { error: made.error! }
  const { p, old } = made
  await Promise.allSettled(old.map((o) => providers[o.provider]?.expire?.(o)))
  try {
    const back = `${site()}/commande/${checkoutId}`
    const s = await provider.create(p, { success: back, error: `${back}?paiement=echec`, webhook: `${site()}/api/paiements/${provider.key}` })
    await system((tx) => tx`update payments set provider_ref = ${s.providerRef}, redirect_url = ${s.redirectUrl}, updated_at = now() where id = ${p.id}`)
    return { url: s.redirectUrl }
  } catch (e) {
    console.error('Ouverture du paiement impossible', p.reference, e)
    await system((tx) => tx`update payments set status = 'failed', error = ${String(e).slice(0, 500)}, updated_at = now() where id = ${p.id}`)
    return { error: `${METHODS[method]} ne répond pas. Réessayez ou choisissez un autre moyen de paiement.` }
  }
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
    await tx`update payments set status = 'succeeded', error = null, provider_ref = coalesce(${e.providerRef ?? null}, provider_ref), updated_at = now() where id = ${p.id}`
    const orders = await tx`select id, number, status, total, partner_id from orders where checkout_id = ${p.checkout_id} order by id for update`
    const late: Late[] = []
    for (const o of orders) {
      if (o.status === 'pending') {
        await tx`update orders set status = 'paid', expires_at = null where id = ${o.id}`
        await tx`insert into order_events(order_id, from_status, to_status, note) values (${o.id}, 'pending', 'paid', ${'Paiement ' + p.reference})`
        for (const m of await tx`select user_id from partner_members where partner_id = ${o.partner_id}`)
          await notify(tx, m.user_id, 'Nouvelle commande', `${o.number} est payée et attend votre validation.`, `/partenaire/commandes/${o.id}`)
      } else if (o.status === 'cancelled') late.push({ p, orderId: o.id, amount: o.total }) // payé après expiration
    }
    await notify(tx, p.user_id, 'Paiement confirmé', `Votre paiement ${p.reference} est confirmé.`, `/commande/${p.checkout_id}`)
    return done('succeeded', p.id, late)
  })
  for (const r of refund ?? []) await refundPayment(r.p, r.amount, r.orderId)
  return outcome
}

/** Rembourse tout ou partie. Si le prestataire ne le permet pas par API, la demande reste « à traiter » dans l'administration. */
export async function refundPayment(p: PaymentRow, amount: number, orderId?: string) {
  if (orderId) {
    const [fresh] = await system((tx) => tx`insert into refunds(payment_id, order_id, amount) values (${p.id}, ${orderId}, ${amount}) on conflict (order_id) do nothing returning id`)
    if (!fresh) return
  }
  let status = 'pending', error: string | null = null
  try {
    if ((await providers[p.provider].refund(p, amount)) === 'done') status = 'succeeded'
    else error = 'Remboursement à effectuer depuis l’espace marchand du prestataire'
  } catch (e) { status = 'failed'; error = String(e).slice(0, 500) }
  await system(async (tx) => {
    if (orderId) await settleRefund(tx, orderId, status, error)
    else await audit(tx, null, `remboursement.double_paiement.${status}`, 'payments', p.id, { amount, error })
  })
}
export async function settleRefund(tx: Tx, orderId: string, status: string, error: string | null) {
  const [r] = await tx`update refunds set status = ${status}, error = ${error} where order_id = ${orderId} and status <> 'succeeded' returning *`
  if (!r || status !== 'succeeded') return
  const [p] = await tx`update payments set refunded = refunded + ${r.amount}, status = case when refunded + ${r.amount} >= amount then 'refunded' else 'partially_refunded' end::payment_status, updated_at = now()
    where id = ${r.payment_id} returning user_id, checkout_id`
  await notify(tx, p.user_id, 'Remboursement effectué', `${r.amount.toLocaleString('fr-FR')} FCFA vous ont été remboursés.`, `/commande/${p.checkout_id}`)
}
