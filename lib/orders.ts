import 'server-only'
import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { allow } from './auth'
import { cartId, cartOwner, readCart } from './cart'
import { audit, notify, sql, system } from './db'
import { METHODS, STATUS, phoneCI, type Method, type OrderStatus } from './format'
import { isLive, openPayment, recheckCheckouts, refundPayment } from './payments'
import type { PaymentRow } from './payments/types'

const opt = (n: number) => z.string().trim().max(n).optional().transform((v) => v || null)
export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Domicile'),
  full_name: z.string().trim().min(2, 'Indiquez le nom du destinataire.').max(80),
  phone: z.string().transform((v, c) => phoneCI(v) ?? (c.addIssue({ code: 'custom', message: 'Numéro ivoirien à 10 chiffres attendu, par exemple 07 00 00 00 00.' }), z.NEVER)),
  city_id: z.coerce.number('Choisissez une ville.').int().positive('Choisissez une ville.'),
  commune_id: z.preprocess((v) => (v ? Number(v) : null), z.number().int().positive().nullable()),
  district: opt(80), street: opt(120), landmark: opt(200),
  lat: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().min(-90).max(90).nullable()),
  lng: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().min(-180).max(180).nullable()),
}).refine((a) => a.district || a.street || a.landmark, { message: 'Précisez au moins le quartier, la rue ou un repère.', path: ['district'] })

export const checkoutSchema = z.object({
  key: z.uuid(), addressId: z.uuid().nullable(), modes: z.record(z.string(), z.enum(['delivery', 'pickup'])),
  method: z.enum(Object.keys(METHODS) as [Method, ...Method[]]), note: z.string().trim().max(300).optional(), expected: z.number().int(),
})
class Refuse extends Error {}

