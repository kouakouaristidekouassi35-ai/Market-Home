import type { Metadata } from 'next'
import Link from 'next/link'
import { ShopCard } from '@/components/cards'
import { Tete } from '@/components/tete'
import { Vide } from '@/components/ui/bits'
import { getPlace, listShops } from '@/lib/catalog'

export const metadata: Metadata = { title: 'Boutiques', description: 'Les boutiques et commerces présents sur Market Place, en Côte d’Ivoire.', alternates: { canonical: '/boutiques' } }
export default async function Page() {
  const [shops, place] = await Promise.all([listShops(), getPlace()])
  return (
    <>
      <Tete u="market" objet="objets/vendeuse" titre="Les boutiques" texte="Chaque vendeur a sa vitrine, son rayon et ses délais." place={place && (place.commune?.name ?? place.city.name)} />
      <div className="page pt-8">
        {shops.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shops.map((s) => <ShopCard key={s.id} s={s} />)}</div>
          : <Vide titre="Pas encore de boutique ici" action={<Link href="/devenir-partenaire" className="btn">Ouvrir ma boutique</Link>}>{place ? `Aucun vendeur ne dessert encore ${place.city.name}.` : 'Les premiers vendeurs arrivent.'}</Vide>}
      </div>
    </>
  )
}
