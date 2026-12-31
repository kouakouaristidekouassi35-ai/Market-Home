import Image from 'next/image'
import { Titre } from './ui/bits'
export function AuthFrame({ titre, texte, children }: { titre: string; texte: string; children: React.ReactNode }) {
  return (
    <div data-ton="nuit" className="relative isolate -mb-24 min-h-dvh overflow-hidden bg-[radial-gradient(70%_70%_at_20%_60%,#1c8259,#0a3d2a_55%,#051c13)] pb-32 pt-28 text-creme sm:pt-36">
      <Image src="/scene/ensemble.webp" alt="" width={1000} height={692} sizes="(min-width: 1024px) 44vw, 1px" className="flotte absolute bottom-[4%] left-[2%] -z-10 hidden h-auto w-[44%] max-w-2xl lg:block" />
      <div className="page grid gap-8 lg:grid-cols-[1fr_30rem] lg:gap-16">
        <div className="lg:pt-10"><Titre className="text-[clamp(2.3rem,6vw,4.6rem)]">{titre}</Titre><p className="entrer mt-4 max-w-md text-lg text-creme/85" style={{ '--d': '300ms' } as React.CSSProperties}>{texte}</p></div>
        <div className="entrer rounded-[2rem] verre p-5 text-encre shadow-haut sm:p-8" style={{ '--d': '200ms' } as React.CSSProperties}>{children}</div>
      </div>
    </div>
  )
}
