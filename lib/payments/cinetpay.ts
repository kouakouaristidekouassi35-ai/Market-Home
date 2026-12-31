import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { SignatureError, type PaymentProvider } from './types'

// D'après https://docs.cinetpay.com (Checkout v2). Couvre Orange Money, MTN, Moov et Wave (Wave en direct passe devant si sa clé existe).
const post = async (path: string, body: object) => {
  const r = await fetch(`https://api-checkout.cinetpay.com/v2/${path}`, {
    method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', 'User-Agent': 'MarketHome/1.0' },
    body: JSON.stringify({ apikey: process.env.CINETPAY_API_KEY, site_id: process.env.CINETPAY_SITE_ID, ...body }),
  })
  return r.json() as Promise<{ code: string; message: string; description?: string; data?: Record<string, string> }>
}
const FIELDS = ['cpm_site_id', 'cpm_trans_id', 'cpm_trans_date', 'cpm_amount', 'cpm_currency', 'signature', 'payment_method', 'cel_phone_num', 'cpm_phone_prefixe',
  'cpm_language', 'cpm_version', 'cpm_payment_config', 'cpm_page_action', 'cpm_custom', 'cpm_designation', 'cpm_error_message']

export const cinetpay: PaymentProvider = {
  key: 'cinetpay', sandbox: false, methods: ['wave', 'orange_money', 'mtn_money', 'moov_money'],
  configured: () => process.env.PAYMENT_MODE === 'live' && !!process.env.CINETPAY_API_KEY && !!process.env.CINETPAY_SITE_ID && !!process.env.CINETPAY_SECRET_KEY,
  async create(p, urls) {
    const r = await post('payment', { transaction_id: p.reference, amount: p.amount, currency: 'XOF', channels: 'MOBILE_MONEY', lang: 'fr',
      description: 'Commande Market Home', notify_url: urls.webhook, return_url: urls.success })
    if (r.code !== '201' || !r.data?.payment_url) throw new Error(`CinetPay ${r.code} : ${r.description ?? r.message}`)
    return { redirectUrl: r.data.payment_url, providerRef: r.data.payment_token }
  },
  async parseWebhook(req) {
    const f = await req.formData()
    const want = createHmac('sha256', process.env.CINETPAY_SECRET_KEY!).update(FIELDS.map((k) => f.get(k) ?? '').join('')).digest()
    const got = Buffer.from(req.headers.get('x-token') ?? '', 'hex')
    if (got.length !== want.length || !timingSafeEqual(got, want)) throw new SignatureError()
    // La notification ne fait pas foi : on interroge CinetPay pour connaître l'état réel
    const reference = String(f.get('cpm_trans_id'))
    const c = await post('payment/check', { transaction_id: reference })
    const status = c.data?.status === 'ACCEPTED' ? 'succeeded' : c.data?.status === 'REFUSED' ? 'failed' : 'processing'
    return { eventId: createHash('sha256').update(`${reference}:${status}:${f.get('cpm_trans_date')}`).digest('hex'), type: `payment.${status}`, reference, status,
      amount: Number(c.data?.amount), currency: c.data?.currency ?? '', error: status === 'failed' ? c.message : undefined, payload: c }
  },
  refund: async () => 'manual',
}
