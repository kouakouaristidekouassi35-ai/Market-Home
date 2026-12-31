import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowRight } from 'lucide-react'
import { MealCard, RestaurantCard } from '@/components/cards'
import { Filters, Pages } from '@/components/filters'
import { Titre, Vide } from '@/components/ui/bits'
import { Photo } from '@/components/ui/photo'
import { getCategories, getPlace, listMeals, listRestaurants } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { readFilters, type SP } from '@/lib/params'

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = await readFilters(searchParams)
  const c = f.cat && (await getCategories('food')).find((x) => x.slug === f.cat)
  return c ? { title: `${c.name} : commander en ligne`, description: `${c.name} à commander en ligne en Côte d’Ivoire. ${c.description ?? ''}`, alternates: { canonical: `/food?cat=${c.slug}` } }
    : { title: 'MarkFood : vos plats préférés, livrés', description: 'Garba, attiéké, alloco, poulet braisé, kedjenou : commandez les plats ivoiriens et vos envies du moment sur MarkFood.', alternates: { canonical: '/food' } }
}
export default async function Page({ searchParams }: { searchParams: SP }) {
  const f = await readFilters(searchParams)
  const [cats, { items, total, pages }, favs, restaurants, place] = await Promise.all([getCategories('food'), listMeals(f), favorites(), listRestaurants({ limit: 4 }), getPlace()])
  const cat = cats.find((c) => c.slug === f.cat)
  const cover = cat?.image_id ?? items.find((m) => m.image_id)?.image_id ?? null
  const plain = !f.cat && !f.q && f.page === 1
  return (
    <>
      <section data-ton="nuit" className="relative isolate overflow-hidden bg-vert-nuit text-creme">
        <div key={cat?.slug ?? 'tout'} aria-hidden className="arche-monte absolute bottom-0 right-[-14%] top-24 -z-10 w-[62%] overflow-hidden rounded-t-full sm:right-[4%] sm:w-[38%]"><span className="derive absolute inset-0"><Photo id={cover} alt="" sizes="(min-width: 640px) 38vw, 62vw" priority /></span><span className="absolute inset-0 bg-gradient-to-r from-vert-nuit/85 via-vert-nuit/20 to-transparent" /></div>
        <div className="page flex min-h-[23rem] flex-col justify-end pb-10 pt-32 sm:min-h-[30rem]">
          <Titre key={cat?.slug} className="max-w-[11ch] text-[clamp(2.5rem,8vw,6rem)]">{cat ? cat.name : 'Les saveurs qui vous ressemblent.'}</Titre>
          <p className="entrer mt-4 max-w-sm text-lg text-creme/85" style={{ '--d': '300ms' } as React.CSSProperties}>{cat?.description ?? 'Retrouvez vos plats préférés et découvrez de nouvelles saveurs.'}</p>
        </div>
      </section>
      <div className="lisiere" aria-hidden />
      <div className="page pt-6">
        <Suspense><Filters cats={cats.filter((c) => c.count > 0)} total={total} noun={['plat', 'plats']} sorts={[['', 'Sélection'], ['prix', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['rapide', 'Les plus rapides']]} toggles={[['ouvert', 'Ouvert maintenant'], ['promo', 'En promotion']]}>
          {items.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{items.map((p) => <MealCard key={p.id} p={p} fav={favs.has(p.id)} />)}</div>
            : <Vide titre="Aucun plat ici" action={<Link href="/food" className="btn">Voir toute la carte</Link>}>{place ? `Aucun plat ne correspond, ou aucun restaurant ne dessert encore ${place.city.name}.` : 'Élargissez vos filtres pour voir plus de plats.'}</Vide>}
          <Pages page={f.page} pages={pages} />
        </Filters></Suspense>
        {plain && restaurants.length > 0 && (
          <section className="pt-20">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><h2 className="text-3xl text-vert sm:text-4xl">Les restaurants</h2><Link href="/food/restaurants" className="btn btn-trait btn-petit">Tout voir <ArrowRight size={16} /></Link></div>
            <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2">{restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
          </section>
        )}
      </div>
    </>
  )
}
