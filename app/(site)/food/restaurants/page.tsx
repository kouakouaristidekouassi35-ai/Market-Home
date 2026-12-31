import type { Metadata } from 'next'
import Link from 'next/link'
import { RestaurantCard } from '@/components/cards'
import { Titre, Vide } from '@/components/ui/bits'
import { getPlace, listRestaurants } from '@/lib/catalog'
import { readFilters, type SP } from '@/lib/params'

export const metadata: Metadata = { title: 'Restaurants', description: 'Maquis, garbadromes, snacks et tables à découvrir sur MarkFood, avec horaires, frais et délais.', alternates: { canonical: '/food/restaurants' } }
export default async function Page({ searchParams }: { searchParams: SP }) {
  const f = await readFilters(searchParams)
  const [list, place] = await Promise.all([listRestaurants({ ouvert: f.ouvert }), getPlace()])
  return (
    <div className="page pt-28 sm:pt-34">
      <Titre className="text-[clamp(2.3rem,6.5vw,4.6rem)] text-vert">Des tables à découvrir</Titre>
      <div className="mb-8 mt-6 flex gap-2"><Link href="/food/restaurants" className="puce" aria-current={!f.ouvert}>Tous</Link><Link href="/food/restaurants?ouvert=1" className="puce" aria-current={!!f.ouvert}>Ouverts maintenant</Link></div>
      {list.length ? <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{list.map((r) => <RestaurantCard key={r.id} r={r} sizes="(min-width: 1024px) 30vw, 90vw" />)}</div>
        : <Vide titre={f.ouvert ? 'Tout est fermé pour le moment' : 'Pas encore de restaurant'} action={<Link href="/devenir-partenaire" className="btn">Inscrire mon restaurant</Link>}>{place ? `Aucun restaurant ne dessert ${place.city.name} pour l’instant.` : 'Revenez un peu plus tard.'}</Vide>}
    </div>
  )
}