/** Transforme le panier en sous-commandes, une par vendeur, avec réservation des stocks, puis ouvre le paiement. */
export async function placeOrder(userId: string, raw: unknown): Promise<{ url: string } | { error: string; refresh?: boolean }> {
  const parsed = checkoutSchema.safeParse(raw)
  if (!parsed.success) return { error: 'Vérifiez votre commande.' }
  const input = parsed.data
  // Remise en rayon des retards : une seule vérification par demi-minute pour tout le site
  if (await allow('retards', 1, 30)) await expireOrders({ max: 5 })
  const owner = await cartOwner()
  let id: string
  try {
    id = await system(async (tx) => {
      const [dup] = await tx`select id from checkouts where user_id = ${userId} and idempotency_key = ${input.key}`
      if (dup) return dup.id as string
      const cid = await cartId(tx, owner, false)
      if (cid) await tx`select 1 from carts where id = ${cid} for update`
      const [addr] = input.addressId ? await tx`select a.*, c.name as city, co.name as commune from addresses a join cities c on c.id = a.city_id left join communes co on co.id = a.commune_id
        where a.id = ${input.addressId} and a.user_id = ${userId}` : []
      const cart = await readCart(tx, cid, addr ? { cityId: addr.city_id, communeId: addr.commune_id } : null)
      if (!cart.count) {
        const [again] = await tx`select id from checkouts where user_id = ${userId} and idempotency_key = ${input.key}` // double clic concurrent
        if (again) return again.id as string
        throw new Refuse('Votre panier est vide.')
      }
      // Chaque commande non payée retient du stock : on en limite le nombre par client
      const [held] = await tx`select count(distinct checkout_id) filter (where status = 'pending')::int as open,
        (count(distinct checkout_id) - count(distinct checkout_id) filter (where status not in ('pending','cancelled') or exists (select 1 from payments p where p.checkout_id = o.checkout_id and p.status in ('succeeded','refunded','partially_refunded'))))::int as unpaid
        from orders o where user_id = ${userId} and created_at > now() - interval '1 day'`
      if (held.open >= 3) throw new Refuse('Vous avez déjà 3 commandes en attente de paiement. Payez-les ou annulez-les depuis votre compte avant d’en passer une autre.')
      if (held.unpaid >= 10) throw new Refuse('Trop de commandes sont restées impayées aujourd’hui. Réessayez demain ou contactez le service client.')
      if (isLive()) { // un abonnement de test ne permet pas de vendre pour de vrai
        const ok = new Set((await tx`select id from partners p where is_house or free_until > now() or exists (select 1 from subscriptions s where s.partner_id = p.id and s.status = 'succeeded' and not s.is_sandbox and s.period_end > now())`).map((r) => r.id))
        const no = cart.groups.find((g) => !ok.has(g.partnerId))
        if (no) throw new Refuse(`${no.vendor} ne prend pas de commande en ce moment.`)
      }
      const lines = cart.groups.map((g) => {
        if (g.problem) throw new Refuse(`${g.vendor} : ${g.problem.toLowerCase()}.`)
        if (g.isDemo && isLive()) throw new Refuse(`${g.vendor} est un vendeur de démonstration : la commande n’est pas possible.`)
        const mode = input.modes[g.key]
        if (mode === 'pickup' ? !g.canPickup : mode !== 'delivery' || !g.canDeliver) throw new Refuse(`Choisissez un mode de réception pour ${g.vendor}.`)
        if (mode === 'delivery' && !addr) throw new Refuse('Choisissez une adresse de livraison.')
        if (mode === 'delivery' && !g.quote) throw new Refuse(`${g.vendor} ne livre pas à cette adresse.`)
        const fee = mode === 'delivery' ? g.quote!.fee : 0
        return { g, mode, fee, total: g.subtotal + fee }
      })
      const total = lines.reduce((n, l) => n + l.total, 0)
      if (total !== input.expected) throw new Refuse('Un prix ou des frais ont changé. Vérifiez le nouveau total avant de payer.')
      const wants = lines.flatMap((l) => l.g.items).filter((i) => i.kind === 'product').sort((a, b) => a.refId.localeCompare(b.refId))
      for (const i of wants) {
        const [r] = await tx`select reserve_stock(${i.refId}, ${i.qty}) as ok`
        if (!r.ok) throw new Refuse(`${i.name} vient d’être vendu : le stock ne suffit plus.`)
      }
      const [co] = await tx`insert into checkouts(user_id, idempotency_key, total, is_sandbox) values (${userId}, ${input.key}, ${total}, ${!isLive()}) returning id`
      const snapshot = addr && { full_name: addr.full_name, phone: addr.phone, city: addr.city, commune: addr.commune, district: addr.district, street: addr.street, landmark: addr.landmark, lat: addr.lat, lng: addr.lng }
      for (const { g, mode, fee, total } of lines) {
        const d = mode === 'delivery'
        const [o] = await tx`insert into orders(checkout_id, user_id, partner_id, universe, mode, zone_id, subtotal, discount, delivery_fee, total, eta_min, eta_max, address, note, handover_code, is_sandbox, expires_at)
          values (${co.id}, ${userId}, ${g.partnerId}, ${g.universe}, ${mode}, ${d ? g.quote!.zoneId : null}, ${g.subtotal}, ${g.discount}, ${fee}, ${total},
            ${d ? g.quote!.etaMin : g.prepMin}, ${d ? g.quote!.etaMax : g.prepMax}, ${d ? tx.json(snapshot as never) : null}, ${input.note || null}, ${String(randomInt(1000, 10000))}, ${!isLive()}, now() + interval '30 minutes') returning id`
        for (const i of g.items) await tx`insert into order_items(order_id, variant_id, meal_id, product_id, name, detail, note, image_id, base_price, unit_price, qty, total)
          values (${o.id}, ${i.kind === 'product' ? i.refId : null}, ${i.kind === 'meal' ? i.refId : null}, ${i.kind === 'product' ? sql`(select product_id from product_variants where id = ${i.refId})` : null},
            ${i.name}, ${i.detail || null}, ${i.note}, ${i.imageId}, ${i.basePrice}, ${i.price}, ${i.qty}, ${i.price * i.qty})`
        await tx`insert into order_events(order_id, to_status, actor_id) values (${o.id}, 'pending', ${userId})`
      }
      await tx`delete from cart_items where cart_id = ${cid}`
      return co.id as string
    })
  } catch (e) {
    if (e instanceof Refuse) return { error: e.message, refresh: true }
    throw e
  }
  const pay = await openPayment(id, userId, input.method)
  // La commande existe même si le prestataire est en panne : le client peut réessayer depuis sa page
  return 'url' in pay ? pay : { url: `/commande/${id}?paiement=echec` }
}

