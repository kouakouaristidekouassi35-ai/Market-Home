import Image from 'next/image'
import { fcfa } from '@/lib/format'

export function Titre({ children, as: T = 'h1', delay = 0, className = '' }: { children: string; as?: 'h1' | 'h2'; delay?: number; className?: string }) {
  return (
    <T className={className} aria-label={children}>
      {children.split(' ').map((w, i) => (
        <span key={i} aria-hidden><span className="mot" style={{ '--i': i, '--d': `${delay}ms` } as React.CSSProperties}><span>{w}</span></span>{' '}</span>
      ))}
    </T>
  )
}
export function Prix({ price, base, percent, prefix, size = 'text-lg', dark = false }: { price: number; base: number; percent: number | null; prefix?: string; size?: string; dark?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`prix ${size}`}>{prefix && <span className="mr-1 text-[0.72em] font-medium">{prefix}</span>}{fcfa(price)}</span>
      {percent != null && base > price && (
        <span className={`prix text-[0.85rem] font-medium ${dark ? 'text-creme/75' : 'text-gris'}`}><span className="sr-only">au lieu de </span><span className="barre">{fcfa(base)}</span></span>
      )}
    </span>
  )
}
export const Promo = ({ percent }: { percent: number }) => <span className="etiquette prix bg-orange text-[#2b1203]">−{percent} %</span>
export const Demo = () => <span className="etiquette bg-white/90 text-encre shadow-sm" title="Article fictif du catalogue de démonstration">Démo</span>
export function Vide({ titre, children, action }: { titre: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="surface mx-auto grid max-w-xl text-encre justify-items-center gap-4 px-6 py-14 text-center">
      <Image src="/photos/sac.webp" alt="" width={600} height={600} sizes="144px" className="h-36 w-36 rounded-full object-cover shadow-pose" />
      <h2 className="text-2xl text-vert">{titre}</h2>
      {children && <div className="text-gris">{children}</div>}
      {action}
    </div>
  )
}
export function Note({ value, count }: { value: number | null; count: number }) {
  if (!count || value == null) return <span className="text-sm text-gris">Pas encore d’avis</span>
  return <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><svg viewBox="0 0 20 20" className="h-4 fill-orange" aria-hidden><path d="m10 1.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 14.9l-5.2 2.8 1-5.9L1.500 7.700l5.900-.8z" /></svg><span className="prix">{value.toLocaleString('fr-FR')}</span><span className="font-normal text-gris">({count} avis)</span></span>
}
export const Ouvert = ({ open }: { open: boolean }) => (
  <span className={`etiquette ${open ? 'bg-emeraude text-white' : 'bg-white/92 text-encre'}`}><span className={`h-1.5 w-1.5 rounded-full ${open ? 'bg-lueur' : 'bg-gris'}`} />{open ? 'Ouvert' : 'Fermé'}</span>
)
