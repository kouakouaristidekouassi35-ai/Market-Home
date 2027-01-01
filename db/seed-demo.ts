import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import postgres from 'postgres'
import sharp from 'sharp'
import { slugify } from '../lib/format.ts'
import { MEALS, PRODUCTS, RESTAURANTS } from './demo-data.ts'

/** Catalogue de démonstration. Tout est marqué is_demo, affiché « Démo » et supprimable depuis l'administration. */
export async function seedDemo(url: string) {
  const sql = postgres(url, { max: 1, onnotice: () => {} })
  const dir = join(import.meta.dirname, 'photos')
  const credits = JSON.parse(readFileSync(join(dir, 'credits.json'), 'utf8')) as Record<string, { alt: string; author: string; license: string; url: string }>
  if ((await sql`select 1 from products where is_demo limit 1`).length) { console.log('Catalogue de démonstration déjà présent'); return sql.end() }
  // Supprimée depuis l'administration, la démonstration ne revient jamais à la mise en ligne suivante
  if ((await sql`select 1 from audit_log where action = 'demonstration.purge' limit 1`).length) { console.log('Démonstration supprimée par un administrateur : rien à charger'); return sql.end() }
  await sql.begin(async (tx) => {
    const photos = new Map<string, string | null>()
    const photo = async (key: string) => {
      if (photos.has(key)) return photos.get(key)!
      const file = join(dir, `${key}.webp`)
      let id: string | null = null
      if (existsSync(file)) {
        const bytes = readFileSync(file), meta = await sharp(bytes).metadata(), c = credits[key]
        ;[{ id }] = await tx`insert into media ${tx({ mime: 'image/webp', bytes, width: meta.width!, height: meta.height!, alt: c?.alt ?? null, credit: c?.author ?? null, license: c?.license ?? null, source_url: c?.url ?? null })} returning id` as unknown as [{ id: string }]
      }
      photos.set(key, id)
      return id
    }
    await tx`update settings set value = 'oui' where key in ('demo_visible', 'market_place')`
    const [abj] = await tx`select id from cities where slug = 'abidjan'`
    const zones: number[] = []
    const fees: Record<string, [number, number, number]> = { Cocody: [1000, 25, 45], Plateau: [1000, 25, 45], Marcory: [1200, 30, 55], Treichville: [1200, 30, 55], Yopougon: [1500, 40, 70], Koumassi: [1300, 35, 60], Adjamé: [1200, 30, 55] }
    for (const [name, [fee, a, b]] of Object.entries(fees)) {
      const [z] = await tx`insert into delivery_zones(city_id, commune_id, name, fee, free_from, eta_min, eta_max, is_active, is_demo)
        select ${abj.id}, id, ${name}, ${fee}, 25000, ${a}, ${b}, true, true from communes where city_id = ${abj.id} and name = ${name} returning id`
      zones.push(z.id)
    }
    const cover = async (partner: string) => { for (const z of zones) await tx`insert into partner_zones(partner_id, zone_id) values (${partner}, ${z}) on conflict do nothing` }
    const [house] = await tx`select id from partners where is_house`
    await cover(house.id)
    const [shop] = await tx`insert into partners ${tx({ slug: 'epicerie-demo-marcory', name: 'Épicerie Démo Marcory', type: 'epicerie', status: 'approved', is_demo: true, city_id: abj.id, address: 'Adresse de démonstration, Marcory',
      description: 'Commerce fictif, créé pour montrer un vendeur partenaire.', commission_rate: 1, prep_min: 25, approved_at: new Date() })} returning id`
    await cover(shop.id)

    const cat = async (u: string, slug: string) => {
      const [c] = await tx`select id from categories where universe = ${u} and slug = ${slug}`
      if (!c) throw new Error(`catégorie ${slug}`)
      return c.id as number
    }
    for (const x of PRODUCTS) {
      const partner_id = x.s ? shop.id : house.id
      const [p] = await tx`insert into products ${tx({ partner_id, category_id: await cat('supermarket', x.c), slug: slugify(x.n), name: x.n, description: x.d, origin: x.o ?? null, is_local: !!x.local, is_featured: !!x.star, is_demo: true })} returning id`
      for (const [i, [label, unit, unit_qty, price, stock]] of x.v.entries()) {
        const [v] = await tx`insert into product_variants ${tx({ product_id: p.id, label, unit, unit_qty, price, sort: i })} returning id`
        await tx`update inventory set on_hand = ${stock} where variant_id = ${v.id}`
      }
      const m = await photo(x.p)
      if (m) await tx`insert into product_images(product_id, media_id) values (${p.id}, ${m})`
      if (x.promo) await tx`insert into promotions ${tx({ partner_id, name: `${x.n} -${x.promo} %`, product_id: p.id, percent: x.promo, is_demo: true })}`
    }
    const rest = new Map<string, { id: string; partner: string }>()
    for (const r of RESTAURANTS) {
      const house_ = 'house' in r
      const pid = house_ ? house.id : (await tx`insert into partners ${tx({ slug: slugify(r.n), name: r.n, type: r.k === 'sn' ? 'fast_food' : 'restaurant', status: 'approved', is_demo: true, city_id: abj.id,
        address: `Adresse de démonstration, ${r.zone}`, description: r.d, commission_rate: 1, prep_min: r.prep[0], approved_at: new Date() })} returning id`)[0].id
      if (!house_) await cover(pid)
      const [x] = await tx`insert into restaurants ${tx({ partner_id: pid, slug: slugify(r.n), name: r.n, tagline: r.t, description: r.d, cover_id: (await photo(r.cover)) ?? (await photo(r.alt)), prep_min: r.prep[0], prep_max: r.prep[1], is_featured: house_ })} returning id`
      for (let d = 0; d < 7; d++) await tx`insert into restaurant_hours(restaurant_id, weekday, opens, closes) values (${x.id}, ${d}, ${r.h[0]}, ${r.h[1]})`
      rest.set(r.k, { id: x.id, partner: pid })
    }
    for (const x of MEALS) {
      const r = rest.get(x.r)!
      const [m] = await tx`insert into meals ${tx({ partner_id: r.partner, restaurant_id: r.id, category_id: await cat('food', x.c), slug: slugify(x.n), name: x.n, description: x.d, price: x.pr, prep_min: x.t, image_id: await photo(x.p), is_available: !x.off, is_featured: !!x.star, is_demo: true })} returning id`
      for (const [i, [name, kind, min_select, max_select, values]] of (x.o ?? []).entries()) {
        const [o] = await tx`insert into meal_options ${tx({ meal_id: m.id, name, kind, min_select, max_select, sort: i })} returning id`
        for (const [j, [n, price_delta]] of values.entries()) await tx`insert into meal_option_values ${tx({ option_id: o.id, name: n, price_delta, sort: j })}`
      }
      if (x.promo) await tx`insert into promotions ${tx({ partner_id: r.partner, name: `${x.n} -${x.promo} %`, meal_id: m.id, percent: x.promo, is_demo: true })}`
    }
    // Une catégorie sans image prend celle d'un de ses articles
    await tx`update categories c set image_id = coalesce(
        (select i.media_id from products p join product_images i on i.product_id = p.id where p.category_id = c.id and p.is_demo order by p.is_featured desc, p.created_at limit 1),
        (select m.image_id from meals m where m.category_id = c.id and m.is_demo and m.image_id is not null order by m.is_featured desc limit 1)) where image_id is null`
    console.log(`✓ démonstration : ${PRODUCTS.length} produits, ${MEALS.length} plats, ${[...photos.values()].filter(Boolean).length} photos`)
  })
  await sql.end()
}
if (process.argv[1]?.endsWith('seed-demo.ts')) await seedDemo(process.env.DATABASE_ADMIN_URL!)
