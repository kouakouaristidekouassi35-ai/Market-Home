export type Univers = 'market' | 'food' | 'service'
/** Trois univers, trois navigations. L'accueil et les pages communes (compte, panier) n'appartiennent à aucun. */
export const UNIVERS: Record<Univers, { href: string; name: string; short: string; baseline: string; image: string; w: number; h: number; ciel: string; nav: [string, string][] }> = {
  market: { href: '/supermarket', name: 'Market Place', short: 'Boutiques et produits', baseline: 'Vos boutiques, à portée de main.', image: '/scene/market.webp', w: 1000, h: 903, ciel: 'radial-gradient(90% 80% at 72% 38%, #2fae78 0%, #14724d 38%, #0a3d2a 100%)',
    nav: [['/supermarket', 'Produits'], ['/boutiques', 'Boutiques'], ['/supermarket?tri=nouveau', 'Nouveautés'], ['/supermarket?local=1', 'Produits ivoiriens'], ['/supermarket?promo=1', 'Promotions']] },
  food: { href: '/food', name: 'Mark Food', short: 'Restaurants et repas', baseline: 'Les saveurs qui vous ressemblent.', image: '/scene/food.webp', w: 1000, h: 786, ciel: 'radial-gradient(85% 80% at 72% 42%, #e07a22 0%, #8a3a0c 40%, #2b1203 100%)',
    nav: [['/food', 'La carte'], ['/food/restaurants', 'Restaurants'], ['/food?ouvert=1', 'Ouvert maintenant'], ['/food?tri=rapide', 'Les plus rapides'], ['/food?promo=1', 'Promotions']] },
  service: { href: '/services', name: 'Service', short: 'Services numériques', baseline: 'Vos idées prennent forme en ligne.', image: '/scene/service.webp', w: 1000, h: 760, ciel: 'radial-gradient(80% 75% at 72% 40%, #0f6a4b 0%, #07301f 45%, #020c08 100%)',
    nav: [['/services', 'Prestations'], ['/services#methode', 'Comment ça marche'], ['/services/devis', 'Demander un devis'], ['/compte/demandes', 'Mes demandes']] },
}
const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`)
export const universOf = (path: string): Univers | null => under(path, '/supermarket') || under(path, '/boutiques') ? 'market' : under(path, '/food') ? 'food' : under(path, '/services') ? 'service' : null
