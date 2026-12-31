'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useScroll, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import { ArrowRight } from 'lucide-react'
import { fcfa } from '@/lib/format'
import { Titre } from './ui/bits'
import { Photo } from './ui/photo'

export type Shot = { id: string | null; name: string; price: number; href: string }
type World = { key: 'market' | 'food'; href: string; name: string; title: string; text: string; cta: string; shots: Shot[] }

/** Le hero est le logo : deux arches ouvrent sur les deux univers, posées sur le sac qui contient toute la page. */
export function Hero({ market, food }: { market: Shot[]; food: Shot[] }) {
  const ref = useRef<HTMLElement>(null)
  const [hot, setHot] = useState<World['key'] | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const titleY = useTransform(scrollYProgress, [0, 1], [0, 140])
  const photoY = useTransform(scrollYProgress, [0, 1], ['0%', '14%'])
  const worlds: World[] = [
    { key: 'market', href: '/supermarket', name: 'Market Supermarket', title: 'Vos courses, autrement.', text: 'Retrouvez tous vos produits essentiels dans un supermarché pensé pour vous.', cta: 'Explorer le Supermarket', shots: market },
    { key: 'food', href: '/food', name: 'MarkFood', title: 'Les saveurs qui vous ressemblent.', text: 'Retrouvez vos plats préférés et découvrez de nouvelles saveurs.', cta: 'Découvrir MarkFood', shots: food },
  ]
  return (
    <section ref={ref} data-ton="nuit" className="relative isolate overflow-hidden bg-vert text-creme">
      {/* La couleur glisse vers la braise ou vers la feuille selon l'univers regardé */}
      <div aria-hidden className="absolute inset-0 -z-20 transition-opacity duration-700" style={{ opacity: hot === 'food' ? 1 : 0, background: 'radial-gradient(70% 90% at 82% 70%, #7a4a14 0%, #2b2c17 45%, #0b2a1d 100%)' }} />
      <div aria-hidden className="absolute inset-0 -z-20 transition-opacity duration-700" style={{ opacity: hot === 'market' ? 1 : 0, background: 'radial-gradient(70% 90% at 45% 70%, #2f7a53 0%, #1c573b 45%, #123d2b 100%)' }} />
      <Fils />
      <div className="page grid gap-x-10 pt-24 sm:pt-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-32">
        <m.div style={{ y: titleY }} className="relative z-10 lg:pb-16 lg:pt-10">
          <Titre className="text-[clamp(2.35rem,10.2vw,3.6rem)] !leading-[1.02] lg:text-[clamp(3rem,4.7vw,5rem)]" delay={120}>Tout ce dont vous avez envie, au même endroit.</Titre>
          <p className="entrer mt-5 max-w-md text-base text-creme/85 sm:text-lg" style={{ '--d': '700ms' } as React.CSSProperties}>Vos courses du quotidien et vos repas préférés, accessibles en quelques clics partout en Côte d’Ivoire.</p>
        </m.div>
        {/* Les deux anses */}
        <div className="relative mt-8 flex h-[15.5rem] items-end sm:h-[22rem] lg:mt-0 lg:h-[min(33rem,64vh)]" onMouseLeave={() => setHot(null)}>
          {worlds.map((w, i) => (
            <Link key={w.key} href={w.href} aria-label={w.cta} onMouseEnter={() => setHot(w.key)} onFocus={() => setHot(w.key)} onBlur={() => setHot(null)} data-univers={w.key}
              className="arche-monte group relative h-full rounded-t-full bg-creme px-[clamp(0.6rem,2.4vw,1.6rem)] pt-[clamp(0.6rem,2.4vw,1.6rem)] transition-[flex-grow] duration-700 ease-sortie focus-visible:outline-offset-[-10px]"
              style={{ flexGrow: hot === w.key ? 1.3 : 1, flexBasis: 0, '--d': `${280 + i * 160}ms`, marginLeft: i ? 'calc(clamp(0.6rem, 2.4vw, 1.6rem) * -1)' : 0 } as React.CSSProperties}>
              <span className="relative block h-full overflow-hidden rounded-t-full bg-vert-2">
                <m.span style={{ y: photoY }} className="absolute inset-x-0 -top-[4%] bottom-0"><Reel shots={w.shots} offset={i * 2100} /></m.span>
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-vert-nuit/70 via-transparent to-transparent" />
                <span className="absolute inset-x-0 bottom-4 text-center font-titre text-[clamp(0.95rem,2.3vw,1.7rem)] font-semibold leading-tight tracking-[-0.03em] transition-transform duration-500 ease-sortie group-hover:-translate-y-1 sm:bottom-6">{w.key === 'market' ? <><span className="hidden sm:inline">Market </span>Supermarket</> : 'MarkFood'}</span>
              </span>
            </Link>
          ))}
          <Chip shot={market[0]} className="-left-5 top-[18%] hidden xl:flex" delay={1200} />
          <Chip shot={food[0]} className="-right-4 bottom-[22%] hidden md:flex" delay={1450} />
        </div>
      </div>
      {/* Le sac : il se prolonge dans toute la page */}
      <div className="relative z-10 mx-auto w-full max-w-[90rem] px-2 sm:px-4">
        <div className="page rounded-t-[2rem] bg-creme pb-10 pt-7 text-encre sm:rounded-t-[3rem] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:pb-14 lg:pt-10">
          <p className="hidden font-titre text-2xl font-semibold leading-snug tracking-[-0.03em] text-vert lg:block">Achetez.<br />Savourez.<br />Vivez l’expérience.</p>
          <div className="grid gap-7 sm:grid-cols-2 sm:gap-8">
            {worlds.map((w, i) => (
              <div key={w.key} className="entrer" style={{ '--d': `${800 + i * 130}ms` } as React.CSSProperties} onMouseEnter={() => setHot(w.key)} onMouseLeave={() => setHot(null)}>
                <h2 className="text-2xl text-vert lg:text-[1.7rem]">{w.title}</h2>
                <p className="mb-4 mt-1.5 text-gris">{w.text}</p>
                <Link href={w.href} className={`btn ${w.key === 'food' ? 'btn-orange' : ''}`}>{w.cta} <ArrowRight size={18} /></Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Reel({ shots, offset }: { shots: Shot[]; offset: number }) {
  const [i, setI] = useState(0)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (shots.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let t: ReturnType<typeof setInterval>
    const s = setTimeout(() => { setReady(true); t = setInterval(() => { if (!document.hidden) setI((n) => (n + 1) % shots.length) }, 5200) }, 2500 + offset)
    return () => { clearTimeout(s); clearInterval(t) }
  }, [shots.length, offset])
  return shots.map((s, n) => (n === 0 || ready) && (
    <span key={n} className="absolute inset-0 transition-[opacity,scale] duration-[1600ms] ease-sortie" style={{ opacity: n === i ? 1 : 0, scale: n === i ? '1' : '1.12' }}>
      <Photo id={s.id} alt={n === i ? s.name : ''} sizes="(min-width: 1024px) 30vw, 48vw" priority={n === 0} />
    </span>
  ))
}
function Chip({ shot, className, delay }: { shot?: Shot; className: string; delay: number }) {
  if (!shot) return null
  return (
    <span className={`absolute z-20 ${className}`}><span className="entrer block" style={{ '--d': `${delay}ms` } as React.CSSProperties}><span className="flotte block">
      <Link href={shot.href} className="verre-nuit flex items-center gap-3 rounded-full py-2 pl-2 pr-5 text-sm transition-transform duration-300 ease-ressort hover:scale-105 active:scale-95">
        <span className="relative h-10 w-10 overflow-hidden rounded-full"><Photo id={shot.id} alt="" sizes="40px" /></span>
        <span className="leading-tight"><b className="block">{shot.name}</b><span className="prix text-orange">{fcfa(shot.price)}</span></span>
      </Link></span></span></span>
  )
}
/** Fils de tissage qui se tendent derrière le titre. */
function Fils() {
  return (
    <svg aria-hidden viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 -z-10 h-full w-full text-creme opacity-[0.13]" fill="none" stroke="currentColor" strokeWidth="1.500">
      {Array.from({ length: 9 }, (_, i) => (
        <m.path key={i} d={`M-40 ${120 + i * 26}C240 ${20 + i * 34} 420 ${380 + i * 10} 700 ${230 + i * 22}S1100 ${60 + i * 40} 1260 ${200 + i * 30}`} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.4, delay: 0.2 + i * 0.07, ease: [0.16, 1, 0.3, 1] }} />
      ))}
    </svg>
  )
}
