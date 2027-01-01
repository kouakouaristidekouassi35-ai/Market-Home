import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, Check, ChevronLeft } from 'lucide-react'
import { ServiceCard } from '@/components/cards'
import Image from 'next/image'
import { Demo, Titre } from '@/components/ui/bits'
import { listServices } from '@/lib/catalog'
import { FAMILIES, fcfa } from '@/lib/format'
import { UNIVERS } from '@/lib/univers'

type P = { params: Promise<{ slug: string }> }
const find = async (p: P['params']) => { const { slug } = await p; return (await listServices()).find((s) => s.slug === slug) }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await find(params)
  return s ? { title: s.name, description: `${s.tagline} ${s.description ?? ''}`.slice(0, 160), alternates: { canonical: `/services/${s.slug}` } } : { title: 'Prestation introuvable' }
}
export default async function Page({ params }: P) {
  const s = await find(params)
  if (!s) notFound()
  const more = (await listServices()).filter((x) => x.id !== s.id).sort((a, b) => Number(b.family === s.family) - Number(a.family === s.family)).slice(0, 3), list = s.deliverables?.split('\n').map((x) => x.trim()).filter(Boolean) ?? []
  return (
    <>
      <section data-ton="nuit" className="relative isolate overflow-hidden rounded-b-[2.5rem] sm:rounded-b-[3.5rem]" style={{ background: UNIVERS.service.ciel }}><span aria-hidden className="trame absolute inset-0 -z-10" />
        <div className="page grid items-center gap-8 pb-12 pt-22 sm:pt-28 md:grid-cols-2">
          <div><Link href="/services" className="mb-4 inline-flex min-h-11 items-center gap-1 font-semibold"><ChevronLeft size={18} />Prestations</Link>
            <p className="flex items-center gap-2 font-semibold text-[#7dffc4]">{FAMILIES[s.family]}{s.is_demo && <Demo />}</p>
            <Titre className="mt-2 text-[clamp(2.4rem,7vw,5rem)]">{s.name}</Titre><p className="mt-4 max-w-md text-xl text-white/85">{s.tagline}</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3"><Link href={`/services/devis?prestation=${s.slug}`} className="btn btn-vif">Demander un devis <ArrowRight size={19} /></Link><span className="text-lg font-semibold">{s.price_from ? <>Dès <span className="prix">{fcfa(s.price_from)}</span></> : 'Prix sur devis'}</span></div></div>
          <div className="relative order-first aspect-[4/3] w-full overflow-hidden rounded-[2rem] md:order-none md:aspect-square"><Image src={`/photos/s-${s.shape}.webp`} alt="" fill preload sizes="(min-width: 768px) 44vw, 92vw" className="object-cover" /></div>
        </div>
      </section>
      <div className="page grid gap-10 pt-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div><h2 className="text-3xl">Ce que nous faisons pour vous</h2>{s.description && <p className="mt-4 text-lg text-[#c2ddd0]">{s.description}</p>}<p className="mt-4 text-[#c2ddd0]">{s.delay ? `Délai habituel : ${s.delay}.` : 'Le délai dépend du projet : il est précisé dans le devis.'}</p></div>
        {list.length > 0 && <ul className="carte-service grid content-start gap-3.5 p-6 sm:p-8">{list.map((x) => <li key={x} className="flex gap-3 text-lg"><span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#7dffc4] text-[#03150e]"><Check size={17} strokeWidth={3} /></span>{x}</li>)}</ul>}
      </div>
      {more.length > 0 && <section className="page pt-20"><h2 className="mb-7 text-3xl">Souvent demandé avec</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{more.map((x) => <ServiceCard key={x.id} s={x} />)}</div></section>}
    </>
  )
}
