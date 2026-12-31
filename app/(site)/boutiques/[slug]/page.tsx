import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { ProductCard } from '@/components/cards'
import { Pages } from '@/components/filters'
import { Demo, Titre } from '@/components/ui/bits'
import { Mark } from '@/components/ui/logo'
import { Photo } from '@/components/ui/photo'
import { listProducts, listShops } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { PARTNER_TYPES } from '@/lib/format'
import { readFilters, type SP } from '@/lib/params'
import { Suspense } from 'react'

type P = { params: Promise<{ slug: string }>; searchParams: SP }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params, [s] = await listShops(slug)
  return s ? { title: s.name, description: s.description ?? `Les produits de ${s.name} sur Market Place.`, alternates: { canonical: `/boutiques/${s.slug}` } } : { title: 'Boutique introuvable' }
}
export default async function Page({ params, searchParams }: P) {
  const [s] = await listShops((await params).slug)
  if (!s) notFound()
  const f = await readFilters(searchParams), [{ items, pages }, favs] = await Promise.all([listProducts({ partner: s.id, page: f.page }), favorites()])
  return (
    <>
      <section className="rounded-b-[2.5rem] pb-10 pt-22 text-vert sm:pt-28" style={{ background: 'radial-gradient(60% 90% at 78% 45%, #fff 0%, #cdf3da 45%, #e9f5e6 100%)' }}><div className="page">
        <Link href="/boutiques" className="mb-4 inline-flex min-h-11 items-center gap-1 font-semibold"><ChevronLeft size={18} />Boutiques</Link>
        <div className="flex flex-wrap items-end gap-5">
          <span className="relative grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-[1.75rem] bg-vert text-white shadow-haut">{s.logo_id ? <Photo id={s.logo_id} alt="" sizes="96px" /> : <Mark className="h-11" />}</span>
          <div><Titre className="text-[clamp(2.3rem,7vw,4.6rem)]">{s.name}</Titre><p className="mt-2 flex flex-wrap items-center gap-2 text-encre/80">{PARTNER_TYPES[s.type as keyof typeof PARTNER_TYPES]}{s.city_name && `, ${s.city_name}`} · {s.products} produit{s.products > 1 ? 's' : ''}{s.is_demo && <Demo />}</p></div>
        </div>
        {s.description && <p className="mt-5 max-w-2xl text-lg text-encre/80">{s.description}</p>}
      </div></section>
      <div className="page pt-8">
        {items.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} fav={favs.has(p.id)} />)}</div> : <p className="text-gris">Cette boutique ne dessert pas la ville choisie. Changez de ville en haut de page pour voir ses produits.</p>}
        <Suspense><Pages page={f.page} pages={pages} /></Suspense>
      </div>
    </>
  )
}
