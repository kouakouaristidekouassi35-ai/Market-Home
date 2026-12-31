import Image from 'next/image'
import { UNIVERS, type Univers } from '@/lib/univers'
import { PlaceChip } from './shell'
import { Titre } from './ui/bits'

/** Ouverture de page. Market Place en plein jour, Mark Food à la braise, Service de nuit. */
export function Tete({ u, titre, texte, place, images, children }: { u?: Univers; titre: string; texte: string; place?: string | null; images?: string[]; children?: React.ReactNode }) {
  const x = u && UNIVERS[u], clair = u === 'market' || !u
  return (
    <section data-ton={clair ? undefined : 'nuit'} className={`relative isolate overflow-hidden rounded-b-[2.5rem] sm:rounded-b-[3.5rem] ${clair ? 'text-vert' : 'text-white'}`}
      style={{ background: u === 'market' ? 'radial-gradient(60% 90% at 78% 45%, #fff 0%, #cdf3da 45%, #e9f5e6 100%)' : u ? x!.ciel : 'radial-gradient(60% 90% at 78% 45%, #fff 0%, #ffe6bf 50%, #e6f4e2 100%)' }}>
      {u === 'service' && <span aria-hidden className="trame absolute inset-0 -z-10" />}
      <div className="page grid items-center gap-x-8 pb-8 pt-22 sm:pt-28 md:min-h-[29rem] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:pb-10">
        <div className="relative z-10">
          {x && <p className="entrer font-titre text-lg font-semibold tracking-tight" style={clair ? { color: '#0c7a50' } : { color: u === 'food' ? '#ffc46b' : '#7dffc4' }}>{x.name}</p>}
          <Titre className="mt-1.5 max-w-[13ch] text-[clamp(2.5rem,9.5vw,3.6rem)] md:text-[clamp(3.2rem,5.6vw,6rem)]">{titre}</Titre>
          <p className={`entrer mt-4 max-w-md text-lg ${clair ? 'text-encre/80' : 'text-white/85'}`} style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p>
          <div className="entrer mt-5 flex flex-wrap gap-2.5" style={{ '--d': '420ms' } as React.CSSProperties}>{place !== undefined && <PlaceChip label={place} dark={!clair} />}{children}</div>
        </div>
        <div aria-hidden className="relative order-first -mb-3 h-44 sm:h-60 md:order-none md:mb-0 md:h-[25rem]">
          <span className="halo inset-[-12%] opacity-60" />
          {u === 'food' && <Vapeur />}
          {(images ?? [x!.image]).map((src, i, a) => (
            <span key={src} className="entrer absolute inset-y-0" style={{ '--d': `${200 + i * 140}ms`, left: `${(i * 100) / a.length}%`, width: `${100 / a.length}%` } as React.CSSProperties}>
              <span className="flotte absolute inset-0" style={{ '--d': `${i * -2600}ms` } as React.CSSProperties}><Image src={src} alt="" fill preload={!i} sizes="(min-width: 768px) 46vw, 80vw" className="object-contain object-center drop-shadow-[0_30px_30px_rgb(6_32_22/.28)] md:object-right" /></span>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
function Vapeur() {
  return <span className="absolute left-1/2 top-0 z-10 h-2/3 w-1/2 -translate-x-1/2">{[0, 1, 2].map((i) => <span key={i} className="vapeur" style={{ left: `${22 + i * 24}%`, animationDelay: `${i * -1.7}s` }} />)}</span>
}
