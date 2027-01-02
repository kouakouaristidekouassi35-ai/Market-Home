import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { SignatureError, type PaymentProvider } from './types'

/** Bac à sable interne : aucun argent. Il signe de vrais webhooks pour exercer tout le circuit de production. */
const secret = () => {
  const s = process.env.SANDBOX_WEBHOOK_SECRET
  if (!s) throw new Error('SANDBOX_WEBHOOK_SECRET manquant')
  return s
}
export const signSandbox = (body: string, t: number) => createHmac('sha256', secret()).update(`${t}.${body}`).digest('hex')
export function sandboxEvent(p: { reference: string; amount: number }, outcome: 'succeeded' | 'failed') {
  const body = JSON.stringify({ id: `sbx_${randomUUID()}`, type: `payment.${outcome}`, reference: p.reference, amount: p.amount, currency: 'XOF', status: outcome })
  const t = Math.floor(Date.now() / 1000)
  return { body, headers: { 'content-type': 'application/json', 'x-sandbox-signature': `t=${t},v1=${signSandbox(body, t)}` } }
}
export const sandbox: PaymentProvider = {
  key: 'sandbox', sandbox: true, methods: ['wave', 'orange_money', 'mtn_money', 'moov_money'],
  configured: () => process.env.PAYMENT_MODE !== 'live' && !!process.env.SANDBOX_WEBHOOK_SECRET,
  async create(p) {
    return { redirectUrl: `/paiement/test/${p.reference}`, providerRef: `sbx_${p.reference}` }
  },
  async parseWebhook(req) {
    const raw = await req.text()
    const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(req.headers.get('x-sandbox-signature') ?? '')
    if (!m || Math.abs(Date.now() / 1000 - Number(m[1])) > 300 || !timingSafeEqual(Buffer.from(m[2], 'hex'), Buffer.from(signSandbox(raw, Number(m[1])), 'hex')))
      throw new SignatureError()
    const b = JSON.parse(raw)
    return { eventId: b.id, type: b.type, reference: b.reference, status: b.status, amount: b.amount, currency: b.currency, payload: b, error: b.status === 'failed' ? 'Refusé dans le bac à sable' : undefined }
  },
  refund: async () => 'done',
}
