'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Loupe } from './shell'

/** Loupe, catégories et grille : une catégorie filtre les articles sur place. */
export function Etal({ titre, href, cats, articles, base }: { titre: string; href: string; base?: string; cats: { slug: string; name: string }[]; articles: { cle: string; cat: string; el: React.ReactNode }[] }) {
  const [cat, setCat] = useState<string | null>(null)
  const haut = useRef<HTMLDivElement>(null)
  const c = cats.find((x) => x.slug === cat), vus = (cat ? articles.filter((a) => a.cat === cat) : articles).slice(0, 8)
  return (
    <section ref={haut}>
      <div className="defile !gap-2.5 py-1">
        <Loupe />
        {cats.length > 0 && [{ slug: null, name: 'À la une' }, ...cats].map((x) => <button key={x.slug ?? ''} type="button" className="puce-feu" aria-pressed={cat === x.slug} onClick={(e) => { setCat(x.slug); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }}>{x.name}</button>)}
      </div>
      <div className="mb-4 mt-6 flex items-end justify-between gap-4 lg:mb-6 lg:mt-10">
        <h2 key={cat} className="entrer text-[1.9rem] lg:text-5xl">{c?.name ?? titre}</h2>
        <Link href={c && base ? `${base}?cat=${c.slug}` : href} className="group inline-flex min-h-11 shrink-0 items-center gap-1.5 font-bold text-vert">Tout voir <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" /></Link>
      </div>
      <div key={cat} className="grille">{vus.map((a) => <div key={a.cle} className="contents">{a.el}</div>)}</div>
    </section>
  )
}
