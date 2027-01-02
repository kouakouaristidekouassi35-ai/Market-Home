import 'server-only'
import { cookies } from 'next/headers'
import { cookieOpts, getUser, sha, token } from './auth'
import { getPlace } from './catalog'
import { sql, system, type Tx } from './db'

export type CartItem = {
  id: string; kind: 'product' | 'meal'; refId: string; slug: string; name: string; detail: string; note: string | null; imageId: string | null
  basePrice: number; price: number; qty: number; max: number; problem: string | null
}
export type Quote = { zoneId: number; zoneName: string; fee: number; freeFrom: number | null; etaMin: number; etaMax: number }
export type CartGroup = {
  key: string; partnerId: string; universe: 'supermarket' | 'food'; vendor: string; isDemo: boolean; items: CartItem[]
  subtotal: number; discount: number; prepMin: number; prepMax: number; canDeliver: boolean; canPickup: boolean; pickupAddress: string | null
  quote: Quote | null; problem: string | null
}
export type Cart = { count: number; subtotal: number; discount: number; groups: CartGroup[]; place: string | null }
export type Dest = { cityId: number; communeId: number | null } | null
export const EMPTY: Cart = { count: 0, subtotal: 0, discount: 0, groups: [], place: null }

const COOKIE = 'mh_panier'

/** À qui est le panier. À lire avant d'ouvrir une transaction : la session demande sa propre connexion. */
export const cartOwner = async () => (await getUser())?.id ?? null
/** Identifiant du panier courant. Le panier visiteur est fusionné dans celui du compte à la connexion. */
export async function cartId(tx: Tx, userId: string | null, create: boolean): Promise<string | null> {
  const jar = await cookies()
  if (userId) {
    const [c] = await tx`select id from carts where user_id = ${userId}`
    if (c || !create) return c?.id ?? null
    const [n] = await tx`insert into carts(user_id) values (${userId}) on conflict (user_id) do update set updated_at = now() returning id`
    return n.id
  }
  const t = jar.get(COOKIE)?.value
  if (t) {
    const [c] = await tx`select id from carts where token_hash = ${sha(t)}`
    if (c) return c.id
  }
  if (!create) return null
  const fresh = token()
  const [n] = await tx`insert into carts(token_hash) values (${sha(fresh)}) returning id`
  jar.set(COOKIE, fresh, { ...cookieOpts, maxAge: 60 * 86400 })
  return n.id
}
export async function mergeGuestCart(tx: Tx, userId: string) {
  const jar = await cookies()
  const t = jar.get(COOKIE)?.value
  if (!t) return
  const [guest] = await tx`select id from carts where token_hash = ${sha(t)}`
  if (guest) {
    const [mine] = await tx`insert into carts(user_id) values (${userId}) on conflict (user_id) do update set updated_at = now() returning id`
    await tx`insert into cart_items(cart_id, variant_id, qty) select ${mine.id}, variant_id, qty from cart_items where cart_id = ${guest.id} and variant_id is not null
      on conflict (cart_id, variant_id) where variant_id is not null do update set qty = least(99, greatest(cart_items.qty, excluded.qty))`
    await tx`update cart_items set cart_id = ${mine.id} where cart_id = ${guest.id} and meal_id is not null`
    await tx`delete from carts where id = ${guest.id}`
  }
  jar.delete(COOKIE)
}

