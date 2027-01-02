import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowRight } from 'lucide-react'
import { MealCard, RestaurantCard } from '@/components/cards'
import { Filters, Pages } from '@/components/filters'
import { Vide } from '@/components/ui/bits'
import { Tete } from '@/components/tete'
import { getCategories, getPlace, listMeals, listRestaurants } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { objetDe } from '@/lib/objets'
import { readFilters, type SP } from '@/lib/params'

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = await readFilters(searchParams)
  const c = f.cat && (await getCategories('food')).find((x) => x.slug === f.cat)
  return c ? { title: `${c.name} : commander en ligne`, description: `${c.name} à commander en ligne en Côte d’Ivoire. ${c.description ?? ''}`, alternates: { canonical: `/food?cat=${c.slug}` } }
    : { title: 'Mark Food : vos plats préférés, livrés', description: 'Garba, attiéké, alloco, poulet braisé, kedjenou : commandez les plats ivoiriens et vos envies du moment sur Mark Food.', alternates: { canonical: '/food' } }
}
export default async function Page({ searchParams }: { searchParams: SP }) {
  const f = await readFilters(searchParams)
  const [cats, { items, total, pages }, favs, restaurants, place] = await Promise.all([getCategories('food'), listMeals(f), favorites(), listRestaurants({ limit: 4 }), getPlace()])
  const cat = cats.find((c) => c.slug === f.cat)
  const plain = !f.cat && !f.q && f.page === 1
  return (
    <>
      <Tete key={cat?.slug} u="food" objet={`objets/${objetDe(cat?.slug) ?? 'poulet-riz'}`} titre={cat ? cat.name : 'À table'} texte={cat?.description ?? 'Plats ivoiriens, grillades et envies d’ailleurs, préparés près de chez vous.'} place={place && (place.commune?.name ?? place.city.name)} />
      <div className="page pt-6">
        <Suspense><Filters cats={cats.filter((c) => c.count > 0)} total={total} noun={['plat', 'plats']} sorts={[['', 'Sélection'], ['prix', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['rapide', 'Les plus rapides']]} toggles={[['ouvert', 'Ouvert maintenant'], ['promo', 'En promotion']]}>
          {items.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{items.map((p) => <MealCard key={p.id} p={p} fav={favs.has(p.id)} />)}</div>
            : <Vide titre="Aucun plat ici" action={<Link href="/food" className="btn">Voir toute la carte</Link>}>{place ? `Aucun plat ne correspond, ou aucun restaurant ne dessert encore ${place.city.name}.` : 'Élargissez vos filtres pour voir plus de plats.'}</Vide>}
          <Pages page={f.page} pages={pages} />
        </Filters></Suspense>
        {plain && restaurants.length > 0 && (
          <section className="pt-20">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><h2 className="text-[clamp(2rem,4vw,3.2rem)] text-[#5a2505]">Les restaurants</h2><Link href="/food/restaurants" className="btn btn-trait btn-petit">Tout voir <ArrowRight size={16} /></Link></div>
            <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2">{restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
          </section>
        )}
      </div>
    </>
  )
}
