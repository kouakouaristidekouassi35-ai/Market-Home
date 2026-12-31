import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Method } from '../format'
import { SignatureError, type Charge, type PaymentProvider, type ProviderEvent } from './types'

// D'après https://docs.saspay.me (page de paiement hébergée). Le client y choisit Wave, Orange Money, MTN ou Moov.
const live = () => process.env.PAYMENT_MODE === 'live'
type Json = Record<string, unknown>
/** Un copier-coller depuis un téléphone ajoute souvent des espaces ou des guillemets. */
const key = () => (process.env.SASPAY_API_KEY ?? '').replace(/[\s"'\u200b\ufeff]/g, '')
/** Les clés de test ont leur propre serveur. */
const host = () => (key().startsWith('sk_test_') ? 'https://sandbox-api.saspay.me' : 'https://api.saspay.me')
async function api(method: 'GET' | 'POST', path: string, body?: object, wait = 9000): Promise<Json> {
  const r = await fetch(`${host()}/api/v1${path}`, {
    method, signal: AbortSignal.timeout(wait), cache: 'no-store', body: body && JSON.stringify(body),
    headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json', Accept: 'application/json' },
  })
  const j = (await r.json().catch(() => null)) as Json | null
  if (!r.ok || !j || j.success === false) throw new Error(`SasPay ${r.status} ${path.split('/')[1]} : ${JSON.stringify(j).slice(0, 300)}`)
  return (j.data && typeof j.data === 'object' ? j.data : j) as Json
}
const operator = (n: unknown): Method | undefined => (Object.entries({ wave: 'wave', orange: 'orange_money', mtn: 'mtn_money', moov: 'moov_money' } as const).find(([k]) => String(n ?? '').toLowerCase().includes(k))?.[1])

/** La page de paiement chez SasPay. Son état rapide interroge l'opérateur et peut échouer : la fiche complète prend alors le relais. */
async function session(id: string): Promise<{ status: string; tx: string | null; raw: Json }> {
  const path = `/checkout-sessions/${encodeURIComponent(id)}/`
  try {
    const s = await api('GET', `${path}status/`)
    return { status: String(s.status), tx: s.transaction_id ? String(s.transaction_id) : null, raw: s }
  } catch (first) {
    const s = await api('GET', path).catch(() => { throw first }), t = s.transaction as Json | string | null | undefined, tx = t && typeof t === 'object' ? t.id : t
    return { status: String(s.status), tx: tx ? String(tx) : null, raw: s }
  }
}
/** État réel d'un paiement, relu chez SasPay. Rien n'est confirmé sur la seule foi d'une notification. */
async function read(p: Charge): Promise<{ tx: string | null; event: ProviderEvent | null }> {
  if (!p.provider_ref) return { tx: null, event: null }
  const s = await session(p.provider_ref), tx = s.tx
  const base = { reference: p.reference, currency: 'XOF', amount: p.amount }
  if (s.status === 'PAID' && tx) {
    const t = await api('GET', `/payments/${encodeURIComponent(tx)}/verify/`)
    if (t.status !== 'SUCCESS') return { tx, event: null }
    // Montant demandé, hors frais SasPay ajoutés au client
    return { tx, event: { ...base, eventId: `${tx}:succeeded`, type: 'payment.succeeded', status: 'succeeded', amount: Number(t.requested_amount), currency: String(t.currency), method: operator(t.network), payload: { session: s.raw, transaction: t } } }
  }
  // Un essai refusé n'est pas définitif : le client peut recommencer sur la même page tant qu'elle est ouverte
  if (['CANCELLED', 'EXPIRED', 'FAILED'].includes(s.status))
    return { tx, event: { ...base, eventId: `${p.provider_ref}:failed`, type: 'payment.failed', status: 'failed', error: 'Paiement non abouti chez SasPay', payload: s.raw } }
  return { tx, event: null }
}

export const saspay: PaymentProvider = {
  key: 'saspay', methods: ['wave', 'orange_money', 'mtn_money', 'moov_money'],
  get sandbox() { return !live() },
  // Une clé de test ne sert jamais en réel, une clé réelle jamais en test
  configured: () => !!process.env.SASPAY_WEBHOOK_SECRET && key().startsWith(live() ? 'sk_live_' : 'sk_test_'),
  needsEmail: true,
  async create(p, urls, { label, customer }) {
    const s = await api('POST', '/checkout-sessions/', {
      amount: `${p.amount}.00`, currency: 'XOF', country: 'CI', description: `${label}, ${p.reference}`, customer_name: customer.name, customer_email: customer.email,
      ...(customer.phone ? { customer_phone: customer.phone } : {}), return_url: urls.success, metadata: { reference: p.reference },
      fee_charge_mode: 'ADD_ON', // les frais SasPay s'ajoutent au montant : ils dépassent la commission de 1 %
      expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
    })
    if (!s.id || !/^https:\/\//.test(String(s.checkout_url))) throw new Error('SasPay : réponse inattendue')
    return { redirectUrl: String(s.checkout_url), providerRef: String(s.id) }
  },
  async parseWebhook(req, open) {
    const raw = await req.text(), at = req.headers.get('x-webhook-timestamp') ?? '', got = req.headers.get('x-webhook-signature') ?? ''
    const want = createHmac('sha256', process.env.SASPAY_WEBHOOK_SECRET!).update(`${at}.${raw}`).digest('hex')
    if (!/^\d+$/.test(at) || Math.abs(Date.now() / 1000 - Number(at)) > 300 || !/^[0-9a-f]{64}$/.test(got) || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) throw new SignatureError()
    const b = JSON.parse(raw) as { event?: string; data?: { id?: string; amount?: string; network?: string } }
    if (!b.event?.startsWith('transaction.') || !b.data?.id) return null
    const mine = async (p: Charge) => { const x = await read(p).catch(() => null); return x?.tx === String(b.data!.id) ? x : null }
    const answer = (x: { event: ProviderEvent | null }) => x.event && { ...x.event, method: x.event.method ?? operator(b.data!.network) }
    // Notre référence figure dans la description de la page : on retrouve le paiement directement
    const t = await api('GET', `/payments/${encodeURIComponent(String(b.data.id))}/verify/`).catch(() => null)
    const reference = /MH[PA][0-9A-F]{16}/.exec(JSON.stringify([t, b.data]))?.[0]
    if (reference) for (const p of await open({ reference })) { const x = await mine(p); if (x) return answer(x) }
    // Sinon on relit les paiements en attente du même montant, à tour de rôle entre clients
    for (const amount of new Set([t?.requested_amount, b.data.amount].map(Number).filter((n) => n > 0))) {
      const all = await open({ amount })
      for (let i = 0; i < all.length; i += 10) {
        const x = (await Promise.all(all.slice(i, i + 10).map(mine))).find(Boolean)
        if (x) return answer(x)
      }
    }
    if (b.event === 'transaction.success') console.error('SasPay : transaction sans paiement correspondant', b.data.id)
    return null
  },
  check: async (p) => (await read(p)).event,
  refund: async () => 'manual', // aucun remboursement par API dans leur documentation
  async expire(p) { if (p.provider_ref) await api('POST', `/checkout-sessions/${encodeURIComponent(p.provider_ref)}/cancel/`) },
}

/** Essai réel de l'administrateur : une petite somme, sans lien avec une commande ni un abonnement. Marche même si la boutique est en mode test. */
export const TRIAL = 200
export const trialReady = () => !!key()
/** Forme de la clé, sans rien en révéler : repère une clé tronquée, masquée ou d'un autre type. */
export const keyShape = () => `${/^sk_(live|test)_/.exec(key())?.[0] ?? 'début inattendu, ni sk_live_ ni sk_test_'}, ${key().length} caractères${/[^\w-]/.test(key()) ? ', contient des caractères inhabituels (clé masquée ?)' : ''}`
export async function openTrial(email: string, back: string) {
  const s = await api('POST', '/checkout-sessions/', { amount: `${TRIAL}.00`, currency: 'XOF', country: 'CI', description: 'Essai Market Home', customer_name: 'Essai Market Home', customer_email: email, return_url: back, fee_charge_mode: 'ADD_ON' })
  if (!s.id || !/^https:\/\//.test(String(s.checkout_url))) throw new Error('SasPay : réponse inattendue')
  return { id: String(s.id), url: String(s.checkout_url) }
}
const num = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
export async function readTrial(id: string) {
  const s = await session(id)
  if (s.status !== 'PAID' || !s.tx) return { paid: false as const, status: s.status }
  const t = await api('GET', `/payments/${encodeURIComponent(s.tx)}/verify/`)
  return { paid: t.status === 'SUCCESS', status: String(t.status), amount: num(t.requested_amount), fee: num(t.client_fee), debited: num(t.debited_amount), net: num(t.net_amount) }
}
/** Tarifs d'encaissement du compte en Côte d'Ivoire, tels que SasPay les annonce. */
export async function readRates() {
  const all = (await api('GET', '/pricing/my-rates/')) as unknown
  const list = (Array.isArray(all) ? all : Array.isArray((all as Json)?.results) ? (all as Json).results : []) as Json[]
  return list.filter((x) => x.country_code === 'CI').map((x) => {
    const p = (x.payin ?? {}) as { available?: boolean; tiers?: Json[] }
    return { name: String(x.network_name ?? x.network_code), available: !!p.available, tiers: (p.tiers ?? []).map((t) => ({ percent: num(t.percent), fixed: num(t.fixed), min: num(t.min_amount), max: num(t.max_amount) })) }
  })
}
