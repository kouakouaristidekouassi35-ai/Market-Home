import Image from 'next/image'
import { getSaison } from '@/lib/catalog'
import { UNIVERS, type Univers } from '@/lib/univers'
import { Fete } from './fete'
import { PlaceChip } from './shell'
import { Titre } from './ui/bits'

/** Ouverture de page : une vraie photo du lieu, le titre en grand, et la feuille qui remonte dessus. */
export async function Tete({ u, titre, texte, place, photo, children }: { u?: Univers; titre: string; texte: string; place?: string | null; photo: string; children?: React.ReactNode }) {
  const saison = await getSaison()
  return (
    <section data-ton="nuit" className="tete-photo">
      <Image src={`/photos/${photo}.webp`} alt="" fill preload sizes="100vw" className="cliche-tete" />
      {saison && <Fete s={saison} place="lumiere" />}
      <span aria-hidden className="voile-tete" />
      <div className="page relative z-10 pb-15 pt-64 sm:pt-52 md:pb-20">
        {u && <p className="entrer text-[0.95rem] font-bold">{UNIVERS[u].name}</p>}
        <Titre className="geant-tete">{titre}</Titre>
        <p className="entrer mt-4 max-w-md text-lg text-white/92" style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p>
        <div className="entrer mt-5 flex flex-wrap gap-2.5 empty:hidden" style={{ '--d': '420ms' } as React.CSSProperties}>{place !== undefined && <PlaceChip label={place} dark />}{children}</div>
      </div>
      <span aria-hidden className="absolute inset-x-0 bottom-0 z-10 h-7 rounded-t-[2rem] bg-(--sol) md:h-10 md:rounded-t-[3rem]" />
    </section>
  )
}
