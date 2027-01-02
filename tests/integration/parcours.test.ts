import { createHmac, randomUUID } from 'node:crypto'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { addToCart, cancelOrder, checkout, getCart, login, saveAddress, sendReview, signup, simulatePayment } from '@/app/actions'
import { POST as webhook } from '@/app/api/paiements/[provider]/route'
import { GET as cron } from '@/app/api/cron/expiration/route'
import { adminMove, agentMove, applyPartner, assignAgent, createPayout, makeAgent, moderate, partnerMove, paySubscription, saveResource, setPartnerStatus } from '@/app/pro-actions'
import { forUser, sql, system } from '@/lib/db'
import { expireOrders, moveOrder } from '@/lib/orders'
import { openPayment, providerFor } from '@/lib/payments'
import { sandboxEvent, signSandbox } from '@/lib/payments/sandbox'
import { ADMIN_URL, STAFF } from '../db'

const db = postgres(ADMIN_URL, { max: 2, onnotice: () => {} })
const g = globalThis as unknown as { __jar: Map<string, string>; __ip: number }
type Who = { jar: Map<string, string>; id: string }
const as = async <T>(w: Who, fn: () => Promise<T>) => { g.__jar = w.jar; return fn() }
const form = (o: Record<string, string | Blob>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f }
/** Une action réussie se termine par une redirection. */
const goes = async (p: Promise<unknown>) => { try { return JSON.stringify(await p) } catch (e) { const m = String((e as Error).message); if (m.startsWith('redirect:')) return m.slice(9); throw e } }
let n = 0
async function person(name = 'Cliente Test'): Promise<Who & { phone: string }> {
  const jar = new Map<string, string>(), phone = `07000${String(++n).padStart(5, '0')}`
  g.__ip = (n % 250) + 1; g.__jar = jar
  expect(await goes(signup(null, form({ name, phone, email: '', password: 'motdepasse1', cgv: 'on', suite: '' })))).toMatch(/^\//)
  const [u] = await db`select id from users where phone like ${'%' + phone}`
  return { jar, id: u.id, phone }
}
let staff: Who, abidjan: number, cocody: number, house: string, shop: string
const variant = async (where: ReturnType<typeof db>) => (await db`select v.id, v.price, v.stock, p.name, p.partner_id from v_variants v join products p on p.id = v.product_id where v.stock > 5 and ${where} order by v.id limit 1`)[0]
async function address(w: Who) {
  const r = await as(w, () => saveAddress(null, form({ label: 'Maison', full_name: 'Awa Test', phone: '0700000001', city_id: String(abidjan), commune_id: String(cocody), district: 'Angré', street: '', landmark: '', lat: '', lng: '' }))) as { id?: string; error?: string }
  expect(r.error).toBeUndefined()
  return r.id!
}
/** Panier puis commande livrée à Cocody. */
async function order(w: Who, variantIds: string[], qty = 1) {
  const addressId = await address(w)
  for (const id of variantIds) expect((await as(w, () => addToCart({ variantId: id, qty }))).error).toBeUndefined()
  const { quoteFor } = await import('@/app/actions')
  const cart = await as(w, () => quoteFor(addressId))
  const expected = cart.subtotal + cart.groups.reduce((a, x) => a + x.quote!.fee, 0)
  const input = { key: randomUUID(), addressId, modes: Object.fromEntries(cart.groups.map((x) => [x.key, 'delivery'])), method: 'wave', expected }
  const r = await as(w, () => checkout(input))
  if ('error' in r) throw new Error(r.error)
  const [p] = await db`select * from payments where reference = ${r.url.split('/').pop()!}`
  return { p, input, orders: await db`select * from orders where checkout_id = ${p.checkout_id} order by partner_id` }
}
const hook = (provider: string, init: RequestInit) => webhook(new Request('http://t/', { method: 'POST', ...init }), { params: Promise.resolve({ provider }) })
const pay = async (p: Record<string, unknown>) => (await (await hook('sandbox', sandboxEvent(p as { reference: string; amount: number }, 'succeeded'))).json()).outcome
const stock = async (id: string) => (await db`select on_hand - reserved as n from inventory where variant_id = ${id}`)[0].n
const status = async (id: string) => (await db`select status from orders where id = ${id}`)[0].status

beforeAll(async () => {
  ;[{ id: abidjan }] = await db`select id from cities where slug = 'abidjan'` as unknown as [{ id: number }]
  ;[{ id: cocody }] = await db`select id from communes where name = 'Cocody'` as unknown as [{ id: number }]
  ;[{ id: house }] = await db`select id from partners where is_house` as unknown as [{ id: string }]
  ;[{ id: shop }] = await db`select id from partners where slug = 'epicerie-demo-marcory'` as unknown as [{ id: string }]
  const jar = new Map<string, string>(); g.__jar = jar
  expect(await goes(login(null, form({ id: STAFF.email, password: STAFF.password })))).toBe('/admin')
  staff = { jar, id: (await db`select id from users where email = ${STAFF.email}`)[0].id }
})
afterAll(async () => { await db.end(); await sql.end() })

describe('commande et stock', () => {
  test('un panier à deux vendeurs donne deux commandes et un seul paiement', async () => {
    const w = await person(), a = await variant(db`p.partner_id = ${house}`), b = await variant(db`p.partner_id = ${shop}`)
    const { p, orders } = await order(w, [a.id, b.id], 2)
    expect(orders).toHaveLength(2)
    expect(orders.reduce((s, o) => s + o.total, 0)).toBe(p.amount)
    for (const o of orders) expect(o.total).toBe(o.subtotal + o.delivery_fee)
    expect(await pay(p)).toBe('succeeded')
    expect(await db`select status from orders where checkout_id = ${p.checkout_id}`).toEqual([{ status: 'paid' }, { status: 'paid' }])
    // Les deux vendeurs avancent chacun de leur côté
    expect(await moveOrder(orders[0].id, 'accepted', null)).toEqual({})
    expect(await status(orders[1].id)).toBe('paid')
  })
  test('la promotion est calculée par le serveur', async () => {
    const [v] = await db`select v.id, v.price, v.base_price, v.percent from v_variants v join products p on p.id = v.product_id where v.percent is not null and v.stock > 3 limit 1`
    expect(v.price).toBeLessThan(v.base_price)
    const w = await person(), { orders } = await order(w, [v.id])
    expect(orders[0].subtotal).toBe(v.price)
    expect(orders[0].discount).toBe(v.base_price - v.price)
  })
  test('un total falsifié est refusé et le panier reste intact', async () => {
    const w = await person(), v = await variant(db`true`), addressId = await address(w)
    await as(w, () => addToCart({ variantId: v.id, qty: 1 }))
    const cart = await as(w, getCart), before = await stock(v.id)
    const r = await as(w, () => checkout({ key: randomUUID(), addressId, modes: { [cart.groups[0].key]: 'delivery' }, method: 'wave', expected: 1 }))
    expect(r).toMatchObject({ error: expect.stringContaining('changé') })
    expect(await stock(v.id)).toBe(before)
    expect((await as(w, getCart)).count).toBe(1)
  })
  test('rejouer la même commande ne la crée pas deux fois', async () => {
    const w = await person(), v = await variant(db`true`), { input, p } = await order(w, [v.id])
    const s = await stock(v.id)
    await as(w, () => checkout(input))
    expect((await db`select count(*)::int as n from checkouts where user_id = ${w.id}`)[0].n).toBe(1)
    expect(await stock(v.id)).toBe(s)
    expect((await db`select count(*)::int as n from payments where checkout_id = ${p.checkout_id} and status in ('pending','processing')`)[0].n).toBe(1)
  })
  test('le dernier article ne peut pas être vendu deux fois', async () => {
    const v = await variant(db`true`)
    const buyers = []
    for (let i = 0; i < 1; i++) { const w = await person(); const id = await address(w); await as(w, () => addToCart({ variantId: v.id, qty: 1 })); buyers.push({ w, id }) }
    await db`update inventory set on_hand = reserved + 1 where variant_id = ${v.id}`
    const { placeOrder } = await import('@/lib/orders'), { quoteFor } = await import('@/app/actions')
    const b = buyers[0], c = await as(b.w, () => quoteFor(b.id))
    const input = { key: randomUUID(), addressId: b.id, modes: { [c.groups[0].key]: 'delivery' }, method: 'wave', expected: c.subtotal + c.groups[0].quote!.fee }
    // Réservations simultanées, directement en base
    const wins = await Promise.all(Array.from({ length: 20 }, () => system(async (tx) => (await tx`select reserve_stock(${v.id}, 1) as ok`)[0].ok)))
    expect(wins.filter(Boolean)).toHaveLength(1)
    expect(await stock(v.id)).toBe(0)
    const r = await as(b.w, () => placeOrder(b.w.id, input))
    expect(r).toHaveProperty('error')
    await db`update inventory set on_hand = 40 where variant_id = ${v.id}`
  })
  test('une commande non payée expire et rend le stock', async () => {
    const w = await person(), v = await variant(db`true`), before = await stock(v.id), { orders, p } = await order(w, [v.id], 2)
    expect(await stock(v.id)).toBe(before - 2)
    await db`update orders set expires_at = now() - interval '1 minute' where id = ${orders[0].id}`
    expect((await cron(new Request('http://t/', { headers: { authorization: 'Bearer faux' } }))).status).toBe(401)
    expect((await cron(new Request('http://t/', { headers: { authorization: 'Bearer cron-de-test' } }))).status).toBe(200)
    expect(await status(orders[0].id)).toBe('cancelled')
    expect(await stock(v.id)).toBe(before)
    // Paiement arrivé trop tard : l'argent repart
    await pay(p)
    expect(await status(orders[0].id)).toBe('cancelled')
    expect((await db`select status from refunds where payment_id = ${p.id}`)[0]?.status).toBe('succeeded')
  })
  test('un client ne bloque pas le stock avec des commandes jamais payées', async () => {
    const w = await person(), v = await variant(db`true`), made: Awaited<ReturnType<typeof order>>[] = []
    for (let i = 0; i < 3; i++) made.push(await order(w, [v.id]))
    const before = await stock(v.id)
    await expect(order(w, [v.id])).rejects.toThrow('3 commandes en attente')
    expect(await stock(v.id)).toBe(before)
    expect(await as(w, () => cancelOrder(made[0].orders[0].id))).toEqual({})
    await pay((await order(w, [])).p)
    // Annuler puis recommencer sans fin est aussi limité
    for (const m of made.slice(1)) await as(w, () => cancelOrder(m.orders[0].id))
    await db`insert into checkouts(user_id, idempotency_key, total, is_sandbox) select ${w.id}, gen_random_uuid(), 100, true from generate_series(1, 7)`
    await db`insert into orders(checkout_id, user_id, partner_id, universe, mode, subtotal, discount, delivery_fee, total, eta_min, eta_max, handover_code, is_sandbox, status)
      select c.id, ${w.id}, ${house}, 'supermarket', 'pickup', 100, 0, 0, 100, 10, 20, '1234', true, 'cancelled' from checkouts c where user_id = ${w.id} and total = 100`
    await expect(order(w, [v.id])).rejects.toThrow('impayées')
  })
  test('annuler une commande payée rembourse et rend le stock', async () => {
    const w = await person(), v = await variant(db`true`), before = await stock(v.id), { orders, p } = await order(w, [v.id])
    await pay(p)
    expect(await as(w, () => cancelOrder(orders[0].id))).toEqual({})
    expect(await stock(v.id)).toBe(before)
    expect((await db`select amount, status from refunds where order_id = ${orders[0].id}`)[0]).toEqual({ amount: orders[0].total, status: 'succeeded' })
    expect((await db`select status from payments where id = ${p.id}`)[0].status).toBe('refunded')
  })
  test('une commande annulée avant un nouveau paiement n’est pas remboursée', async () => {
    const w = await person(), a = await variant(db`p.partner_id = ${house}`), b = await variant(db`p.partner_id = ${shop}`)
    const { p, orders } = await order(w, [a.id, b.id])
    expect(await as(w, () => cancelOrder(orders[0].id))).toEqual({})
    const r = await openPayment(p.checkout_id, w.id, 'wave') as { url: string }
    const [p2] = await db`select * from payments where reference = ${r.url.split('/').pop()!}`
    expect(p2.amount).toBe(orders[1].total)
    expect(await pay(p2)).toBe('succeeded')
    expect(await status(orders[1].id)).toBe('paid')
    expect(await db`select 1 from refunds where payment_id = ${p2.id}`).toHaveLength(0)
    expect((await db`select status, refunded from payments where id = ${p2.id}`)[0]).toEqual({ status: 'succeeded', refunded: 0 })
  })
  test('une commande annulée pendant le paiement est remboursée une seule fois', async () => {
    const w = await person(), a = await variant(db`p.partner_id = ${house}`), b = await variant(db`p.partner_id = ${shop}`)
    const { p, orders } = await order(w, [a.id, b.id])
    expect(await as(w, () => cancelOrder(orders[0].id))).toEqual({})
    expect(await pay(p)).toBe('succeeded')
    expect(await db`select order_id, amount from refunds where payment_id = ${p.id}`).toEqual([{ order_id: orders[0].id, amount: orders[0].total }])
    expect((await db`select refunded from payments where id = ${p.id}`)[0].refunded).toBe(orders[0].total)
  })
  test('le client ne peut plus annuler si le vendeur accepte au même instant', async () => {
    const w = await person(), { p, orders: [o] } = await order(w, [(await variant(db`true`)).id])
    await pay(p)
    // Le vendeur tient la commande pendant que l'annulation du client attend son tour
    let cancel!: Promise<unknown>
    await db.begin(async (tx) => {
      await tx`update orders set status = 'accepted' where id = ${o.id}`
      cancel = as(w, () => cancelOrder(o.id))
      await new Promise((r) => setTimeout(r, 400))
    })
    expect(await cancel).toHaveProperty('error')
    expect(await status(o.id)).toBe('accepted')
    expect(await db`select 1 from refunds where order_id = ${o.id}`).toHaveLength(0)
  })
  test('trente visiteurs simultanés ne bloquent pas le panier', async () => {
    const v = await variant(db`true`); g.__jar = new Map()
    const out = await Promise.all(Array.from({ length: 30 }, () => addToCart({ variantId: v.id, qty: 1 })))
    expect(out).toHaveLength(30)
    await expect(system(() => system(async () => 1))).rejects.toThrow(/imbriquée/)
  })
  test('une adresse hors zone n’est jamais livrée', async () => {
    const w = await person(), v = await variant(db`true`), id = await address(w)
    const [other] = await db`select id from cities where slug <> 'abidjan' limit 1`
    await db`update addresses set city_id = ${other.id}, commune_id = null where id = ${id}`
    await as(w, () => addToCart({ variantId: v.id, qty: 1 }))
    const { quoteFor } = await import('@/app/actions'), c = await as(w, () => quoteFor(id))
    expect(c.groups[0].quote).toBeNull()
    expect(await as(w, () => checkout({ key: randomUUID(), addressId: id, modes: { [c.groups[0].key]: 'delivery' }, method: 'wave', expected: c.subtotal }))).toHaveProperty('error')
  })
  test('un plat à choix obligatoire refuse un choix manquant', async () => {
    const [m] = await db`select o.meal_id from meal_options o where o.min_select > 0 limit 1`
    if (!m) throw new Error('aucun plat à options dans la démonstration')
    expect((await as(await person(), () => addToCart({ mealId: m.meal_id, qty: 1 }))).error).toMatch(/choix/)
  })
})

describe('paiements', () => {
  test('une notification répétée n’agit qu’une fois', async () => {
    const { p } = await order(await person(), [(await variant(db`true`)).id]), e = sandboxEvent({ reference: p.reference, amount: p.amount }, 'succeeded')
    const out = await Promise.all([hook('sandbox', e), hook('sandbox', e), hook('sandbox', e)])
    expect((await Promise.all(out.map(async (r) => (await r.json()).outcome))).sort()).toEqual(['duplicate', 'duplicate', 'succeeded'])
    expect(await pay(p)).toBe('already_succeeded')
  })
  test('signature fausse, périmée ou absente : refus', async () => {
    const { p, orders } = await order(await person(), [(await variant(db`true`)).id])
    const e = sandboxEvent({ reference: p.reference, amount: p.amount }, 'succeeded'), old = Math.floor(Date.now() / 1000) - 3600
    expect((await hook('sandbox', { body: e.body })).status).toBe(401)
    expect((await hook('sandbox', { body: e.body.replace(String(p.amount), '1'), headers: e.headers })).status).toBe(401)
    expect((await hook('sandbox', { body: e.body, headers: { 'x-sandbox-signature': `t=${old},v1=${signSandbox(e.body, old)}` } })).status).toBe(401)
    expect(await status(orders[0].id)).toBe('pending')
  })
  test('un montant différent ne valide pas la commande', async () => {
    const { p, orders } = await order(await person(), [(await variant(db`true`)).id])
    expect(await pay({ reference: p.reference, amount: p.amount - 100 })).toBe('amount_mismatch')
    expect(await status(orders[0].id)).toBe('pending')
  })
  test('deux paiements du même panier : le second est remboursé', async () => {
    const w = await person(), { p } = await order(w, [(await variant(db`true`)).id])
    const r = await openPayment(p.checkout_id, w.id, 'orange_money') as { url: string }
    const [p2] = await db`select * from payments where reference = ${r.url.split('/').pop()!}`
    expect(await pay(p as never)).toBe('succeeded')
    expect(await pay(p2 as never)).toBe('duplicate_payment')
    expect((await db`select sum(amount)::int as n from refunds where payment_id = ${p2.id}`)[0].n).toBe(p2.amount)
  })
  test('impossible de payer la commande d’une autre personne', async () => {
    const { p } = await order(await person(), [(await variant(db`true`)).id]), other = await person()
    expect(await openPayment(p.checkout_id, other.id, 'wave')).toHaveProperty('error')
    expect(await as(other, () => simulatePayment(p.reference, 'succeeded'))).toHaveProperty('error')
  })
  test('CinetPay seul couvre les quatre moyens, Wave en direct passe devant', () => {
    const cles = { PAYMENT_MODE: 'live', CINETPAY_API_KEY: 'a', CINETPAY_SITE_ID: 'b', CINETPAY_SECRET_KEY: 'c' }, avant = Object.keys(cles).map((k) => [k, process.env[k]] as const), wave = process.env.WAVE_API_KEY
    Object.assign(process.env, cles); process.env.WAVE_API_KEY = ''
    try {
      for (const m of ['wave', 'orange_money', 'mtn_money', 'moov_money'] as const) expect(providerFor(m)?.key).toBe('cinetpay')
      process.env.WAVE_API_KEY = 'cle'
      expect(providerFor('wave')?.key).toBe('wave')
    } finally { for (const [k, v] of [...avant, ['WAVE_API_KEY', wave] as const]) if (v === undefined) delete process.env[k]; else process.env[k] = v }
  })
  test('en mode réel, le paiement de test est coupé et Wave vérifie sa signature', async () => {
    const { p } = await order(await person(), [(await variant(db`true`)).id])
    process.env.PAYMENT_MODE = 'live'; process.env.WAVE_API_KEY = 'cle'
    try {
      expect((await hook('sandbox', sandboxEvent(p as never, 'succeeded'))).status).toBe(404)
      const body = JSON.stringify({ id: 'EV_1', type: 'checkout.session.completed', data: { id: 'cos-1', client_reference: 'INCONNUE', payment_status: 'succeeded', amount: '100', currency: 'XOF' } }), t = Math.floor(Date.now() / 1000)
      const sig = createHmac('sha256', 'wave-de-test').update(t + body).digest('hex')
      expect((await hook('wave', { body, headers: { 'wave-signature': `t=${t},v1=${'0'.repeat(64)}` } })).status).toBe(401)
      expect(await (await hook('wave', { body, headers: { 'wave-signature': `t=${t},v1=${sig}` } })).json()).toEqual({ outcome: 'unknown_reference' })
    } finally { process.env.PAYMENT_MODE = 'sandbox'; process.env.WAVE_API_KEY = '' }
  })
})

describe('partenaire, livreur, administration', () => {
  let seller: Who, rival: Who, driver: Who, partnerId: string
  const apply = async (name: string) => {
    const w = await person(name)
    const png = new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')], 'rccm.png', { type: 'image/png' })
    expect(await goes(as(w, () => applyPartner(null, form({ name, manager_name: name, phone: w.phone, email: 'v@test.local', city_id: String(abidjan), address: 'Rue des Jardins', type: 'epicerie', description: 'Épicerie de quartier, produits frais.', accept: 'on', documents: png }))))).toBe('/partenaire?bienvenue=1')
    return w
  }
  beforeAll(async () => {
    seller = await apply('Boutique Un'); rival = await apply('Boutique Deux'); driver = await person('Livreur Test')
    ;[{ partner_id: partnerId }] = await db`select partner_id from partner_members where user_id = ${seller.id}` as unknown as [{ partner_id: string }]
  })
  test('un partenaire ne peut ni se valider ni toucher aux articles d’un autre', async () => {
    await expect(as(seller, () => setPartnerStatus(partnerId, 'approved'))).rejects.toThrow()
    expect((await db`select status from partners where id = ${partnerId}`)[0].status).toBe('pending')
    const [p] = await db`select id, name from products where partner_id = ${shop} limit 1`
    await as(seller, () => saveResource('partenaire', 'produits', p.id, null, null, form({ name: 'Piraté' }))).catch(() => {})
    expect((await db`select name from products where id = ${p.id}`)[0].name).toBe(p.name)
    // Même sans filtre dans le code, la base refuse
    expect(await forUser(seller.id, (tx) => tx`update products set name = 'x' where id = ${p.id} returning id`)).toHaveLength(0)
    expect(await forUser(seller.id, (tx) => tx`select id from orders where partner_id <> ${partnerId} and user_id <> ${seller.id}`)).toHaveLength(0)
    await expect(forUser(seller.id, (tx) => tx`update partners set status = 'approved' where id = ${partnerId}`)).rejects.toThrow()
  })
  const subscribe = async (w: Who) => {
    const r = await as(w, () => paySubscription('wave')) as { url: string; error?: string }
    expect(r.error).toBeUndefined()
    return (await db`select * from subscriptions where reference = ${r.url.split('/').pop()!}`)[0]
  }
  test('l’abonnement ne se paie qu’après validation, et le vendeur ne peut pas se l’offrir', async () => {
    expect(await as(seller, () => paySubscription('wave'))).toHaveProperty('error')
    await expect(forUser(seller.id, (tx) => tx`update partners set paid_until = now() + interval '1 year' where id = ${partnerId}`)).rejects.toThrow()
    await expect(forUser(seller.id, (tx) => tx`insert into subscriptions(reference, partner_id, user_id, method, provider, amount, is_sandbox) values ('MHAX', ${partnerId}, ${seller.id}, 'wave', 'sandbox', 5000, true)`)).rejects.toThrow()
    await expect(as(await person(), () => paySubscription('wave'))).rejects.toThrow(/redirect|404/)
  })
  test('parcours complet : produit, validation, vente, livraison par code, avis, reversement', async () => {
    const [cat] = await db`select id from categories where universe = 'supermarket' and slug is not null order by id limit 1`
    const where = await goes(as(seller, () => saveResource('partenaire', 'produits', null, null, null, form({ name: 'Miel de Korhogo', category_id: String(cat.id), description: 'Miel de savane.', is_active: 'on' }))))
    expect(where).toMatch(/^\/partenaire\/gerer\/produits\//)
    const pid = where.split('/').pop()!.split('?')[0]
    const [u] = await db`select column_name from information_schema.columns where table_name = 'units' and ordinal_position = 1`
    const [unit] = await db`select ${db(u.column_name)} as k from units limit 1`
    const v = await as(seller, () => saveResource('partenaire', 'formats', null, pid, null, form({ label: 'Pot 500 g', unit: String(unit.k), unit_qty: '1', price: '3500', stock: '10', low_threshold: '3', sort: '0', is_active: 'on' })))
    expect(v).toEqual({ ok: expect.any(String) })
    expect(await db`select 1 from v_products where id = ${pid}`).toHaveLength(0) // invisible avant validation
    expect(await as(staff, () => setPartnerStatus(partnerId, 'approved'))).toEqual({})
    expect(await db`select 1 from v_products where id = ${pid}`).toHaveLength(0) // validé, mais sans abonnement
    const s = await subscribe(seller)
    expect(s.amount).toBe(5000)
    expect(await pay({ reference: s.reference, amount: 4000 })).toBe('amount_mismatch')
    expect(await db`select 1 from v_products where id = ${pid}`).toHaveLength(0)
    expect(await forUser(rival.id, (tx) => tx`select 1 from subscriptions`)).toHaveLength(0)
    expect(await pay(s)).toBe('succeeded')
    expect(await pay(s)).toBe('already_succeeded')
    expect(await db`select 1 from v_products where id = ${pid}`).toHaveLength(1)
    await db`insert into partner_zones(partner_id, zone_id) select ${partnerId}, id from delivery_zones on conflict do nothing`
    const client = await person(), [{ id: vid }] = await db`select id from product_variants where product_id = ${pid}`
    const { p, orders: [o] } = await order(client, [vid], 2)
    expect(await as(seller, () => partnerMove(o.id, 'accepted'))).toHaveProperty('error') // pas encore payée
    await pay(p)
    expect(await as(rival, () => partnerMove(o.id, 'accepted'))).toHaveProperty('error')
    for (const s of ['accepted', 'preparing', 'ready'] as const) expect(await as(seller, () => partnerMove(o.id, s))).toEqual({})
    expect(await as(client, () => cancelOrder(o.id))).toHaveProperty('error')
    expect(await as(staff, () => makeAgent(driver.id, null, form({ city_id: String(abidjan), vehicle: 'Moto' })))).toHaveProperty('ok')
    expect(await as(driver, () => agentMove(o.id, 'delivering'))).toHaveProperty('error') // pas affecté
    const [a] = await db`select id from delivery_agents where user_id = ${driver.id}`
    expect(await as(staff, () => assignAgent(o.id, a.id))).toEqual({})
    expect(await as(driver, () => agentMove(o.id, 'delivering'))).toEqual({})
    const [{ handover_code: code }] = await db`select handover_code from orders where id = ${o.id}`
    expect(await as(driver, () => agentMove(o.id, 'delivered', code === '1234' ? '4321' : '1234'))).toHaveProperty('error')
    expect(await as(driver, () => agentMove(o.id, 'delivered', code))).toEqual({})
    const [c] = await db`select base, amount from commissions where order_id = ${o.id}`
    expect(c).toEqual({ base: 7000, amount: 70 }) // 1 %
    const [i] = await db`select id from order_items where order_id = ${o.id}`
    expect(await as(client, () => sendReview(null, form({ item: i.id, rating: '5', body: 'Très bon miel' })))).toHaveProperty('ok')
    expect(await as(client, () => sendReview(null, form({ item: i.id, rating: '1' })))).toHaveProperty('error')
    const [r] = await db`select id, status from reviews where order_item_id = ${i.id}`
    expect(r.status).toBe('pending')
    expect(await as(staff, () => moderate(r.id, 'published'))).toEqual({})
    expect(await as(staff, () => createPayout(partnerId))).toEqual({})
    expect((await db`select net from payouts where partner_id = ${partnerId}`)[0].net).toBe(7000 - c.amount)
    expect(await as(staff, () => createPayout(partnerId))).toHaveProperty('error') // jamais deux fois
  })
  test('un renouvellement prolonge la période, une fin de période retire de la vente', async () => {
    const [a] = await db`select paid_until from partners where id = ${partnerId}`
    expect(await pay(await subscribe(seller))).toBe('succeeded')
    const [b] = await db`select paid_until from partners where id = ${partnerId}`
    expect(Math.abs(b.paid_until - a.paid_until) / 864e5).toBeGreaterThan(27)
    const [last] = await db`select id from subscriptions where partner_id = ${partnerId} and status = 'succeeded' order by period_end desc limit 1`
    const tick = async (when: string) => {
      const [{ t }] = await db`select now() + ${when}::interval as t`
      await db`update subscriptions set period_start = ${t}::timestamptz - interval '1 month', period_end = ${t} where id = ${last.id}`; await db`update partners set paid_until = ${t} where id = ${partnerId}`
      for (let i = 0; i < 2; i++) await cron(new Request('http://t/', { headers: { authorization: 'Bearer cron-de-test' } }))
      return db`select title from notifications where user_id = ${seller.id} and title in ('Votre abonnement se termine bientôt', 'Abonnement terminé') order by title desc`
    }
    expect(await tick('3 days')).toHaveLength(1) // un seul rappel, même si la tâche repasse
    expect(await db`select 1 from v_products where partner_id = ${partnerId}`).not.toHaveLength(0)
    expect(await tick('-1 minute')).toHaveLength(2)
    expect(await db`select 1 from v_products where partner_id = ${partnerId}`).toHaveLength(0)
    expect(await pay(await subscribe(seller))).toBe('succeeded') // repart d'aujourd'hui, pas de l'ancienne date
    process.env.PAYMENT_MODE = 'live' // passage en réel : les mois payés en test ne comptent plus
    try {
      const w = await person(), { placeOrder } = await import('@/lib/orders'), { quoteFor } = await import('@/app/actions')
      const id = await address(w), [v] = await db`select v.id from product_variants v join products p on p.id = v.product_id where p.partner_id = ${partnerId}`
      await as(w, () => addToCart({ variantId: v.id, qty: 1 }))
      const c = await as(w, () => quoteFor(id))
      expect(await as(w, () => placeOrder(w.id, { key: randomUUID(), addressId: id, modes: { [c.groups[0].key]: 'delivery' }, method: 'wave', expected: c.subtotal + c.groups[0].quote!.fee }))).toEqual({ error: expect.stringContaining('ne prend pas de commande'), refresh: true })
    } finally { process.env.PAYMENT_MODE = 'sandbox' }
    const { dropTestSubscriptions } = await import('@/lib/payments/subscriptions')
    const [kept] = await db`select paid_until from partners where id = ${partnerId}`
    await dropTestSubscriptions()
    expect((await db`select paid_until from partners where id = ${partnerId}`)[0].paid_until).toBeNull()
    await db`update partners set paid_until = ${kept.paid_until} where id = ${partnerId}`
    expect((await db`select paid_until > now() + interval '27 days' as ok from partners where id = ${partnerId}`)[0].ok).toBe(true)
  })
  test('mois offert : en vente sans payer, même en réel, puis le mois payé s’ajoute à la suite et les rappels partent', async () => {
    const w = await person('Maquis Offert'), png = new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')], 'rccm.png', { type: 'image/png' })
    await goes(as(w, () => applyPartner(null, form({ name: 'Maquis Offert', manager_name: 'Awa', phone: w.phone, email: 'v@test.local', city_id: String(abidjan), address: 'Rue des Jardins', type: 'restaurant', description: 'Un maquis de quartier bien tenu.', accept: 'on', documents: png }))))
    const [{ partner_id: id }] = await db`select partner_id from partner_members where user_id = ${w.id}`
    await expect(forUser(w.id, (tx) => tx`update partners set free_until = now() + interval '1 year' where id = ${id}`)).rejects.toThrow()
    await db`update partners set status = 'approved' where id = ${id}`
    await db`update partners set free_until = now() + interval '30 days', paid_until = now() + interval '30 days' where id = ${id}`
    const [cat] = await db`select id from categories where universe = 'food' limit 1`
    const [meal] = await db`insert into meals(partner_id, restaurant_id, category_id, slug, name, price) select ${id}, id, ${cat.id}, 'plat-offert', 'Plat offert', 2000 from restaurants where partner_id = ${id} returning id`
    await db`insert into restaurant_hours(restaurant_id, weekday, opens, closes) select r.id, d, '00:00', '23:59:59' from restaurants r, generate_series(0, 6) d where r.partner_id = ${id}`
    await db`insert into partner_zones(partner_id, zone_id) select ${id}, id from delivery_zones on conflict do nothing`
    process.env.PAYMENT_MODE = 'live'
    try {
      const c = await person(), { placeOrder } = await import('@/lib/orders'), { quoteFor } = await import('@/app/actions'), { dropTestSubscriptions } = await import('@/lib/payments/subscriptions')
      await dropTestSubscriptions()
      const at = await address(c); expect((await as(c, () => addToCart({ mealId: meal.id, qty: 1 }))).error).toBeUndefined()
      const q = await as(c, () => quoteFor(at))
      const r = await as(c, () => placeOrder(c.id, { key: randomUUID(), addressId: at, modes: { [q.groups[0].key]: 'delivery' }, method: 'wave', expected: q.subtotal + q.groups[0].quote!.fee }))
      expect(JSON.stringify(r)).not.toContain('ne prend pas de commande')
    } finally { process.env.PAYMENT_MODE = 'sandbox' }
    const tick = async (when: string) => {
      await db`update partners set free_until = now() + ${when}::interval, paid_until = now() + ${when}::interval where id = ${id}`
      for (let i = 0; i < 2; i++) await cron(new Request('http://t/', { headers: { authorization: 'Bearer cron-de-test' } }))
      return db`select 1 from notifications where user_id = ${w.id} and title like '%ois offert%'`
    }
    expect(await tick('20 days')).toHaveLength(0)
    expect(await pay(await subscribe(w))).toBe('succeeded')
    expect((await db`select round(extract(epoch from paid_until - now()) / 86400)::int as j from partners where id = ${id}`)[0].j).toBeGreaterThan(47) // 20 jours offerts puis un mois
    await db`delete from subscriptions where partner_id = ${id}`
    expect(await tick('3 days')).toHaveLength(1)
    expect(await tick('-1 minute')).toHaveLength(2)
    expect(await db`select 1 from v_meals where id = ${meal.id}`).toHaveLength(0)
  })
  test('la base refuse un saut de statut', async () => {
    const { p, orders: [o] } = await order(await person(), [(await variant(db`true`)).id])
    await pay(p)
    expect(await moveOrder(o.id, 'delivered', null)).toHaveProperty('error')
    await expect(system((tx) => tx`update orders set status = 'delivered' where id = ${o.id}`)).rejects.toThrow()
  })
  test('un client n’a aucun accès aux espaces professionnels', async () => {
    const w = await person()
    for (const f of [() => adminMove(randomUUID(), 'accepted'), () => createPayout(partnerId), () => partnerMove(randomUUID(), 'accepted'), () => agentMove(randomUUID(), 'delivering')]) await expect(as(w, f)).rejects.toThrow(/redirect|404/)
    expect(await sql`select * from orders`).toHaveLength(0)
    expect(await sql`select * from users`.catch(() => [])).toHaveLength(0)
  })
  test('trop de mots de passe faux bloquent la connexion', async () => {
    const w = await person(); g.__jar = new Map()
    let last
    for (let i = 0; i < 9; i++) last = await login(null, form({ id: w.phone, password: 'faux' }))
    expect(last?.error).toMatch(/Trop de tentatives/)
  })
  test('changer l’écriture du numéro ou passer par l’email ne rend pas d’essais', async () => {
    const w = await person(); g.__jar = new Map(); await db`update users set email = 'limite@test.local' where id = ${w.id}`
    const d = w.phone, forms = [d, `+225${d}`, `00225${d}`, d.replace(/(..)/g, '$1 '), d.replace(/(..)/g, '$1.'), `+225 ${d}`, `(${d})`, 'limite@test.local', 'LIMITE@test.local']
    let last
    for (const id of forms) last = await login(null, form({ id, password: 'faux' }))
    expect(last?.error).toMatch(/Trop de tentatives/)
  })
})
test('secours administrateur : le lien sert une fois, débloque la connexion, et un lien périmé ne fait rien', async () => {
  const { lienAdmin } = await import('../../db/acces-admin'), { resetPassword } = await import('@/app/actions'), { sha, token } = await import('@/lib/auth')
  const t = token(), fin = new Date(Date.now() + 36e5).toISOString(), vieux = token()
  await lienAdmin(ADMIN_URL, `${sha(vieux)}@${new Date(Date.now() - 1000).toISOString()}`)
  expect(await db`select 1 from password_resets where token_hash = ${sha(vieux)}`).toHaveLength(0)
  for (let i = 0; i < 2; i++) await lienAdmin(ADMIN_URL, `${sha(t)}@${fin}`)
  g.__jar = new Map(); g.__ip = 251
  for (let i = 0; i < 9; i++) await login(null, form({ id: STAFF.email, password: 'faux' }))
  expect(await goes(resetPassword(null, form({ token: t, password: STAFF.password })))).toContain('/connexion')
  await lienAdmin(ADMIN_URL, `${sha(t)}@${fin}`) // une nouvelle mise en ligne ne le rouvre pas
  expect(await resetPassword(null, form({ token: t, password: 'autremotdepasse' }))).toHaveProperty('error')
  g.__jar = new Map()
  expect(await goes(login(null, form({ id: STAFF.email, password: STAFF.password })))).toBe('/admin')
})
test('expireOrders ne touche pas aux commandes payées', async () => {
  const { p, orders: [o] } = await order(await person(), [(await variant(db`true`)).id])
  await pay(p); await expireOrders()
  expect(await status(o.id)).toBe('paid')
})
test('Market Place fermé : aucun produit à vendre, les restaurants continuent, une boutique ne peut ni s’inscrire ni payer', async () => {
  const { listMeals, listProducts, getCities } = await import('@/lib/catalog')
  const w = await person(), v = await variant(db`true`), png = new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')], 'rccm.png', { type: 'image/png' })
  const apply = (x: typeof w, type: string) => as(x, () => applyPartner(null, form({ name: `Commerce ${type}`, manager_name: 'Test', phone: x.phone, email: 'v@test.local', city_id: String(abidjan), address: 'Rue des Jardins', type, description: 'Un commerce de quartier bien tenu.', accept: 'on', documents: png })))
  const boutique = await person(); expect(await goes(apply(boutique, 'epicerie'))).toBe('/partenaire?bienvenue=1')
  await db`update partners set status = 'approved' where id = (select partner_id from partner_members where user_id = ${boutique.id})`
  await as(w, () => addToCart({ variantId: v.id, qty: 1 }))
  const avant = (await as(w, () => listProducts())).total
  await db`update settings set value = 'non' where key = 'market_place'`
  try {
    expect((await as(w, () => listProducts())).total).toBe(0)
    expect((await as(w, () => listMeals())).total).toBeGreaterThan(0)
    expect((await as(w, () => getCities())).some((c) => c.served)).toBe(true)
    expect((await as(w, () => addToCart({ variantId: v.id, qty: 1 }))).error).toBeTruthy()
    const id = await address(w), c = await as(w, () => getCart())
    expect(await as(w, () => checkout({ key: randomUUID(), addressId: id, modes: Object.fromEntries(c.groups.map((x) => [x.key, 'delivery'])), method: 'wave', expected: v.price }))).toHaveProperty('error')
    expect(await apply(await person(), 'epicerie')).toHaveProperty('error')
    expect(await goes(apply(await person(), 'restaurant'))).toBe('/partenaire?bienvenue=1')
    expect(await as(boutique, () => paySubscription('wave'))).toHaveProperty('error', expect.stringContaining('rien à payer'))
  } finally { await db`update settings set value = 'oui' where key = 'market_place'` }
  expect((await as(w, () => listProducts())).total).toBe(avant)
})
