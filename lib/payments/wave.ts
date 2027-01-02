import { createHmac, timingSafeEqual } from 'node:crypto'
import { SignatureError, type PaymentProvider } from './types'

// D'après https://docs.wave.com/checkout et https://docs.wave.com/webhook
const api = async (path: string, body?: object) => {
  const r = await fetch(`https://api.wave.com${path}`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${process.env.WAVE_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
  })
  if (!r.ok) throw new Error(`Wave ${r.status} : ${(await r.text()).slice(0, 300)}`)
  const t = await r.text()
  return t ? JSON.parse(t) : {}
}
export const wave: PaymentProvider = {
  key: 'wave', sandbox: false, methods: ['wave'],
  configured: () => process.env.PAYMENT_MODE === 'live' && !!process.env.WAVE_API_KEY && !!process.env.WAVE_WEBHOOK_SECRET,
  async create(p, urls) {
    const s = await api('/v1/checkout/sessions', { amount: String(p.amount), currency: 'XOF', client_reference: p.reference, success_url: urls.success, error_url: urls.error })
    return { redirectUrl: s.wave_launch_url, providerRef: s.id }
  },
  async parseWebhook(req) {
    const raw = await req.text()
    const parts = (req.headers.get('wave-signature') ?? '').split(',').map((x) => x.trim().split('='))
    const t = parts.find(([k]) => k === 't')?.[1] ?? ''
    const want = createHmac('sha256', process.env.WAVE_WEBHOOK_SECRET!).update(t + raw).digest()
    const ok = parts.some(([k, v]) => k === 'v1' && /^[0-9a-f]{64}$/i.test(v ?? '') && timingSafeEqual(Buffer.from(v, 'hex'), want))
    if (!ok || Math.abs(Date.now() / 1000 - Number(t)) > 300) throw new SignatureError()
    const e = JSON.parse(raw)
    if (!String(e.type).startsWith('checkout.session.') || !e.data?.client_reference) return null
    const done = e.type === 'checkout.session.completed' && e.data.payment_status === 'succeeded'
    // Un échec Wave n'est pas définitif : le client peut réessayer dans la même session
    return { eventId: e.id, type: e.type, reference: e.data.client_reference, status: done ? 'succeeded' : 'processing', amount: Number(e.data.amount), currency: e.data.currency,
      providerRef: e.data.id, error: e.data.last_payment_error?.message, payload: e }
  },
  async refund(p, amount) {
    if (amount !== p.amount || !p.provider_ref) return 'manual' // l'API Wave rembourse la session entière uniquement
    await api(`/v1/checkout/sessions/${p.provider_ref}/refund`)
    return 'done'
  },
  async expire(p) {
    if (p.provider_ref) await api(`/v1/checkout/sessions/${p.provider_ref}/expire`)
  },
}
