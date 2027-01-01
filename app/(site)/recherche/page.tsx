import type { Metadata } from 'next'
import Link from 'next/link'
import { MealCard, ProductCard, RestaurantCard, ServiceCard } from '@/components/cards'
import { Vide } from '@/components/ui/bits'
import { getMarche, listMeals, listProducts, listRestaurants, listServices } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { readFilters, type SP } from '@/lib/params'

export const metadata: Metadata = { title: 'Recherche', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: SP }) {
  const q = (await readFilters(searchParams)).q?.trim() ?? '', marche = await getMarche()
  const [p, m, r, favs] = q ? await Promise.all([listProducts({ q, limit: 40 }), listMeals({ q, limit: 40 }), listRestaurants({ q }), favorites()]) : [{ items: [], total: 0 }, { items: [], total: 0 }, [], new Set<string>()]
  const plat = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const sv = q ? (await listServices()).filter((x) => plat(q).split(/\s+/).every((w) => plat(`${x.name} ${x.tagline}`).includes(w))) : []
  const n = p.total + m.total + r.length + sv.length
  return (
    <div className="page pt-28 sm:pt-34">
      <h1 className="text-[clamp(2rem,5.5vw,3.8rem)] text-vert">{q ? `« ${q} »` : 'Que cherchez-vous ?'}</h1>
      <form action="/recherche" className="mt-6 flex max-w-xl gap-2"><input className="champ !px-5" name="q" type="search" defaultValue={q} aria-label="Rechercher" placeholder={marche ? 'Attiéké, mangue, poulet braisé…' : 'Attiéké, garba, poulet braisé…'} /><button className="btn">Chercher</button></form>
      {q && <p className="mb-10 mt-4 text-gris">{n} résultat{n > 1 ? 's' : ''}</p>}
      <div className="space-y-14">
        {r.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Restaurants</h2><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{r.map((x) => <RestaurantCard key={x.id} r={x} />)}</div></section>}
        {m.items.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Plats</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{m.items.map((x) => <MealCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {p.items.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Produits</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{p.items.map((x) => <ProductCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {sv.length > 0 && <section><h2 className="mb-6 text-2xl text-vert">Services</h2><div data-u="service" className="grid gap-4 rounded-[2rem] bg-[#04120d] p-4 sm:grid-cols-2 lg:grid-cols-3">{sv.map((x) => <ServiceCard key={x.id} s={x} />)}</div></section>}
        {q && !n && <Vide titre="Rien trouvé" action={<Link href={marche ? '/supermarket' : '/food'} className="btn">{marche ? 'Parcourir Market Place' : 'Voir la carte'}</Link>}>Essayez un mot plus court, ou vérifiez la ville choisie en haut de page.</Vide>}
      </div>
    </div>
  )
}
