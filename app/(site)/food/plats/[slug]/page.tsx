import { ViewTransition } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft, Clock } from 'lucide-react'
import { BuyMeal } from '@/components/buy'
import { Fav, MealCard } from '@/components/cards'
import { Credit } from '@/components/product-bits'
import { Reviews } from '@/components/reviews'
import { Demo, Ouvert } from '@/components/ui/bits'
import { Photo } from '@/components/ui/photo'
import { getMeal, listMeals } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { fcfa, minutes } from '@/lib/format'
import { jsonLd } from '@/lib/seo'
import { UNIVERS } from '@/lib/univers'

type P = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const m = await getMeal((await params).slug)
  if (!m) return { title: 'Plat introuvable' }
  return { title: `${m.name}, ${m.restaurant_name}`, description: `${m.name} à ${fcfa(m.price)}. ${m.description ?? ''}`.slice(0, 160), alternates: { canonical: `/food/plats/${m.slug}` }, openGraph: m.image_id ? { images: [`/media/${m.image_id}`] } : undefined }
}
export default async function Page({ params }: P) {
  const m = await getMeal((await params).slug)
  if (!m) notFound()
  const [more, favs] = await Promise.all([listMeals({ restaurant: m.restaurant_id, exclude: m.id, limit: 6 }), favorites()])
  return (
    <>
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-80 rounded-b-[2.5rem] md:h-[30rem]" style={{ background: UNIVERS.food.ciel }} />
      <div data-ton="nuit" className="page pt-20 sm:pt-26">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'MenuItem', name: m.name, description: m.description, offers: { '@type': 'Offer', price: m.price, priceCurrency: 'XOF', availability: `https://schema.org/${m.is_available ? 'InStock' : 'OutOfStock'}` } }) }} />
        <Link href={`/food/restaurants/${m.restaurant_slug}`} className="mb-3 inline-flex min-h-11 items-center gap-1 font-semibold text-white"><ChevronLeft size={18} />{m.restaurant_name}</Link>
        <div data-envol className="grid gap-7 md:grid-cols-2 lg:gap-16">
          <div className="mx-auto w-full max-w-lg"><div data-photo className="relative aspect-[4/5] overflow-hidden rounded-[2.25rem] bg-[#2b1a0c] shadow-haut max-md:aspect-[1/1.02]"><ViewTransition name={`m-${m.id}`} share="photo" default="none"><span className="absolute inset-0"><Photo id={m.image_id} alt={m.name} sizes="(min-width: 768px) 46vw, 94vw" priority /></span></ViewTransition></div><Credit credit={m.credit} license={null} /></div>
          <div className="flex flex-col gap-5 md:mt-6 md:rounded-[2.25rem] md:bg-[#fffdf9] md:p-8 md:shadow-haut">
            <div className="flex items-start justify-between gap-4"><div><div className="mb-2 flex flex-wrap gap-2"><Ouvert open={m.is_open} />{m.is_demo && <Demo />}<span className="etiquette bg-vert/10 text-vert"><Clock size={13} />{minutes(m.prep_min)}</span></div><h1 className="text-[clamp(2rem,4.2vw,3.2rem)] text-vert">{m.name}</h1></div><Fav kind="meal" id={m.id} on={favs.has(m.id)} className="shadow-pose" /></div>
            {m.description && <p className="text-lg text-gris">{m.description}</p>}
            <BuyMeal id={m.id} price={m.price} base={m.base_price} percent={m.percent} options={m.options} blocked={!m.is_available ? 'Indisponible' : !m.is_open ? 'Restaurant fermé' : null} />
          </div>
        </div>
      </div>
      <div className="page"><Reviews list={m.reviews} />
        {more.items.length > 0 && <section className="pt-16"><h2 className="mb-7 text-3xl text-vert">Aussi chez {m.restaurant_name}</h2><ul className="defile pb-3">{more.items.map((x) => <li key={x.id} className="w-[46vw] max-w-60"><MealCard hideRestaurant p={x} fav={favs.has(x.id)} /></li>)}</ul></section>}</div>
    </>
  )
}
