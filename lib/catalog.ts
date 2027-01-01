import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { sql } from './db'
import type { FAMILIES, Shape } from './format'
import { choisirSaison } from './saison'

export type Product = {
  id: string; slug: string; name: string; description: string | null; origin: string | null
  is_local: boolean; is_demo: boolean; category_slug: string; category_name: string; category_id: number
  partner_id: string; partner_name: string; is_house: boolean
  variant_id: string; variant_label: string; base_price: number; price: number; percent: number | null
  stock: number; total_stock: number; variants: number; image_id: string | null
}
export type Meal = {
  id: string; slug: string; name: string; description: string | null; image_id: string | null; prep_min: number
  is_available: boolean; is_demo: boolean; category_slug: string; category_name: string; category_id: number; partner_id: string
  restaurant_id: string; restaurant_name: string; restaurant_slug: string; is_open: boolean
  base_price: number; price: number; percent: number | null; has_options: boolean
}
export type Restaurant = {
  id: string; slug: string; name: string; tagline: string | null; description: string | null; address: string | null
  cover_id: string | null; logo_id: string | null; prep_min: number; prep_max: number; partner_id: string; is_demo: boolean
  city_name: string | null; is_open: boolean; rating: number | null; review_count: number; fee_from: number | null
  supports_delivery: boolean; supports_pickup: boolean
}
export type Category = { id: number; universe: 'supermarket' | 'food'; name: string; slug: string; description: string | null; image_id: string | null; count: number }
export type City = { id: number; name: string; slug: string; communes: { id: number; name: string }[]; served: boolean }

export const getSettings = cache(async () =>
  Object.fromEntries((await sql`select key, value from settings`).map((r) => [r.key, r.value])) as Record<string, string>)

/** La fête du moment, selon la date et le réglage de l'administration. */
export const getSaison = cache(async () => choisirSaison((await getSettings()).saison))

/** Faux : le site présente les restaurants et Service seulement. */
export const getMarche = cache(async () => (await getSettings()).market_place !== 'non')

export const getCities = cache(async () => (await sql`
  select c.id, c.name, c.slug,
    coalesce((select json_agg(json_build_object('id', co.id, 'name', co.name) order by co.sort, co.name) from communes co where co.city_id = c.id and co.is_active), '[]') as communes,
    exists (select 1 from partners p where sells(p) and serves_city(p.id, c.id) and (not p.is_demo or setting('demo_visible') = 'oui')
      and ((setting('market_place') is distinct from 'non' and exists (select 1 from products x where x.partner_id = p.id and x.is_active)) or exists (select 1 from meals x where x.partner_id = p.id and x.is_active))) as served
  from cities c where c.is_active order by c.sort, c.name`) as unknown as City[])

/** Ville et commune choisies par le visiteur (cookie « ville » ou « ville.commune »). */
export const getPlace = cache(async () => {
  const [c, co] = ((await cookies()).get('mh_lieu')?.value ?? '').split('.').map(Number)
  const city = c ? (await getCities()).find((x) => x.id === c) : undefined
  return city ? { city, commune: city.communes.find((x) => x.id === co) ?? null } : null
})

export const getCategories = cache(async (universe?: 'supermarket' | 'food') => (await sql`
  select c.id, c.universe, c.name, c.slug, c.description,
    coalesce(c.image_id, case when c.universe = 'food'
      then (select image_id from v_meals m where m.category_id = c.id and image_id is not null order by is_featured desc, id limit 1)
      else (select image_id from v_products p where p.category_id = c.id and image_id is not null order by is_featured desc, id limit 1) end) as image_id,
    case when c.universe = 'food' then (select count(*) from v_meals m where m.category_id = c.id)
      else (select count(*) from v_products p where p.category_id = c.id) end::int as count
  from categories c where c.is_active ${universe ? sql`and universe = ${universe}` : sql``}
  order by c.sort, c.name`) as unknown as Category[])

export type Filters = { q?: string; cat?: string; min?: number; max?: number; promo?: boolean; local?: boolean; stock?: boolean; tri?: string; page?: number; partner?: string; ids?: string[]; featured?: boolean; limit?: number; exclude?: string }

