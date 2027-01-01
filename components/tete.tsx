import Image from 'next/image'
import { getSaison } from '@/lib/catalog'
import { UNIVERS, type Univers } from '@/lib/univers'
import { Fete } from './fete'
import { Sac } from './sac'
import { PlaceChip } from './shell'
import { Titre } from './ui/bits'

/** Ouverture de page : la couleur de l'univers, le titre, et la photo détourée du rayon. Sans photo, le sac de la marque. */
export async function Tete({ u, titre, texte, place, objet, children }: { u?: Univers; titre: string; texte: string; place?: string | null; objet?: string; children?: React.ReactNode }) {
  const saison = await getSaison()
  return (
    <section data-ton="nuit" data-ciel={u ?? 'market'} className="ciel ciel-page">
      {saison && <Fete s={saison} place="lumiere" />}
      <div className="page relative flex min-h-[21.5rem] flex-col pb-8 pt-24 md:min-h-[27rem] md:justify-center md:pb-14 md:pt-28">
        {objet ? <span aria-hidden className="objet-tete"><Image src={`/${objet}.webp`} alt="" fill preload sizes="(min-width: 768px) 26rem, 45vw" /></span> : <Sac className="sac-tete" />}
        {u && <p className="entrer text-[0.95rem] font-bold">{UNIVERS[u].name}</p>}
        <Titre className="titre-tete">{titre}</Titre>
        <p className="entrer mt-3 max-w-[56%] text-white/92 md:max-w-sm md:text-lg" style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p>
        <div className="entrer mt-auto flex flex-wrap gap-2.5 pt-5 empty:hidden md:mt-0" style={{ '--d': '420ms' } as React.CSSProperties}>{place !== undefined && <PlaceChip label={place} dark />}{children}</div>
      </div>
    </section>
  )
}
