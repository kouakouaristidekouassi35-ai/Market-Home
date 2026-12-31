import { applyEvent, isLive, openCharges, providers } from '@/lib/payments'
import { SignatureError } from '@/lib/payments/types'

/** Webhooks des prestataires. Seule une notification authentifiée peut confirmer un paiement. */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const p = Object.hasOwn(providers, (await params).provider) ? providers[(await params).provider] : null
  if (!p) return new Response(null, { status: 404 })
  if (!p.configured()) {
    // SasPay vérifie l'adresse avant de donner son secret : hors mode réel on répond, sans rien lire ni traiter
    if (!isLive()) { console.info('Webhook', p.key, 'reçu avant activation : ignoré'); return Response.json({ outcome: 'ignored' }) }
    return new Response(null, { status: 404 }) // en réel, un refus fait renvoyer l'événement plus tard
  }
  try {
    const e = await p.parseWebhook(req, (want) => openCharges(p.key, want))
    return Response.json({ outcome: e ? await applyEvent(p.key, e) : 'ignored' })
  } catch (e) {
    if (e instanceof SignatureError) return Response.json({ error: 'signature' }, { status: 401 })
    console.error('Webhook', p.key, e)
    return Response.json({ error: 'interne' }, { status: 500 }) // le prestataire renverra l'événement
  }
}
/** Certains prestataires testent l'adresse en GET avant de l'accepter. */
export const GET = () => new Response('ok')
