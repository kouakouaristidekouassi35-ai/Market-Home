import Image from 'next/image'
import { UNIVERS, type Univers } from '@/lib/univers'
import { getSaison } from '@/lib/catalog'
import { Pluie } from './decor'
import { PlaceChip } from './shell'
import { Titre } from './ui/bits'

const CIEL: Record<Univers, string> = {
  market: 'radial-gradient(60% 80% at 76% 45%, #17a06a, transparent), linear-gradient(200deg, #0d6b47, #0b7d50 45%, #0a5f3f)',
  food: 'radial-gradient(60% 80% at 76% 45%, #c2561a, transparent), linear-gradient(200deg, #7a2f0c, #8f3a10 45%, #6a270a)',
  service: 'radial-gradient(60% 80% at 76% 45%, #0f5f44, transparent), linear-gradient(200deg, #07271c, #0a3a2a 45%, #062016)',
}
/** Ouverture de page : la même affiche que l'accueil, aux couleurs du lieu, et la feuille qui remonte dessus. */
export async function Tete({ u, titre, texte, place, images, children }: { u?: Univers; titre: string; texte: string; place?: string | null; images?: string[]; children?: React.ReactNode }) {
  const x = u && UNIVERS[u], saison = await getSaison()
  return (
    <section data-ton="nuit" data-teinte={!u || u === 'food' ? 'feu' : undefined} className="relative isolate overflow-hidden text-white" style={{ background: u ? CIEL[u] : 'radial-gradient(60% 80% at 76% 45%, #cf4a00, transparent), linear-gradient(200deg, #9c3300, #b03a00 45%, #862b00)' }}>
      {saison && <Pluie s={saison} n={12} />}
      {u === 'service' && <span aria-hidden className="trame absolute inset-0 -z-10" />}
      <div className="page grid items-center relative z-10 gap-x-8 pb-14 pt-24 sm:pt-32 md:min-h-[29rem] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:pb-18">
        <div className="relative z-10">
          {x && <p className="entrer font-titre text-lg font-extrabold tracking-tight" style={{ color: u === 'food' ? '#ffd9a3' : '#bff0d3' }}>{x.name}</p>}
          <Titre className="choc mt-2 max-w-[14ch] text-[clamp(2.9rem,12.5vw,4.6rem)] md:text-[clamp(3.6rem,6.2vw,6.6rem)]">{titre}</Titre>
          <p className={`entrer mt-5 max-w-md text-lg text-white/90`} style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p>
          <div className="entrer mt-5 flex flex-wrap gap-2.5" style={{ '--d': '420ms' } as React.CSSProperties}>{place !== undefined && <PlaceChip label={place} dark />}{children}</div>
        </div>
        <div aria-hidden className="relative order-first -mb-3 h-44 sm:h-60 md:order-none md:mb-0 md:h-[25rem]">
          {u === 'food' && <Vapeur />}
          {(images ?? [x!.image]).map((src, i, a) => (
            <span key={src} className="entrer absolute inset-y-0" style={{ '--d': `${200 + i * 140}ms`, left: `${(i * 100) / a.length}%`, width: `${100 / a.length}%` } as React.CSSProperties}>
              <span className="flotte absolute inset-0" style={{ '--d': `${i * -2600}ms` } as React.CSSProperties}><Image src={src} alt="" fill preload={!i} sizes="(min-width: 768px) 46vw, 80vw" className="object-contain object-center drop-shadow-[0_30px_30px_rgb(6_32_22/.28)] md:object-right" /></span>
            </span>
          ))}
        </div>
      </div>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-7 rounded-t-[2rem] bg-(--sol) md:h-10 md:rounded-t-[3rem]" />
    </section>
  )
}
function Vapeur() {
  return <span className="absolute left-1/2 top-0 z-10 h-2/3 w-1/2 -translate-x-1/2">{[0, 1, 2].map((i) => <span key={i} className="vapeur" style={{ left: `${22 + i * 24}%`, animationDelay: `${i * -1.7}s` }} />)}</span>
}
