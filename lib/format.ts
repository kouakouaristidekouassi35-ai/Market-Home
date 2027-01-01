export const fcfa = (n: number) => `${n.toLocaleString('fr-FR').replace(/\s/g, '\u202f')}\u00a0FCFA`
export const TZ = 'Africa/Abidjan'
export const date = (d: Date | string, o: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, ...o }).format(new Date(d))
export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const minutes = (a: number, b?: number) => {
  const f = (m: number) => (m >= 1440 && m % 1440 === 0 ? `${m / 1440} j` : m >= 120 ? `${Math.round(m / 60)} h` : `${m} min`)
  return b && b !== a ? (a >= 120 === b >= 120 ? `${f(a).replace(/ .*/, '')}–${f(b)}` : `${f(a)}–${f(b)}`) : f(a)
}
/** Numéro ivoirien à 10 chiffres, normalisé en +225XXXXXXXXXX. Renvoie null si invalide. */
export function phoneCI(raw: string): string | null {
  const d = raw.replace(/[\s.\-()]/g, '').replace(/^(\+|00)225/, '')
  return /^(01|05|07|2[157])\d{8}$/.test(d) ? `+225${d}` : null
}

export const STATUS = {
  pending: 'En attente', paid: 'Paiement confirmé', accepted: 'Acceptée', preparing: 'En préparation',
  ready: 'Prête', delivering: 'En livraison', delivered: 'Livrée', cancelled: 'Annulée',
} as const
export type OrderStatus = keyof typeof STATUS
export const METHODS = { wave: 'Wave', orange_money: 'Orange Money', mtn_money: 'MTN Money', moov_money: 'Moov Money' } as const
export type Method = keyof typeof METHODS
export const PAY_STATUS: Record<string, string> = {
  pending: 'En attente', processing: 'En cours', succeeded: 'Réussi', failed: 'Échoué', cancelled: 'Annulé',
  refunded: 'Remboursé', partially_refunded: 'Remboursé en partie',
}
export const PARTNER_TYPES = {
  supermarche: 'Supermarché', epicerie: 'Épicerie', commerce_alimentaire: 'Commerce alimentaire', restaurant: 'Restaurant',
  fast_food: 'Fast-food', patisserie: 'Pâtisserie', boutique_specialisee: 'Boutique spécialisée',
} as const
export const FAMILIES = { web: 'Sites et applications', design: 'Design et image', video: 'Vidéo et animation', marketing: 'Visibilité et marketing' } as const
export const SHAPES = { site: 'Fenêtre de site', boutique: 'Boutique', mobile: 'Téléphone', identite: 'Identité', visuels: 'Visuels', video: 'Vidéo', social: 'Conversation', recherche: 'Recherche' } as const
export type Shape = keyof typeof SHAPES
export const REQUEST_STATUS = { new: 'Reçue', contacted: 'Prise en charge', quoted: 'Devis envoyé', accepted: 'Projet lancé', done: 'Projet livré', closed: 'Close' } as const
/** Activités acceptées quand le Market Place est fermé : celles qui vendent des plats. */
export const partnerTypes = (marche: boolean) => Object.entries(PARTNER_TYPES).filter(([k]) => marche || isRestaurantType(k))
export const isRestaurantType = (t: string) => ['restaurant', 'fast_food', 'patisserie'].includes(t)
export const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
