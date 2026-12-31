import { createHmac, randomUUID } from 'node:crypto'
import postgres from 'postgres'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { POST as webhook } from '@/app/api/paiements/[provider]/route'
import { sql } from '@/lib/db'
import { openPayment, providerFor, recheck } from '@/lib/payments'
import { openTrial, readTrial, trialReady } from '@/lib/payments/saspay'
import type { PaymentRow } from '@/lib/payments/types'
import { ADMIN_URL } from '../db'

// SasPay est imité d'après sa documentation : aucun appel réel, aucun vrai compte.
const db = postgres(ADMIN_URL, { max: 1, onnotice: () => {} })
type Session = { id: string; amount: string; status: string; transaction_id: string | null; transaction_status: string | null; requested: string; tx: string; body: Record<string, unknown> }
const sessions = new Map<string, Session>()
let cancelled: string[] = [], described = false
const answer = (data: unknown, status = 200) => new Response(JSON.stringify({ success: status < 300, data, code: status }), { status })
beforeEach(() => {
  sessions.clear(); cancelled = []; described = false
  Object.assign(process.env, { SASPAY_API_KEY: 'sk_test_x', SASPAY_WEBHOOK_SECRET: 'whsec' })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace('/api/v1', '')
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${process.env.SASPAY_API_KEY}`)
    if (path === '/checkout-sessions/') {
      const body = JSON.parse(String(init.body)), id = randomUUID()
      sessions.set(id, { id, amount: body.amount, status: 'PENDING', transaction_id: null, transaction_status: null, requested: body.amount, tx: 'SUCCESS', body })
      return answer({ id, checkout_url: `https://pay.saspay.me/${id}`, status: 'PENDING' }, 201)
    }
    const [, kind, id, what] = path.split('/')
    if (what === 'cancel') { cancelled.push(id); return answer({}) }
    if (kind === 'checkout-sessions') return answer(sessions.get(id))
    const s = [...sessions.values()].find((x) => x.transaction_id === id)
    if (!s) return answer({}, 404)
    return answer({ description: described ? s.body.description : null, status: s.tx, requested_amount: s.requested, client_fee: '50.00', currency: 'XOF', network: 'orange_ci' })
  })
})
afterEach(() => { vi.unstubAllGlobals(); delete process.env.SASPAY_API_KEY; delete process.env.SASPAY_WEBHOOK_SECRET; process.env.PAYMENT_MODE = 'sandbox' })
afterAll(async () => { await db.end(); await sql.end() })

let n = 0
/** Une commande en attente, créée directement en base. */
async function due(email: string | null = `sas${++n}@test.local`) {
  const [u] = await db`insert into users(email, phone, password_hash) values (${email}, ${`+22505000${String(++n).padStart(5, '0')}`}, 'x') returning id`
  await db`insert into profiles(user_id, full_name) values (${u.id}, 'Awa SasPay')`
  const [c] = await db`insert into checkouts(user_id, idempotency_key, total, is_sandbox) values (${u.id}, ${randomUUID()}, 7000, true) returning id`
  const [o] = await db`insert into orders(checkout_id, user_id, partner_id, universe, mode, subtotal, discount, delivery_fee, total, eta_min, eta_max, handover_code, is_sandbox, expires_at)
    select ${c.id}, ${u.id}, id, 'supermarket', 'pickup', 7000, 0, 0, 7000, 10, 20, '1234', true, now() + interval '30 minutes' from partners where is_house returning id`
  return { user: u.id as string, checkout: c.id as string, order: o.id as string }
}
const row = async (checkout: string) => (await db<PaymentRow[]>`select * from payments where checkout_id = ${checkout} order by created_at desc limit 1`)[0]
const status = async (id: string) => (await db`select status from orders where id = ${id}`)[0].status
const settle = (p: PaymentRow, o: Partial<Session> = {}) => Object.assign(sessions.get(p.provider_ref!)!, { status: 'PAID', transaction_id: randomUUID(), transaction_status: 'SUCCESS' }, o)
const send = async (event: string, data: object, { at = Math.floor(Date.now() / 1000), key = 'whsec' } = {}) => {
  const body = JSON.stringify({ event, data })
  const r = await webhook(new Request('http://t/', { method: 'POST', body, headers: { 'x-webhook-timestamp': String(at), 'x-webhook-signature': createHmac('sha256', key).update(`${at}.${body}`).digest('hex') } }), { params: Promise.resolve({ provider: 'saspay' }) })
  return { code: r.status, ...(await r.json()) }
}

