import type { Metadata } from 'next'
import Link from 'next/link'
import { RestaurantCard } from '@/components/cards'
import { Vide } from '@/components/ui/bits'
import { Tete } from '@/components/tete'
import { getPlace, listRestaurants } from '@/lib/catalog'
import { readFilters, type SP } from '@/lib/params'

export const metadata: Metadata = { title: 'Restaurants', description: 'Maquis, garbadromes, snacks et tables à découvrir sur Mark Food, avec horaires, frais et délais.', alternates: { canonical: '/food/restaurants' } }
export default async function Page({ searchParams }: { searchParams: SP }) {
  const f = await readFilters(searchParams)
  const [list, place] = await Promise.all([listRestaurants({ ouvert: f.ouvert }), getPlace()])
  return (
    <>
      <Tete u="food" objet="objets/brochettes" titre="Les bonnes tables" texte="Maquis, grillades et cuisines d’ailleurs, avec horaires, frais et délais." place={place && (place.commune?.name ?? place.city.name)} />
    <div className="page">
      <div className="mb-8 mt-6 flex gap-2"><Link href="/food/restaurants" className="puce" aria-current={!f.ouvert}>Tous</Link><Link href="/food/restaurants?ouvert=1" className="puce" aria-current={!!f.ouvert}>Ouverts maintenant</Link></div>
      {list.length ? <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{list.map((r) => <RestaurantCard key={r.id} r={r} sizes="(min-width: 1024px) 30vw, 90vw" />)}</div>
        : <Vide titre={f.ouvert ? 'Tout est fermé pour le moment' : 'Pas encore de restaurant'} action={<Link href="/devenir-partenaire" className="btn">Inscrire mon restaurant</Link>}>{place ? `Aucun restaurant ne dessert ${place.city.name} pour l’instant.` : 'Revenez un peu plus tard.'}</Vide>}
    </div>
    </>
  )
}
