import type { Method } from '../format'

/** Une somme à encaisser : paiement de commande ou abonnement vendeur. */
export type Charge = { id: string; reference: string; amount: number; method: Method; provider: string; provider_ref: string | null; status: string }
export type PaymentRow = Charge & { refunded: number; order_ids: string[]; user_id: string; checkout_id: string }
export type ProviderEvent = {
  eventId: string; type: string; reference: string; status: 'succeeded' | 'failed' | 'processing'
  amount: number; currency: string; providerRef?: string; error?: string; method?: Method; payload: unknown
}
export interface PaymentProvider {
  key: string
  readonly sandbox: boolean
  methods: Method[]
  configured(): boolean
  /** Le prestataire exige l'adresse email du client. */
  needsEmail?: boolean
  /** Ouvre la transaction chez le prestataire et renvoie l'adresse où envoyer le client. */
  create(p: Charge, urls: { success: string; error: string; webhook: string }, about: { label: string; customer: { name: string; email: string | null; phone: string | null } }): Promise<{ redirectUrl: string; providerRef: string }>
  /** Authentifie le webhook. Lève une erreur si la signature est invalide. */
  parseWebhook(req: Request, open: (want: { reference?: string; amount?: number }) => Promise<Charge[]>): Promise<ProviderEvent | null>
  /** Relit l'état réel chez le prestataire, si une notification s'est perdue. `null` : rien de nouveau. */
  check?(p: Charge): Promise<ProviderEvent | null>
  /** `manual` : le prestataire n'offre pas ce remboursement par API, un administrateur doit le traiter. */
  refund(p: Charge, amount: number): Promise<'done' | 'manual'>
  expire?(p: Charge): Promise<void>
}
export class SignatureError extends Error {}
