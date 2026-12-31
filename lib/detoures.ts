/** Photos détourées du catalogue de démonstration et des rayons. Un article sans détourage garde sa propre photo, en plein cadre. */
const PRODUITS: Record<string, string> = {
  'mangue-kent': 'mangue', 'ananas-pain-de-sucre': 'ananas', 'tomates-fraiches': 'tomate', avocat: 'avocat', 'oeufs-frais': 'oeufs', 'lait-entier': 'lait', 'huile-d-arachide': 'huile', 'jus-d-orange': 'jus-orange',
  'pain-de-mie': 'pain-mie', 'pate-d-arachide': 'pate-arachide', 'yaourt-nature': 'yaourt', 'noix-de-cajou-grillees': 'cajou', 'eponges-de-cuisine': 'eponge', 'savon-de-menage': 'savon',
  alloco: 'alloco', 'pizza-margherita': 'pizza', 'burger-classique': 'burger', 'sandwich-poulet': 'sandwich', 'bissap-maison': 'bissap', 'brochettes-de-boeuf': 'brochettes', 'salade-de-fruits': 'salade-fruits',
}
export const detoure = (x: { slug: string; is_demo: boolean }) => (x.is_demo ? PRODUITS[x.slug] : undefined)
/** Rayons mis en avant sur l'accueil, dans l'ordre. */
export const RAYONS = {
  supermarket: { fruits: 'ananas', legumes: 'tomate', viandes: 'boeuf', volailles: 'oeufs', jus: 'jus-orange', huiles: 'huile', boulangerie: 'pain-mie', entretien: 'eponge' },
  food: { alloco: 'alloco', grillades: 'brochettes', 'poulet-braise': 'poulet-riz', burgers: 'burger', pizzas: 'pizza', sandwichs: 'sandwich', 'jus-naturels': 'bissap', desserts: 'salade-fruits' },
} as const