export const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ['cancelled'], paid: ['accepted', 'cancelled'], accepted: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'],
  ready: ['delivering', 'delivered', 'cancelled'], delivering: ['delivered', 'cancelled'], delivered: [], cancelled: [],
}
const SAY: Partial<Record<OrderStatus, string>> = {
  accepted: 'a été acceptée par le vendeur.', preparing: 'est en préparation.', ready: 'est prête.', delivering: 'est en route vers vous.', delivered: 'a bien été remise. Merci !', cancelled: 'a été annulée.',
}

/** Change l'état d'une commande. L'appelant a déjà vérifié le droit d'agir sur cette commande.
 *  `from` : états acceptés par l'appelant, revérifiés une fois la commande verrouillée. */
export async function moveOrder(orderId: string, to: OrderStatus, actor: string | null, note?: string, from?: { only: OrderStatus[]; otherwise: string }): Promise<{ error?: string }> {
  let refund: { p: PaymentRow; amount: number } | null = null
  try {
    await system(async (tx) => {
      const [o] = await tx`select * from orders where id = ${orderId} for update`
      if (!o) throw new Refuse('Commande introuvable.')
      if (from && !from.only.includes(o.status as OrderStatus)) throw new Refuse(from.otherwise)
      if (!NEXT[o.status as OrderStatus].includes(to)) throw new Refuse(`Une commande « ${STATUS[o.status as OrderStatus]} » ne peut pas passer à « ${STATUS[to]} ».`)
      await tx`update orders set status = ${to}, expires_at = null where id = ${orderId}`
      await tx`insert into order_events(order_id, from_status, to_status, actor_id, note) values (${orderId}, ${o.status}, ${to}, ${actor}, ${note || null})`
      if (to === 'accepted' && o.mode === 'delivery') await tx`insert into deliveries(order_id) values (${orderId}) on conflict do nothing`
      if (to === 'delivering') await tx`update deliveries set picked_at = now() where order_id = ${orderId}`
      if (to === 'delivered') {
        await tx`update deliveries set delivered_at = now() where order_id = ${orderId}`
        // La commission porte sur les articles, pas sur les frais de livraison
        await tx`insert into commissions(order_id, partner_id, base, rate, amount) select o.id, p.id, o.subtotal, p.commission_rate, round(o.subtotal * p.commission_rate / 100)::int
          from orders o join partners p on p.id = o.partner_id where o.id = ${orderId} on conflict do nothing`
      }
      if (to === 'cancelled' && o.status !== 'pending') {
        const [p] = await tx<PaymentRow[]>`select * from payments where checkout_id = ${o.checkout_id} and status in ('succeeded','partially_refunded')`
        if (p) refund = { p, amount: o.total }
      }
      if (SAY[to]) await notify(tx, o.user_id, STATUS[to], `Votre commande ${o.number} ${SAY[to]}`, `/commande/${o.checkout_id}`)
      await audit(tx, actor, `commande.${to}`, 'orders', orderId, { de: o.status })
    })
  } catch (e) {
    if (e instanceof Refuse) return { error: e.message }
    throw e
  }
  const r = refund as { p: PaymentRow; amount: number } | null
  if (r) await refundPayment(r.p, r.amount, orderId)
  return {}
}

/** Libère les stocks des commandes jamais payées. Une page client ne traite que sa propre commande : `checkoutId`. */
export async function expireOrders({ checkoutId, max = 50 }: { checkoutId?: string; max?: number } = {}) {
  const late = await system((tx) => tx`select id, checkout_id from orders where status = 'pending' and expires_at < now() ${checkoutId ? tx`and checkout_id = ${checkoutId}` : tx``} order by expires_at, id limit ${max}`)
  await recheckCheckouts([...new Set(late.map((o) => o.checkout_id as string))])
  for (const o of late) await moveOrder(o.id, 'cancelled', null, 'Délai de paiement dépassé', { only: ['pending'], otherwise: 'Commande déjà traitée.' })
  return late.length
}
