import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ProductCard } from '@/components/cards'
import { Filters, Pages } from '@/components/filters'
import { Titre, Vide } from '@/components/ui/bits'
import { getCategories, getPlace, listProducts } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { readFilters, type SP } from '@/lib/params'

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = await readFilters(searchParams)
  const c = f.cat && (await getCategories('supermarket')).find((x) => x.slug === f.cat)
  return c ? { title: `${c.name} : prix et livraison`, description: `${c.name} en ligne en Côte d’Ivoire. ${c.description ?? ''}`, alternates: { canonical: `/supermarket?cat=${c.slug}` } }
    : { title: 'Supermarket : vos courses en ligne', description: 'Fruits, légumes, riz, poissons, épices et produits ivoiriens : faites vos courses en ligne en Côte d’Ivoire.', alternates: { canonical: '/supermarket' } }
}
export default async function Page({ searchParams }: { searchParams: SP }) {
  const f = await readFilters(searchParams)
  const [cats, { items, total, pages }, favs, place] = await Promise.all([getCategories('supermarket'), listProducts(f), favorites(), getPlace()])
  const cat = cats.find((c) => c.slug === f.cat)
  return (
    <>
      <section className="bg-creme pb-7 pt-26 sm:pt-32"><div className="page">
        <Titre key={cat?.slug} className="text-[clamp(2.3rem,6.5vw,4.6rem)] text-vert">{cat ? cat.name : 'Vos courses, autrement.'}</Titre>
        <p className="entrer mt-3 max-w-xl text-lg text-gris" style={{ '--d': '250ms' } as React.CSSProperties}>{cat?.description ?? 'Retrouvez tous vos produits essentiels dans un supermarché pensé pour vous.'}</p>
      </div></section>
      <div className="lisiere" aria-hidden />
      <div className="page pt-6">
        <Suspense><Filters cats={cats.filter((c) => c.count > 0)} total={total} noun={['produit', 'produits']} sorts={[['', 'Sélection'], ['prix', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['nouveau', 'Nouveautés'], ['nom', 'De A à Z']]}
          toggles={[['promo', 'En promotion'], ['stock', 'En stock'], ['local', 'Produit en Côte d’Ivoire']]}>
          {items.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">{items.map((p, i) => <ProductCard key={p.id} p={p} fav={favs.has(p.id)} priority={i < 2} />)}</div>
            : <Vide titre="Aucun produit ici" action={<Link href="/supermarket" className="btn">Voir tout le rayon</Link>}>{place ? `Aucun produit ne correspond, ou aucun vendeur ne le propose encore à ${place.city.name}.` : 'Élargissez vos filtres pour voir plus de produits.'}</Vide>}
          <Pages page={f.page} pages={pages} />
        </Filters></Suspense>
      </div>
    </>
  )
}
