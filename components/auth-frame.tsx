import { Mark } from './ui/logo'
import { Titre } from './ui/bits'
export function AuthFrame({ titre, texte, children }: { titre: string; texte: string; children: React.ReactNode }) {
  return (
    <div data-ton="nuit" className="relative isolate -mb-24 min-h-dvh overflow-hidden bg-vert pb-32 pt-28 text-creme sm:pt-36">
      <Mark className="flotte absolute -bottom-24 -left-24 -z-10 h-[34rem] text-vert-2" />
      <div className="page grid gap-8 lg:grid-cols-2 lg:gap-16">
        <div className="lg:pt-10"><Titre className="text-[clamp(2.3rem,6vw,4.6rem)]">{titre}</Titre><p className="entrer mt-4 max-w-md text-lg text-creme/85" style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p></div>
        <div className="entrer rounded-[2rem] bg-creme-2 p-5 text-encre shadow-haut sm:p-8" style={{ '--d': '200ms' } as React.CSSProperties}>{children}</div>
      </div>
    </div>
  )
}
