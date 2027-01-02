/** Photos détourées des rayons (public/objets), par identifiant de catégorie. */
const OBJETS: Record<string, string> = {
  fruits: 'ananas', legumes: 'tomate', viandes: 'boeuf', volailles: 'oeufs', huiles: 'huile', condiments: 'pate-arachide', 'produits-laitiers': 'lait', boissons: 'bissap', jus: 'jus-orange', boulangerie: 'pain-mie', entretien: 'eponge',
  alloco: 'alloco', 'poulet-braise': 'poulet-riz', 'riz-et-sauces': 'poulet-riz', grillades: 'brochettes', burgers: 'burger', sandwichs: 'sandwich', pizzas: 'pizza', 'jus-naturels': 'bissap', desserts: 'salade-fruits',
}
export const objetDe = (slug?: string) => slug ? OBJETS[slug] : undefined

/** Mosaïque de l'accueil : les cinq premiers rayons actifs, avec leurs photos (nom, largeur ou hauteur et place dans la tuile). */
export const MOSAIQUE: [slug: string, fond: string, photos: [string, React.CSSProperties][]][] = [
  ['fruits', 'menthe', [['ananas', { height: '70%', right: '5%', bottom: '3%', rotate: '7deg' }], ['salade-fruits', { width: '66%', left: '-10%', bottom: '-4%' }], ['mangue', { height: '45%', right: '-5%', bottom: '-9%' }]]],
  ['jus', 'rose', [['bissap', { height: '94%', right: '33%', bottom: '-15%' }], ['jus-orange', { height: '84%', right: '5%', bottom: '-13%' }]]],
  ['legumes', 'sauge', [['avocat', { height: '50%', right: '38%', bottom: '-7%' }], ['tomate', { height: '76%', right: '-5%', bottom: '-16%' }]]],
  ['boulangerie', 'miel', [['pain-mie', { height: '78%', right: '-5%', bottom: '-14%' }]]],
  ['huiles', 'menthe', [['huile', { height: '78%', right: '5%', bottom: '-13%' }]]],
  ['volailles', 'sauge', [['oeufs', { height: '80%', right: '-8%', bottom: '-18%' }]]],
  ['produits-laitiers', 'rose', [['lait', { height: '88%', right: '8%', bottom: '-12%' }]]],
  ['viandes', 'miel', [['boeuf', { height: '64%', right: '-10%', bottom: '-6%' }]]],
]
/** La même mosaïque quand le site ne présente que les restaurants. */
export const MOSAIQUE_REPAS: typeof MOSAIQUE = [
  ['poulet-braise', 'miel', [['poulet-riz', { width: '92%', right: '-6%', bottom: '-3%' }]]],
  ['alloco', 'sauge', [['alloco', { height: '82%', right: '-3%', bottom: '-12%' }]]],
  ['jus-naturels', 'rose', [['bissap', { height: '96%', right: '31%', bottom: '-16%' }], ['jus-orange', { height: '84%', right: '4%', bottom: '-14%' }]]],
  ['burgers', 'menthe', [['burger', { width: '84%', right: '-9%', bottom: '-3%' }]]],
  ['grillades', 'miel', [['brochettes', { height: '92%', right: '6%', bottom: '-20%', rotate: '12deg' }]]],
  ['pizzas', 'sauge', [['pizza', { width: '92%', right: '-16%', bottom: '-10%' }]]],
  ['desserts', 'rose', [['salade-fruits', { width: '90%', right: '-12%', bottom: '-10%' }]]],
]
export const TAILLES: Record<string, [number, number]> = { 'poulet-riz': [500, 428], alloco: [499, 402], burger: [499, 315], brochettes: [270, 500], pizza: [500, 332], ananas: [309, 498], 'salade-fruits': [500, 351], mangue: [340, 500], bissap: [209, 499], 'jus-orange': [336, 499], avocat: [475, 364], tomate: [498, 420], 'pain-mie': [418, 500], huile: [369, 499], oeufs: [500, 499], lait: [164, 499], boeuf: [499, 325] }
