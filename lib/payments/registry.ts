import 'server-only'
import { randomBytes } from 'node:crypto'
import { system } from '../db'
import { METHODS, type Method } from '../format'
import { cinetpay } from './cinetpay'
import { sandbox } from './sandbox'
import { saspay } from './saspay'
import type { Charge, PaymentProvider } from './types'
import { wave } from './wave'

/** L'ordre compte : le premier prestataire configuré qui propose le moyen choisi est utilisé. */
export const providers: Record<string, PaymentProvider> = { saspay, wave, cinetpay, sandbox }
export const isLive = () => process.env.PAYMENT_MODE === 'live'
export const providerFor = (m: Method) => Object.values(providers).find((p) => p.configured() && p.methods.includes(m))
export const availableMethods = () => (Object.keys(METHODS) as Method[]).map((key) => ({ key, label: METHODS[key], available: !!providerFor(key), saspay: providerFor(key)?.key === 'saspay' }))
const site = () => (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
export const newReference = (prefix: 'MHP' | 'MHA') => prefix + randomBytes(8).toString('hex').toUpperCase()

/** Coordonnées transmises au prestataire. Sans email, SasPay refuse : on utilise alors celui du service client. */
export async function payer(userId: string, provider: PaymentProvider) {
  const [c] = await system((tx) => tx`select p.full_name as name, coalesce(u.email::text, nullif(setting('support_email'), '')) as email, u.phone from users u join profiles p on p.user_id = u.id where u.id = ${userId}`)
  return provider.needsEmail && !c?.email ? null : (c as unknown as { name: string; email: string | null; phone: string | null })
}
export const NEED_EMAIL = 'Ajoutez une adresse email à votre profil : elle est demandée pour payer.'

/** Ouvre la page du prestataire pour un paiement ou un abonnement déjà enregistré. */
export async function launch(table: 'payments' | 'subscriptions', p: Charge, provider: PaymentProvider, customer: { name: string; email: string | null; phone: string | null }, path: string, label: string): Promise<{ url: string } | { error: string }> {
  try {
    const back = `${site()}${path}`
    const s = await provider.create(p, { success: back, error: `${back}?paiement=echec`, webhook: `${site()}/api/paiements/${provider.key}` }, { label, customer })
    await system((tx) => tx`update ${tx(table)} set provider_ref = ${s.providerRef}, redirect_url = ${s.redirectUrl}, updated_at = now() where id = ${p.id}`)
    return { url: s.redirectUrl }
  } catch (e) {
    console.error('Ouverture du paiement impossible', p.reference, e)
    await system((tx) => tx`update ${tx(table)} set status = 'failed', error = ${String(e).slice(0, 500)}, updated_at = now() where id = ${p.id}`)
    return { error: `${METHODS[p.method]} ne répond pas. Réessayez ou choisissez un autre moyen de paiement.` }
  }
}
