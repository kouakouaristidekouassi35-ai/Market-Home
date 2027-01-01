import { randomBytes, scryptSync } from 'node:crypto'
import postgres from 'postgres'
import { slugify } from '../lib/format.ts'
import { LEGAL } from './legal.ts'

/** Données réelles nécessaires au fonctionnement. Rejouable : n'écrase jamais ce que l'administrateur a modifié. */
export async function seedReference(url: string) {
  const sql = postgres(url, { max: 1, onnotice: () => {} })
  const roles: [string, string, string[]][] = [
    ['admin', 'Administrateur', ['*']],
    ['catalogue', 'Responsable catalogue', ['catalog', 'content']],
    ['operations', 'Responsable opérations', ['orders', 'delivery']],
    ['finance', 'Responsable finance', ['finance', 'orders']],
    ['support', 'Support client', ['orders', 'users']],
    ['client', 'Client', []], ['partenaire', 'Partenaire', []], ['livreur', 'Livreur', []],
  ]
  for (const [key, label, permissions] of roles) await sql`insert into roles values (${key}, ${label}, ${permissions}) on conflict do nothing`

  const units = [['piece', 'Pièce', 'pièce'], ['kg', 'Kilogramme', 'kg'], ['g', 'Gramme', 'g'], ['l', 'Litre', 'L'], ['cl', 'Centilitre', 'cl'], ['paquet', 'Paquet', 'paquet'],
    ['bouteille', 'Bouteille', 'bouteille'], ['sac', 'Sac', 'sac'], ['lot', 'Lot', 'lot'], ['plateau', 'Plateau', 'plateau'], ['pot', 'Pot', 'pot'], ['regime', 'Régime', 'régime']]
  for (const [key, label, short] of units) await sql`insert into units ${sql({ key, label, short })} on conflict do nothing`

  const cities: [string, string, number, number, string[]][] = [
    ['Abidjan', 'District d’Abidjan', 5.36, -4.008, ['Abobo', 'Adjamé', 'Anyama', 'Attécoubé', 'Bingerville', 'Cocody', 'Koumassi', 'Marcory', 'Plateau', 'Port-Bouët', 'Songon', 'Treichville', 'Yopougon']],
    ['Bouaké', 'Vallée du Bandama', 7.69, -5.03, []], ['Yamoussoukro', 'District de Yamoussoukro', 6.82, -5.276, []], ['Daloa', 'Sassandra-Marahoué', 6.877, -6.45, []],
    ['San Pedro', 'Bas-Sassandra', 4.748, -6.636, []], ['Korhogo', 'Savanes', 9.458, -5.629, []], ['Man', 'Montagnes', 7.412, -7.554, []],
    ['Gagnoa', 'Gôh-Djiboua', 6.131, -5.95, []], ['Abengourou', 'Comoé', 6.73, -3.496, []], ['Bondoukou', 'Zanzan', 8.04, -2.8, []], ['Grand-Bassam', 'Sud-Comoé', 5.212, -3.739, []],
  ]
  for (const [i, [name, region, lat, lng, communes]] of cities.entries()) {
    const [c] = await sql`insert into cities ${sql({ name, slug: slugify(name), region, lat, lng, sort: i + 1 })} on conflict (slug) do update set slug = excluded.slug returning id`
    for (const n of communes) await sql`insert into communes(city_id, name) values (${c.id}, ${n}) on conflict do nothing`
  }

  const cats: Record<'supermarket' | 'food', [string, string, boolean?][]> = {
    supermarket: [['Fruits', 'Mûrs à point, choisis un par un.', true], ['Légumes', 'De quoi remplir la marmite.', true], ['Viandes', 'Bœuf, mouton, à la coupe.'], ['Poissons', 'De la lagune et de la mer.', true],
      ['Volailles', 'Poulets et œufs.'], ['Riz', 'Parfumé, long grain ou local.', true], ['Céréales', 'Maïs, mil et compagnie.'], ['Pâtes', 'Spaghetti, macaroni.'], ['Huiles', 'Palme rouge, arachide.', true], ['Épices', 'Ce qui fait toute la différence.', true],
      ['Condiments', 'Pour lier et relever les sauces.'], ['Produits laitiers', 'Laits, yaourts, fromages.'], ['Boissons', 'Eaux et boissons fraîches.'], ['Jus', 'Tout le fruit, rien que le fruit.'], ['Surgelés', 'Prêts quand vous l’êtes.'],
      ['Boulangerie', 'Le pain du jour.'], ['Pâtisserie', 'Les douceurs du goûter.'], ['Hygiène', 'Les essentiels du quotidien.'], ['Beauté', 'Prendre soin de soi.'], ['Entretien', 'Pour une maison nette.'], ['Produits locaux', 'Cultivés et transformés en Côte d’Ivoire.', true]],
    food: [['Garba', 'Attiéké, thon frit, piment. Un monument.', true], ['Attiéké', 'La semoule de manioc dans tous ses états.', true], ['Poisson braisé', 'Marqué par la braise.', true], ['Poulet braisé', 'Peau croustillante, chair fondante.', true], ['Alloco', 'La banane plantain, dorée.', true],
      ['Kedjenou', 'Mijoté à l’étouffée, sans une goutte d’eau.', true], ['Riz et sauces', 'Graine, arachide, claire, feuille.', true], ['Grillades', 'Brochettes et choukouya.'], ['Cuisine ivoirienne', 'Les classiques de la maison.'], ['Burgers', 'Entre deux pains.'], ['Sandwichs', 'À manger sur le pouce.'],
      ['Pizzas', 'Sorties du four.'], ['Jus naturels', 'Bissap, gnamakoudji et fruits pressés.'], ['Boissons', 'Pour accompagner.'], ['Desserts', 'La touche finale.']],
  }
  for (const universe of ['supermarket', 'food'] as const) for (const [i, [name, description, pop]] of cats[universe].entries())
    await sql`insert into categories ${sql({ universe, name, slug: slugify(name), description, is_popular: !!pop, sort: (i + 1) * 10 })} on conflict do nothing`

  const settings: [string, string, string, string][] = [
    ['demo_visible', 'Catalogue de démonstration visible', 'non', 'oui ou non. Affiche les produits, plats et vendeurs marqués « Démo ».'],
    ['market_place', 'Market Place ouvert', 'non', 'oui ou non. Sur non, le site présente seulement les restaurants et Service ; les boutiques et leurs articles restent enregistrés.'],
    ['saison', 'Décor de saison', 'auto', 'auto : le décor suit le calendrier. aucun : pas de décor. Ou le nom d’une fête pour la forcer : nouvel-an, saint-valentin, femmes, ramadan, aid, paques, travail, tabaski, meres, independance, rentree, noel.'],
    ['support_phone', 'Téléphone du service client', '', 'Affiché en pied de page s’il est renseigné.'],
    ['support_email', 'Email du service client', '', 'Affiché en pied de page s’il est renseigné.'],
    ['support_whatsapp', 'WhatsApp du service client', '', 'Numéro au format 225XXXXXXXXXX.'],
    ['facebook_url', 'Page Facebook', '', 'Adresse complète, commençant par https://'],
    ['company_name', 'Raison sociale', '', 'Reprise dans les mentions légales.'],
    ['company_rccm', 'Numéro RCCM', '', 'Registre du commerce.'],
    ['company_address', 'Siège social', '', 'Adresse complète.'],
  ]
  for (const [key, label, value, help] of settings) await sql`insert into settings ${sql({ key, label, value, help })} on conflict do nothing`
  for (const c of LEGAL) await sql`insert into contents ${sql(c)} on conflict do nothing`

  const [abj] = await sql`select id from cities where slug = 'abidjan'`
  await sql`insert into partners ${sql({ slug: 'market-home', name: 'Market Home', type: 'supermarche', status: 'approved', is_house: true, city_id: abj.id, commission_rate: 0, prep_min: 45, supports_pickup: false,
    description: 'Le rayon tenu par Market Home.', approved_at: new Date() })} on conflict do nothing`

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  // Premier administrateur seulement : s'il change d'email, la mise en ligne suivante ne recrée pas l'ancien accès
  if (ADMIN_EMAIL && ADMIN_PASSWORD && !(await sql`select 1 from user_roles where role = 'admin' union all select 1 from users where email = ${ADMIN_EMAIL}`).length) {
    if (ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD : 12 caractères minimum')
    const [u] = await sql`insert into users(email, password_hash) values (${ADMIN_EMAIL}, ${hash(ADMIN_PASSWORD)}) returning id`
    await sql`insert into profiles(user_id, full_name) values (${u.id}, 'Administration')`
    await sql`insert into user_roles values (${u.id}, 'admin'), (${u.id}, 'client')`
    await sql`insert into partner_members select id, ${u.id} from partners where is_house on conflict do nothing`
    console.log('✓ administrateur', ADMIN_EMAIL)
  }
  await sql.end()
  console.log('✓ données de référence')
}
export function hash(pw: string) {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString('base64')}$${scryptSync(pw.normalize(), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('base64')}`
}
if (process.argv[1]?.endsWith('seed-reference.ts')) await seedReference(process.env.DATABASE_ADMIN_URL!)
