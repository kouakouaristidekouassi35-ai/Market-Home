import type { Metadata } from 'next'
import Link from 'next/link'
import { MealCard, ProductCard } from '@/components/cards'
import { Titre, Vide } from '@/components/ui/bits'
import { listMeals, listProducts } from '@/lib/catalog'
import { favorites } from '@/lib/customer'

export const metadata: Metadata = { title: 'Promotions', description: 'Les produits et les plats en promotion en ce moment sur Market Home.', alternates: { canonical: '/promotions' } }
export default async function Page() {
  const [p, m, favs] = await Promise.all([listProducts({ promo: true, limit: 60 }), listMeals({ promo: true, limit: 60 }), favorites()])
  return (
    <>
      <section className="bg-orange pb-10 pt-28 sm:pt-36"><div className="page"><Titre className="max-w-[12ch] text-[clamp(2.6rem,9vw,6.5rem)] text-vert-nuit">Les prix qui baissent.</Titre></div></section>
      <div className="page space-y-14 pt-12">
        {p.items.length > 0 && <section><h2 className="mb-6 text-3xl text-vert">Au Supermarket</h2><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{p.items.map((x) => <ProductCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {m.items.length > 0 && <section><h2 className="mb-6 text-3xl text-vert">Chez MarkFood</h2><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{m.items.map((x) => <MealCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {!p.total && !m.total && <Vide titre="Pas de promotion aujourd’hui" action={<Link href="/supermarket" className="btn">Voir les rayons</Link>}>Les baisses de prix s’affichent ici dès qu’un vendeur en propose.</Vide>}
      </div>
    </>
  )
}