/** Relit tout depuis la base : prix, stocks, ouverture, options. Le navigateur n'envoie jamais de prix. */
export async function readCart(tx: Tx, id: string | null, dest: Dest): Promise<Cart> {
  if (!id) return EMPTY
  const [products, meals] = await Promise.all([
    tx`select ci.id, ci.qty, ci.variant_id, p.slug, p.name, v.label, v.base_price, v.price, v.stock, p.image_id, p.partner_id,
        pa.name as vendor, pa.is_demo, pa.prep_min, pa.supports_delivery, pa.supports_pickup, pa.address, c.name as city, p.id is not null and v.id is not null as ok
      from cart_items ci join product_variants pv on pv.id = ci.variant_id left join v_variants v on v.id = ci.variant_id
      left join v_products p on p.id = pv.product_id left join partners pa on pa.id = p.partner_id left join cities c on c.id = pa.city_id
      where ci.cart_id = ${id} order by ci.created_at`,
    tx`select ci.id, ci.qty, ci.note, ci.options, ci.meal_id, m.slug, m.name, m.base_price, m.price, m.is_available, m.is_open, m.image_id, m.partner_id, m.prep_min,
        m.restaurant_name as vendor, m.is_demo, r.prep_max, r.supports_delivery, r.supports_pickup, r.address, r.city_name as city, m.id is not null as ok,
        coalesce((select sum(v.price_delta) from meal_option_values v join meal_options o on o.id = v.option_id where v.id = any(ci.options) and o.meal_id = ci.meal_id), 0)::int as extra,
        (select string_agg(v.name, ', ' order by o.sort, v.sort) from meal_option_values v join meal_options o on o.id = v.option_id where v.id = any(ci.options) and o.meal_id = ci.meal_id) as detail,
        coalesce((select bool_or(not v.is_available) from meal_option_values v where v.id = any(ci.options)), false)
          or (select count(*) from meal_option_values v where v.id = any(ci.options)) <> cardinality(ci.options)
          or exists (select 1 from meal_options o where o.meal_id = ci.meal_id and (select count(*) from meal_option_values v where v.option_id = o.id and v.id = any(ci.options)) not between o.min_select and o.max_select) as stale
      from cart_items ci left join v_meals m on m.id = ci.meal_id left join v_restaurants r on r.id = m.restaurant_id
      where ci.cart_id = ${id} and ci.meal_id is not null order by ci.created_at`,
  ])
  const gone = [...products, ...meals].filter((r) => !r.ok).map((r) => r.id)
  if (gone.length) await tx`delete from cart_items where id in ${sql(gone)}`

  const groups = new Map<string, CartGroup>()
  const add = (r: Record<string, never> & { [k: string]: unknown }, universe: 'supermarket' | 'food', item: CartItem) => {
    const key = `${r.partner_id}:${universe}`
    let g = groups.get(key)
    if (!g) {
      g = { key, partnerId: r.partner_id as string, universe, vendor: r.vendor as string, isDemo: r.is_demo as boolean, items: [], subtotal: 0, discount: 0,
        prepMin: 0, prepMax: 0, canDeliver: r.supports_delivery as boolean, canPickup: (r.supports_pickup as boolean) && !!r.address,
        pickupAddress: r.address ? [r.address, r.city].filter(Boolean).join(', ') : null, quote: null, problem: null }
      groups.set(key, g)
    }
    g.items.push(item)
    g.subtotal += item.price * item.qty
    g.discount += (item.basePrice - item.price) * item.qty
    g.prepMin = Math.max(g.prepMin, r.prep_min as number)
    g.prepMax = Math.max(g.prepMax, (r.prep_max as number) ?? 0, r.prep_min as number)
    if (item.problem) g.problem ??= item.problem
  }
  for (const r of products) if (r.ok) add(r as never, 'supermarket', {
    id: r.id, kind: 'product', refId: r.variant_id, slug: r.slug, name: r.name, detail: r.label, note: null, imageId: r.image_id,
    basePrice: r.base_price, price: r.price, qty: r.qty, max: Math.min(99, r.stock),
    problem: r.stock === 0 ? 'Rupture de stock' : r.qty > r.stock ? `Plus que ${r.stock} en stock` : null,
  })
  for (const r of meals) if (r.ok) add(r as never, 'food', {
    id: r.id, kind: 'meal', refId: r.meal_id, slug: r.slug, name: r.name, detail: r.detail ?? '', note: r.note, imageId: r.image_id,
    basePrice: r.base_price + r.extra, price: r.price + r.extra, qty: r.qty, max: 99,
    problem: !r.is_available ? 'Plat indisponible' : r.stale ? 'Options modifiées, ajoutez ce plat à nouveau' : !r.is_open ? 'Restaurant fermé en ce moment' : null,
  })
  if (dest) for (const g of groups.values()) if (g.canDeliver) {
    const [z] = await tx`select * from match_zone(${g.partnerId}, ${dest.cityId}, ${dest.communeId})`
    if (z) g.quote = { zoneId: z.zone_id, zoneName: z.zone_name, freeFrom: z.free_from, etaMin: g.prepMin + z.eta_min, etaMax: g.prepMax + z.eta_max,
      fee: z.free_from && g.subtotal >= z.free_from ? 0 : z.fee }
  }
  const list = [...groups.values()]
  return { groups: list, place: null, count: list.reduce((n, g) => n + g.items.reduce((a, i) => a + i.qty, 0), 0),
    subtotal: list.reduce((n, g) => n + g.subtotal, 0), discount: list.reduce((n, g) => n + g.discount, 0) }
}
export async function currentCart(): Promise<Cart> {
  const place = await getPlace(), owner = await cartOwner()
  const cart = await system(async (tx) => readCart(tx, await cartId(tx, owner, false), place && { cityId: place.city.id, communeId: place.commune?.id ?? null }))
  return { ...cart, place: place ? [place.commune?.name, place.city.name].filter(Boolean).join(', ') : null }
}