test('la page SasPay est ouverte avec le montant exact et les frais à la charge du client', async () => {
  const d = await due(), r = await openPayment(d.checkout, d.user, 'wave') as { url: string }, p = await row(d.checkout)
  expect(r.url).toBe(`https://pay.saspay.me/${p.provider_ref}`)
  expect(p.provider).toBe('saspay')
  expect(sessions.get(p.provider_ref!)!.body).toMatchObject({ amount: '7000.00', currency: 'XOF', country: 'CI', customer_name: 'Awa SasPay', fee_charge_mode: 'ADD_ON', return_url: expect.stringContaining(`/commande/${d.checkout}`) })
})
test('la notification confirme la bonne commande, une seule fois', async () => {
  const a = await due(), b = await due()
  for (const d of [a, b]) await openPayment(d.checkout, d.user, 'wave')
  const s = settle(await row(a.checkout)), data = { id: s.transaction_id, amount: '7000.00', status: 'SUCCESS' }
  expect(await send('transaction.success', data)).toEqual({ code: 200, outcome: 'succeeded' })
  expect([await status(a.order), await status(b.order)]).toEqual(['paid', 'pending'])
  expect((await row(a.checkout)).method).toBe('orange_money') // l'opérateur réellement utilisé
  expect((await send('transaction.success', data)).outcome).toBe('ignored')
})
test('signature fausse ou périmée : refus', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const s = settle(await row(d.checkout)), data = { id: s.transaction_id, amount: '7000.00' }
  expect((await send('transaction.success', data, { key: 'autre' })).code).toBe(401)
  expect((await send('transaction.success', data, { at: Math.floor(Date.now() / 1000) - 900 })).code).toBe(401)
  expect(await status(d.order)).toBe('pending')
})
test('une notification ne suffit pas si SasPay ne confirme pas le paiement ou le montant', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const s = settle(await row(d.checkout), { tx: 'PENDING' }), data = { id: s.transaction_id, amount: '7000.00' }
  expect((await send('transaction.success', data)).outcome).toBe('ignored')
  Object.assign(s, { tx: 'SUCCESS', requested: '100.00' })
  expect((await send('transaction.success', data)).outcome).toBe('amount_mismatch')
  expect(await status(d.order)).toBe('pending')
  expect((await send('webhook.test', {})).outcome).toBe('ignored')
})
test('avant activation, l’adresse répond sans rien confirmer', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const s = settle(await row(d.checkout)), data = { id: s.transaction_id, amount: '7000.00' }
  delete process.env.SASPAY_WEBHOOK_SECRET
  expect(await send('transaction.success', data)).toEqual({ code: 200, outcome: 'ignored' })
  expect([await status(d.order), (await row(d.checkout)).status]).toEqual(['pending', 'pending'])
  process.env.PAYMENT_MODE = 'live' // en réel, rien n'est avalé en silence
  const r = await webhook(new Request('http://t/', { method: 'POST', body: '{}' }), { params: Promise.resolve({ provider: 'saspay' }) })
  expect(r.status).toBe(404)
})
test('un essai refusé laisse recommencer, une notification perdue est rattrapée', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const p = await row(d.checkout), s = sessions.get(p.provider_ref!)!
  Object.assign(s, { transaction_id: randomUUID(), transaction_status: 'FAILED' })
  expect((await send('transaction.failed', { id: s.transaction_id, amount: '7000.00' })).outcome).toBe('ignored')
  expect((await row(d.checkout)).status).toBe('pending')
  settle(p)
  expect(await recheck(p)).toBe('succeeded')
  expect(await status(d.order)).toBe('paid')
})
test('changer de moyen ferme la page précédente', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const first = await row(d.checkout); await openPayment(d.checkout, d.user, 'mtn_money')
  expect(cancelled).toEqual([first.provider_ref])
})
test('sans email, le paiement explique quoi faire', async () => {
  const d = await due(null)
  expect(await openPayment(d.checkout, d.user, 'wave')).toEqual({ error: expect.stringContaining('email') })
})
test('une clé de test est refusée en mode réel, une clé réelle en mode test', () => {
  expect(providerFor('wave')?.key).toBe('saspay')
  process.env.PAYMENT_MODE = 'live'
  expect(providerFor('wave')?.key).not.toBe('saspay')
  process.env.SASPAY_API_KEY = 'sk_live_x'
  for (const m of ['wave', 'orange_money', 'mtn_money', 'moov_money'] as const) expect(providerFor(m)?.key).toBe('saspay')
  process.env.PAYMENT_MODE = 'sandbox'
  expect(providerFor('wave')?.key).toBe('sandbox')
})
test('essai réel de l’administrateur : possible sans ouvrir les vrais paiements aux visiteurs', async () => {
  process.env.SASPAY_API_KEY = 'sk_live_x'
  expect([trialReady(), providerFor('wave')?.key]).toEqual([true, 'sandbox'])
  const t = await openTrial('a@test.local', 'https://x/admin/paiements')
  expect(await readTrial(t.id)).toEqual({ paid: false, status: 'PENDING' })
  Object.assign(sessions.get(t.id)!, { status: 'PAID', transaction_id: randomUUID(), transaction_status: 'SUCCESS' })
  expect(await readTrial(t.id)).toEqual({ paid: true, status: 'SUCCESS', amount: 200, fee: 50, debited: null, net: null })
})

