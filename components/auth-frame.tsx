import { Sac } from './sac'
import { Titre } from './ui/bits'
export function AuthFrame({ titre, texte, children }: { titre: string; texte: string; children: React.ReactNode }) {
  return (
    <div data-ton="nuit" data-ciel="market" className="ciel -mb-24 min-h-dvh !rounded-none pb-32 pt-24 sm:pt-36">
      <div className="page grid gap-8 lg:grid-cols-[1fr_30rem] lg:gap-16">
        <div className="relative min-h-44 lg:flex lg:flex-col lg:pt-6"><Sac className="sac-auth" /><Titre className="titre-tete">{titre}</Titre><p className="entrer mt-3 max-w-[56%] text-white/92 lg:max-w-sm lg:text-lg" style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p></div>
        <div className="entrer rounded-[2rem] verre p-5 text-encre shadow-haut sm:p-8" style={{ '--d': '200ms' } as React.CSSProperties}>{children}</div>
      </div>
    </div>
  )
}
