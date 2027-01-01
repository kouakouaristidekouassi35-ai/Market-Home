import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { ProductCard } from '@/components/cards'
import { Filters, Pages } from '@/components/filters'
import { Vide } from '@/components/ui/bits'
import { Tete } from '@/components/tete'
import { getCategories, getPlace, listProducts } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { objetDe } from '@/lib/objets'
import { readFilters, type SP } from '@/lib/params'

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = await readFilters(searchParams)
  const c = f.cat && (await getCategories('supermarket')).find((x) => x.slug === f.cat)
  return c ? { title: `${c.name} : prix et livraison`, description: `${c.name} en ligne en Côte d’Ivoire. ${c.description ?? ''}`, alternates: { canonical: `/supermarket?cat=${c.slug}` } }
    : { title: 'Market Place : boutiques et produits', description: 'Boutiques et produits en ligne en Côte d’Ivoire : fruits, légumes, riz, poissons, épices et produits ivoiriens.', alternates: { canonical: '/supermarket' } }
}
export default async function Page({ searchParams }: { searchParams: SP }) {
  const f = await readFilters(searchParams)
  const [cats, { items, total, pages }, favs, place] = await Promise.all([getCategories('supermarket'), listProducts(f), favorites(), getPlace()])
  const cat = cats.find((c) => c.slug === f.cat)
  const objet = objetDe(cat?.slug)
  return (
    <>
      <Tete key={cat?.slug} u="market" objet={objet && `objets/${objet}`} titre={cat ? cat.name : 'Au marché'} texte={cat?.description ?? 'Produits du quotidien et trouvailles ivoiriennes, réunis dans un seul panier.'} place={place && (place.commune?.name ?? place.city.name)} />
      <div className="page pt-6">
        <Suspense><Filters cats={cats.filter((c) => c.count > 0)} total={total} noun={['produit', 'produits']} sorts={[['', 'Sélection'], ['prix', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['nouveau', 'Nouveautés'], ['nom', 'De A à Z']]}
          toggles={[['promo', 'En promotion'], ['stock', 'En stock'], ['local', 'Produit en Côte d’Ivoire']]}>
          {items.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 ">{items.map((p, i) => <ProductCard key={p.id} p={p} fav={favs.has(p.id)} priority={i < 2} />)}</div>
            : <Vide titre="Aucun produit ici" action={<Link href="/supermarket" className="btn">Voir tous les produits</Link>}>{place ? `Aucun produit ne correspond, ou aucun vendeur ne le propose encore à ${place.city.name}.` : 'Élargissez vos filtres pour voir plus de produits.'}</Vide>}
          <Pages page={f.page} pages={pages} />
        </Filters></Suspense>
      </div>
    </>
  )
}
