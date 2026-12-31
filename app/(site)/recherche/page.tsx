import type { Metadata } from 'next'
import Link from 'next/link'
import { MealCard, ProductCard, RestaurantCard } from '@/components/cards'
import { Vide } from '@/components/ui/bits'
import { listMeals, listProducts, listRestaurants } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { readFilters, type SP } from '@/lib/params'

export const metadata: Metadata = { title: 'Recherche', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: SP }) {
  const q = (await readFilters(searchParams)).q?.trim() ?? ''
  const [p, m, r, favs] = q ? await Promise.all([listProducts({ q, limit: 40 }), listMeals({ q, limit: 40 }), listRestaurants({ q }), favorites()]) : [{ items: [], total: 0 }, { items: [], total: 0 }, [], new Set<string>()]
  const n = p.total + m.total + r.length
  return (
    <div className="page pt-28 sm:pt-34">
      <h1 className="text-[clamp(2rem,5.5vw,3.8rem)] text-vert">{q ? `« ${q} »` : 'Que cherchez-vous ?'}</h1>
      <form action="/recherche" className="mt-6 flex max-w-xl gap-2"><input className="champ !rounded-full !px-5" name="q" type="search" defaultValue={q} aria-label="Rechercher" placeholder="Attiéké, mangue, poulet braisé…" /><button className="btn">Chercher</button></form>
      {q && <p className="mb-10 mt-4 text-gris">{n} résultat{n > 1 ? 's' : ''}</p>}
      <div className="space-y-14">
        {r.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Restaurants</h2><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{r.map((x) => <RestaurantCard key={x.id} r={x} />)}</div></section>}
        {m.items.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Plats</h2><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{m.items.map((x) => <MealCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {p.items.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Produits</h2><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{p.items.map((x) => <ProductCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {q && !n && <Vide titre="Rien trouvé" action={<Link href="/supermarket" className="btn">Parcourir les rayons</Link>}>Essayez un mot plus court, ou vérifiez la ville choisie en haut de page.</Vide>}
      </div>
    </div>
  )
}