const words = (q: string) => q.trim().split(/\s+/).slice(0, 6)
export async function listProducts(f: Filters = {}) {
  const place = await getPlace()
  const limit = f.limit ?? 24
  const rows = await sql`
    select *, count(*) over()::int as _total from v_products p where true
    ${place ? sql`and serves_city(p.partner_id, ${place.city.id})` : sql``}
    ${f.cat === 'produits-locaux' || f.local ? sql`and (p.is_local or p.category_slug = 'produits-locaux')` : f.cat ? sql`and p.category_slug = ${f.cat}` : sql``}
    ${f.q ? words(f.q).map((w) => sql`and norm(p.name || ' ' || p.category_name || ' ' || coalesce(p.description, '')) like '%' || norm(${w}) || '%'`) : sql``}
    ${f.min ? sql`and p.price >= ${f.min}` : sql``} ${f.max ? sql`and p.price <= ${f.max}` : sql``}
    ${f.promo ? sql`and p.percent is not null` : sql``} ${f.stock ? sql`and p.total_stock > 0` : sql``}
    ${f.partner ? sql`and p.partner_id = ${f.partner}` : sql``} ${f.ids ? sql`and p.id in ${sql(f.ids.length ? f.ids : ['00000000-0000-0000-0000-000000000000'])}` : sql``}
    ${f.featured ? sql`and p.is_featured` : sql``} ${f.exclude ? sql`and p.id <> ${f.exclude}` : sql``}
    order by ${f.tri === 'prix' ? sql`p.price asc` : f.tri === 'prix-desc' ? sql`p.price desc` : f.tri === 'nouveau' ? sql`p.created_at desc` : f.tri === 'nom' ? sql`norm(p.name)` : sql`(p.total_stock > 0) desc, p.is_featured desc, norm(p.name)`}, p.id
    limit ${limit} offset ${((f.page ?? 1) - 1) * limit}`
  return { items: rows as unknown as Product[], total: (rows[0]?._total as number) ?? 0, pages: Math.ceil(((rows[0]?._total as number) ?? 0) / limit) }
}
export async function listMeals(f: Filters & { restaurant?: string; ouvert?: boolean } = {}) {
  const place = await getPlace()
  const limit = f.limit ?? 24
  const rows = await sql`
    select *, count(*) over()::int as _total from v_meals m where true
    ${place && !f.restaurant ? sql`and serves_city(m.partner_id, ${place.city.id})` : sql``}
    ${f.cat ? sql`and m.category_slug = ${f.cat}` : sql``} ${f.restaurant ? sql`and m.restaurant_id = ${f.restaurant}` : sql``}
    ${f.q ? words(f.q).map((w) => sql`and norm(m.name || ' ' || m.category_name || ' ' || m.restaurant_name || ' ' || coalesce(m.description, '')) like '%' || norm(${w}) || '%'`) : sql``}
    ${f.min ? sql`and m.price >= ${f.min}` : sql``} ${f.max ? sql`and m.price <= ${f.max}` : sql``}
    ${f.promo ? sql`and m.percent is not null` : sql``} ${f.ouvert ? sql`and m.is_open` : sql``}
    ${f.ids ? sql`and m.id in ${sql(f.ids.length ? f.ids : ['00000000-0000-0000-0000-000000000000'])}` : sql``}
    ${f.featured ? sql`and m.is_featured` : sql``} ${f.exclude ? sql`and m.id <> ${f.exclude}` : sql``}
    order by ${f.tri === 'prix' ? sql`m.price asc` : f.tri === 'prix-desc' ? sql`m.price desc` : f.tri === 'rapide' ? sql`m.prep_min asc` : sql`(m.is_available and m.is_open) desc, m.is_featured desc, norm(m.name)`}, m.id
    limit ${limit} offset ${((f.page ?? 1) - 1) * limit}`
  return { items: rows as unknown as Meal[], total: (rows[0]?._total as number) ?? 0, pages: Math.ceil(((rows[0]?._total as number) ?? 0) / limit) }
}
export async function listRestaurants(f: { limit?: number; q?: string; ouvert?: boolean; ids?: string[] } = {}) {
  const place = await getPlace()
  return (await sql`select * from v_restaurants r where exists (select 1 from meals m where m.restaurant_id = r.id and m.is_active)
    ${place && !f.ids ? sql`and serves_city(r.partner_id, ${place.city.id})` : sql``}
    ${f.q ? sql`and norm(r.name || ' ' || coalesce(r.tagline, '')) like '%' || norm(${f.q}) || '%'` : sql``}
    ${f.ouvert ? sql`and r.is_open` : sql``}
    ${f.ids ? sql`and r.id in ${sql(f.ids.length ? f.ids : ['00000000-0000-0000-0000-000000000000'])}` : sql``}
    order by r.is_open desc, r.is_featured desc, r.rating desc nulls last, r.name limit ${f.limit ?? 60}`) as unknown as Restaurant[]
}

