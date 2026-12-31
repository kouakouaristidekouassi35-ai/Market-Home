import Link from 'next/link'
import { MealCard, ProductCard, RestaurantCard } from '@/components/cards'
import { Vide } from '@/components/ui/bits'
import { listMeals, listProducts, listRestaurants } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
export default async function Page() {
  const ids = [...(await favorites())]
  const [p, m, r] = await Promise.all([listProducts({ ids, limit: 60 }), listMeals({ ids, limit: 60 }), listRestaurants({ ids })])
  return <><h1 className="mb-6 text-3xl text-vert">Mes favoris</h1>
    {!p.total && !m.total && !r.length ? <Vide titre="Aucun favori ici" action={<Link href="/supermarket" className="btn">Parcourir les rayons</Link>}>Touchez le cœur sur un produit, un plat ou un restaurant pour le retrouver ici.</Vide>
      : <div className="space-y-10"><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5">{p.items.map((x) => <ProductCard key={x.id} p={x} fav />)}{m.items.map((x) => <MealCard key={x.id} p={x} fav />)}</div><div className="grid gap-6 sm:grid-cols-2">{r.map((x) => <RestaurantCard key={x.id} r={x} />)}</div></div>}</>
}
