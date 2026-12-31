import postgres from 'postgres'
import { slugify } from '../lib/format.ts'

/** Prestations d'exemple, sans prix inventé : tout est « sur devis », marqué « Démo » et supprimable avec le reste de la démonstration. */
const LIST = [
  { n: 'Site vitrine', f: 'web', s: 'site', star: 1, t: 'Votre activité présentée clairement, sur tous les écrans.', d: 'Un site rapide et lisible sur téléphone, avec vos informations, vos photos et un moyen simple de vous contacter.', l: ['Maquette adaptée à votre activité', 'Pages de présentation et de contact', 'Version téléphone et ordinateur', 'Mise en ligne'] },
  { n: 'Boutique en ligne', f: 'web', s: 'boutique', star: 1, t: 'Vendez vos produits à toute heure.', d: 'Un catalogue, un panier et un suivi des commandes que vous gérez vous-même.', l: ['Catalogue et gestion du stock', 'Panier et commande', 'Raccordement à votre moyen de paiement', 'Prise en main avec vous'] },
  { n: 'Application mobile', f: 'web', s: 'mobile', star: 1, t: 'Votre service dans la poche de vos clients.', d: 'De l’idée aux premiers écrans, puis à l’application prête à publier.', l: ['Parcours et écrans', 'Prototype à tester', 'Développement', 'Préparation à la publication'] },
  { n: 'Identité visuelle', f: 'design', s: 'identite', star: 1, t: 'Un logo et des couleurs que l’on reconnaît.', d: 'Une identité cohérente, déclinée sur vos supports du quotidien.', l: ['Logo et variantes', 'Couleurs et typographies', 'Carte de visite', 'Guide d’utilisation'] },
  { n: 'Visuels pour les réseaux', f: 'design', s: 'visuels', t: 'Des publications qui arrêtent le défilement.', d: 'Des modèles aux couleurs de votre marque, faciles à réutiliser.', l: ['Modèles de publications', 'Formats story et carré', 'Fichiers modifiables'] },
  { n: 'Vidéo et animation', f: 'video', s: 'video', star: 1, t: 'Racontez votre offre en quelques secondes.', d: 'Montage, titres animés et habillage sonore pour vos annonces et vos réseaux.', l: ['Scénario court', 'Montage et titres animés', 'Export vertical et horizontal'] },
  { n: 'Gestion des réseaux sociaux', f: 'marketing', s: 'social', t: 'Une présence régulière, sans y passer vos soirées.', d: 'Un calendrier de publications préparé avec vous et un point régulier.', l: ['Calendrier de publications', 'Création des contenus', 'Point mensuel'] },
  { n: 'Visibilité sur les moteurs de recherche', f: 'marketing', s: 'recherche', star: 1, t: 'Être trouvé par les clients de votre quartier.', d: 'Réglages techniques, fiche d’établissement et textes utiles pour mieux apparaître dans les recherches locales.', l: ['Audit du site', 'Fiche d’établissement', 'Corrections prioritaires'] },
]
export async function seedServices(url: string) {
  const sql = postgres(url, { max: 1, onnotice: () => {} })
  try {
    const [x] = await sql`select setting('demo_visible') = 'oui' and not exists (select 1 from services) as go`
    if (!x.go) return
    for (const [i, s] of LIST.entries()) await sql`insert into services ${sql({ slug: slugify(s.n), name: s.n, family: s.f, shape: s.s, tagline: s.t, description: s.d, deliverables: s.l.join('\n'), is_featured: !!s.star, is_demo: true, sort: (i + 1) * 10 })}`
    console.log('✓ prestations de démonstration')
  } finally { await sql.end() }
}
if (process.argv[1]?.endsWith('seed-services.ts')) await seedServices(process.env.DATABASE_ADMIN_URL!)
