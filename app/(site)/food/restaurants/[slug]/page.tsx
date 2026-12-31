import { ViewTransition } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Clock, MapPin, Truck } from 'lucide-react'
import { Fav, MealCard } from '@/components/cards'
import { Reviews } from '@/components/reviews'
import { Demo, Note, Ouvert, Titre } from '@/components/ui/bits'
import { Photo } from '@/components/ui/photo'
import { getRestaurant, listMeals } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { DAYS, fcfa, minutes } from '@/lib/format'
import { jsonLd } from '@/lib/seo'

type P = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = await getRestaurant((await params).slug)
  if (!r) return { title: 'Restaurant introuvable' }
  return { title: r.name, description: `${r.name}${r.city_name ? ` à ${r.city_name}` : ''} : carte, horaires, livraison et avis. ${r.tagline ?? ''}`.slice(0, 160), alternates: { canonical: `/food/restaurants/${r.slug}` } }
}
export default async function Page({ params }: P) {
  const r = await getRestaurant((await params).slug)
  if (!r) notFound()
  const [menu, favs] = await Promise.all([listMeals({ restaurant: r.id, limit: 200 }), favorites()])
  const groups = Map.groupBy(menu.items, (m) => m.category_name)
  const today = new Date().getUTCDay() // Abidjan est à l'heure UTC
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'Restaurant', name: r.name, description: r.description, address: r.address && { '@type': 'PostalAddress', streetAddress: r.address, addressLocality: r.city_name, addressCountry: 'CI' }, currenciesAccepted: 'XOF',
        openingHoursSpecification: r.hours.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][h.weekday], opens: h.opens, closes: h.closes })),
        ...(r.rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: r.rating, reviewCount: r.review_count } } : {}) }) }} />
      <section data-ton="nuit" className="relative isolate overflow-hidden rounded-b-[2.5rem] bg-[#2b1203] text-white">
        <ViewTransition name={`r-${r.id}`} share="photo" default="none"><span className="absolute inset-0 -z-20"><span className="derive absolute inset-0"><Photo id={r.cover_id} alt="" sizes="100vw" priority /></span></span></ViewTransition>
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1c0b02] via-[#1c0b02]/55 to-[#1c0b02]/30" />
        <div className="page flex min-h-[25rem] flex-col justify-end pb-8 pt-32 sm:min-h-[32rem]">
          <div className="flex gap-2"><Ouvert open={r.is_open} />{r.is_demo && <Demo />}</div>
          <div className="mt-3 flex items-end justify-between gap-4"><Titre className="text-[clamp(2.3rem,7vw,5rem)]">{r.name}</Titre><Fav kind="restaurant" id={r.id} on={favs.has(r.id)} /></div>
          <p className="mt-2 text-lg text-creme/85">{r.tagline}</p>
        </div>
      </section>
      <div className="page grid gap-10 pt-8 lg:grid-cols-[1fr_20rem] lg:gap-14">
        <div>
          <nav aria-label="Carte" className="defile verre sticky top-20 z-20 !mx-0 !gap-2 rounded-[1.4rem] !px-2 py-2 sm:top-24">{[...groups.keys()].map((g) => <a key={g} href={`#${encodeURIComponent(g)}`} className="puce">{g}</a>)}</nav>
          {[...groups].map(([g, items]) => <section key={g} id={encodeURIComponent(g)} className="scroll-mt-40 pt-9"><h2 className="mb-5 text-2xl text-vert">{g}</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">{items.map((m) => <MealCard key={m.id} hideRestaurant p={m} fav={favs.has(m.id)} />)}</div></section>)}
          {!menu.items.length && <p className="pt-8 text-gris">La carte arrive bientôt.</p>}
        </div>
        <aside className="surface h-fit space-y-5 p-6 lg:sticky lg:top-28">
          <Note value={r.rating} count={r.review_count} />{r.description && <p className="text-gris">{r.description}</p>}
          {r.address && <p className="flex gap-2.5"><MapPin size={19} className="mt-0.5 shrink-0 text-vert-2" />{r.address}{r.city_name && `, ${r.city_name}`}</p>}
          <p className="flex gap-2.5"><Clock size={19} className="mt-0.5 shrink-0 text-vert-2" />{minutes(r.prep_min, r.prep_max)} de préparation</p>
          <details open className="group"><summary className="flex min-h-11 items-center font-semibold">Horaires</summary><dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const h = r.hours.filter((x) => x.weekday === d); return <div key={d} className={`contents ${d === today ? 'font-bold' : ''}`}><dt>{DAYS[d]}</dt><dd className="prix font-[inherit]">{h.length ? h.map((x) => `${x.opens}–${x.closes}`).join(', ') : 'Fermé'}</dd></div> })}</dl></details>
          <details open><summary className="flex min-h-11 items-center gap-2 font-semibold"><Truck size={18} />Quartiers desservis</summary>{r.zones.length ? <ul className="space-y-1 text-sm">{r.zones.map((z) => <li key={z.name} className="flex justify-between gap-3"><span>{z.name} <span className="text-gris">({minutes(z.eta_min, z.eta_max)} de trajet)</span></span><span className="prix">{fcfa(z.fee)}</span></li>)}</ul> : <p className="text-sm text-gris">{r.supports_pickup && r.address ? 'Retrait sur place uniquement.' : 'Aucune zone active.'}</p>}</details>
        </aside>
      </div>
      <div className="page"><Reviews list={r.reviews} /></div>
    </>
  )
}
