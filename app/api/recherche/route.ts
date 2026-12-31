import { listMeals, listProducts, listRestaurants, listServices } from '@/lib/catalog'

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get('q') ?? '').slice(0, 60)
  if (q.trim().length < 2) return Response.json([])
  const [p, m, r, all] = await Promise.all([listProducts({ q, limit: 4 }), listMeals({ q, limit: 4 }), listRestaurants({ q, limit: 2 }), listServices()])
  const n = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), words = n(q).split(/\s+/).filter(Boolean)
  return Response.json([
    ...p.items.map((x) => ({ kind: 'Produit', name: x.name, href: `/supermarket/${x.slug}`, image: x.image_id, price: x.price, by: x.partner_name })),
    ...m.items.map((x) => ({ kind: 'Plat', name: x.name, href: `/food/plats/${x.slug}`, image: x.image_id, price: x.price, by: x.restaurant_name })),
    ...r.map((x) => ({ kind: 'Restaurant', name: x.name, href: `/food/restaurants/${x.slug}`, image: x.cover_id, price: null, by: x.city_name ?? '' })),
    ...all.filter((x) => words.every((w) => n(`${x.name} ${x.tagline}`).includes(w))).slice(0, 3).map((x) => ({ kind: 'Service', name: x.name, href: `/services/${x.slug}`, image: null, price: x.price_from, by: 'Service' })),
  ])
}
