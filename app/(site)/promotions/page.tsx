import type { Metadata } from 'next'
import Link from 'next/link'
import { MealCard, ProductCard } from '@/components/cards'
import { Vide } from '@/components/ui/bits'
import { Tete } from '@/components/tete'
import { getMarche, listMeals, listProducts } from '@/lib/catalog'
import { favorites } from '@/lib/customer'

export const metadata: Metadata = { title: 'Promotions', description: 'Les promotions en ce moment sur Market Home.', alternates: { canonical: '/promotions' } }
export default async function Page() {
  const [marche, p, m, favs] = await Promise.all([getMarche(), listProducts({ promo: true, limit: 60 }), listMeals({ promo: true, limit: 60 }), favorites()])
  return (
    <>
      <Tete titre="Les prix baissent" texte={marche ? 'Les promotions en cours, chez Market Place et Mark Food.' : 'Les plats en promotion en ce moment.'} />
      <div className="page space-y-14 pt-12">
        {p.items.length > 0 && <section><h2 className="mb-6 text-3xl text-vert">Chez Market Place</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{p.items.map((x) => <ProductCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {m.items.length > 0 && <section><h2 className="mb-6 text-3xl text-vert">Chez Mark Food</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{m.items.map((x) => <MealCard key={x.id} p={x} fav={favs.has(x.id)} />)}</div></section>}
        {!p.total && !m.total && <Vide titre="Pas de promotion aujourd’hui" action={<Link href={marche ? '/supermarket' : '/food'} className="btn">{marche ? 'Voir les rayons' : 'Voir la carte'}</Link>}>Les baisses de prix s’affichent ici dès qu’un vendeur en propose.</Vide>}
      </div>
    </>
  )
}