test('un état rapide en panne est relu sur la fiche complète, et l’erreur d’origine reste lisible', async () => {
  const { id } = await openTrial('a@test.local', 'http://t/'), normal = globalThis.fetch, tx = randomUUID()
  Object.assign(sessions.get(id)!, { status: 'PAID', transaction_id: tx, transaction: { id: tx } })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => (url.endsWith('/status/') ? answer({ message: 'opérateur muet' }, 500) : normal(url, init)))
  expect(await readTrial(id)).toMatchObject({ paid: true, fee: 50 })
  vi.stubGlobal('fetch', async (url: string) => answer({ message: url.endsWith('/status/') ? 'opérateur muet' : 'autre' }, 500))
  await expect(readTrial(id)).rejects.toThrow('opérateur muet')
})

/** Un client ouvre beaucoup de paiements du même montant, plus récents que celui des autres. */
async function flood(count: number) {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const p = await row(d.checkout)
  await db`insert into payments(reference, checkout_id, user_id, method, provider, provider_ref, amount, order_ids, is_sandbox, status, created_at)
    select 'MHPX' || gen_random_uuid(), ${d.checkout}, ${d.user}, 'wave', 'saspay', gen_random_uuid()::text, 7000, '{}', true, 'cancelled', now() + interval '1 minute' from generate_series(1, ${count})`
  return p
}
test('les paiements ouverts en masse par un client n’empêchent pas de confirmer celui d’un autre', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const s = settle(await row(d.checkout)); await flood(150)
  expect((await send('transaction.success', { id: s.transaction_id, amount: '7000.00' })).outcome).toBe('succeeded')
  expect(await status(d.order)).toBe('paid')
})
test('la référence du paiement suffit à le retrouver, sans relire les autres', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  const s = settle(await row(d.checkout)); await flood(5); described = true
  const seen = vi.fn(globalThis.fetch); vi.stubGlobal('fetch', seen)
  expect((await send('transaction.success', { id: s.transaction_id, amount: '7000.00' })).outcome).toBe('succeeded')
  expect(seen).toHaveBeenCalledTimes(3)
})
test('une commande payée sans notification n’est pas annulée au bout du délai', async () => {
  const d = await due(); await openPayment(d.checkout, d.user, 'wave')
  settle(await row(d.checkout)); await flood(150)
  await db`update orders set expires_at = now() - interval '1 minute' where id = ${d.order}`
  const { expireOrders } = await import('@/lib/orders'); await expireOrders()
  expect(await status(d.order)).toBe('paid')
})
test('suivre sa commande n’interroge jamais SasPay pour celles des autres, ni plus d’une fois par 10 secondes', async () => {
  const { expireOrders } = await import('@/lib/orders'), a = await due(), b = await due()
  for (const d of [a, b]) await openPayment(d.checkout, d.user, 'wave')
  await db`update orders set expires_at = now() - interval '1 minute' where id in ${db([a.order, b.order])}`
  const other = (await row(b.checkout)).provider_ref!, p = await row(a.checkout)
  const seen = vi.fn(globalThis.fetch); vi.stubGlobal('fetch', seen)
  await Promise.all(Array.from({ length: 5 }, () => recheck(p)))
  expect(seen).toHaveBeenCalledTimes(1)
  await expireOrders({ checkoutId: a.checkout })
  expect(seen).toHaveBeenCalledTimes(1)
  expect(seen.mock.calls.flat().join()).not.toContain(other)
  expect([await status(a.order), await status(b.order)]).toEqual(['cancelled', 'pending'])
})
