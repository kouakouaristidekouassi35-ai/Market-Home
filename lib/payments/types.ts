import type { Method } from '../format'

export type PaymentRow = { id: string; reference: string; amount: number; method: Method; provider: string; provider_ref: string | null; status: string; refunded: number; order_ids: string[]; user_id: string; checkout_id: string }
export type ProviderEvent = {
  eventId: string; type: string; reference: string; status: 'succeeded' | 'failed' | 'processing'
  amount: number; currency: string; providerRef?: string; error?: string; payload: unknown
}
export interface PaymentProvider {
  key: string
  sandbox: boolean
  methods: Method[]
  configured(): boolean
  /** Ouvre la transaction chez le prestataire et renvoie l'adresse où envoyer le client. */
  create(p: PaymentRow, urls: { success: string; error: string; webhook: string }): Promise<{ redirectUrl: string; providerRef: string }>
  /** Authentifie le webhook. Lève une erreur si la signature est invalide. */
  parseWebhook(req: Request): Promise<ProviderEvent | null>
  /** `manual` : le prestataire n'offre pas ce remboursement par API, un administrateur doit le traiter. */
  refund(p: PaymentRow, amount: number): Promise<'done' | 'manual'>
  expire?(p: PaymentRow): Promise<void>
}
export class SignatureError extends Error {}