export const getProduct = cache(async (slug: string) => {
  const [p] = (await sql`select * from v_products where slug = ${slug}`) as unknown as Product[]
  if (!p) return null
  const [variants, images, reviews] = await Promise.all([
    sql`select id, label, unit, unit_qty::float, base_price, price, percent, stock, low_threshold from v_variants where product_id = ${p.id} order by sort, price`,
    sql`select m.id, m.alt, m.credit, m.license from product_images pi join media m on m.id = pi.media_id where pi.product_id = ${p.id} order by pi.sort, pi.id`,
    listReviews('product_id', p.id),
  ])
  return { ...p, reviews,
    variantList: variants as unknown as { id: string; label: string; unit: string; unit_qty: number; base_price: number; price: number; percent: number | null; stock: number; low_threshold: number }[],
    images: images as unknown as { id: string; alt: string | null; credit: string | null; license: string | null }[] }
})
export type Option = { id: string; name: string; kind: 'option' | 'side'; min_select: number; max_select: number; values: { id: string; name: string; price_delta: number; is_available: boolean }[] }
export const getMeal = cache(async (slug: string) => {
  const [m] = (await sql`select * from v_meals where slug = ${slug}`) as unknown as Meal[]
  if (!m) return null
  const [options, reviews, img] = await Promise.all([
    sql`select o.id, o.name, o.kind, o.min_select, o.max_select,
      coalesce((select json_agg(json_build_object('id', v.id, 'name', v.name, 'price_delta', v.price_delta, 'is_available', v.is_available) order by v.sort, v.name)
        from meal_option_values v where v.option_id = o.id), '[]') as values
      from meal_options o where o.meal_id = ${m.id} order by o.sort, o.name`,
    listReviews('meal_id', m.id),
    m.image_id ? sql`select credit, license from media where id = ${m.image_id}` : [],
  ])
  return { ...m, options: options as unknown as Option[], reviews, credit: (img[0]?.credit as string | null) ?? null }
})
export const getRestaurant = cache(async (slug: string) => {
  const [r] = (await sql`select * from v_restaurants where slug = ${slug}`) as unknown as Restaurant[]
  if (!r) return null
  const [hours, zones, reviews] = await Promise.all([
    sql`select weekday, to_char(opens, 'HH24:MI') as opens, to_char(closes, 'HH24:MI') as closes from restaurant_hours where restaurant_id = ${r.id} order by weekday, opens`,
    sql`select z.name, coalesce(pz.fee, z.fee) as fee, z.free_from, z.eta_min, z.eta_max from partner_zones pz join delivery_zones z on z.id = pz.zone_id
      where pz.partner_id = ${r.partner_id} and pz.is_active and z.is_active order by fee, z.name`,
    listReviews('restaurant_id', r.id),
  ])
  return { ...r, reviews,
    hours: hours as unknown as { weekday: number; opens: string; closes: string }[],
    zones: zones as unknown as { name: string; fee: number; free_from: number | null; eta_min: number; eta_max: number }[] }
})
export type Review = { rating: number; body: string | null; created_at: Date; author: string }
async function listReviews(col: 'product_id' | 'meal_id' | 'restaurant_id', id: string) {
  // Le prénom seul est public ; la jointure passe par une fonction dédiée côté base
  return (await sql`select rating, body, created_at, review_author(user_id) as author from reviews where ${sql(col)} = ${id} and status = 'published' order by created_at desc limit 20`) as unknown as Review[]
}
export const getPartners = cache(async () => (await sql`select id, slug, name, type, logo_id, is_house, is_demo, description from partners
  where sells(partners) and (not is_demo or setting('demo_visible') = 'oui') order by is_house desc, name limit 24`) as unknown as
  { id: string; slug: string; name: string; type: string; logo_id: string | null; is_house: boolean; is_demo: boolean; description: string | null }[])
export const getBanners = cache(async (placement: string) => (await sql`select * from banners where placement = ${placement} and is_active
  and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) order by sort limit 4`) as unknown as
  { id: number; title: string; subtitle: string | null; cta_label: string | null; cta_href: string | null; image_id: string | null }[])
export type Shop = { id: string; slug: string; name: string; type: string; logo_id: string | null; description: string | null; is_demo: boolean; is_house: boolean; city_name: string | null; products: number; photos: string[] }
/** Boutiques : vendeurs ayant au moins un produit en vente, avec un aperçu de leur rayon. */
export async function listShops(slug?: string) {
  const place = await getPlace()
  return (await sql`select p.id, p.slug, p.name, p.type, p.logo_id, p.description, p.is_demo, p.is_house, c.name as city_name,
      (select count(*)::int from v_products x where x.partner_id = p.id) as products,
      coalesce((select array_agg(image_id) from (select image_id from v_products x where x.partner_id = p.id and image_id is not null order by x.is_featured desc, x.id limit 4) z), '{}') as photos
    from partners p left join cities c on c.id = p.city_id
    where sells(p) and exists (select 1 from v_products x where x.partner_id = p.id)
      ${slug ? sql`and p.slug = ${slug}` : place ? sql`and serves_city(p.id, ${place.city.id})` : sql``} order by p.is_house desc, p.name limit 60`) as unknown as Shop[]
}
export type Service = { id: string; slug: string; name: string; family: keyof typeof FAMILIES; shape: Shape; tagline: string; description: string | null; deliverables: string | null; price_from: number | null; delay: string | null; is_demo: boolean; is_featured: boolean }
export const listServices = cache(async () => (await sql`select id, slug, name, family, shape, tagline, description, deliverables, price_from, delay, is_demo, is_featured from services
  where is_active and (not is_demo or setting('demo_visible') = 'oui') order by sort, name`) as unknown as Service[])
