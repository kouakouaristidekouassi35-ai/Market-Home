/** Logo existant de Market Home, redessiné : un sac dont les deux anses forment un M. */
export const BAG = 'M76 182C40 182 26 205 21 236L1 388C-5 445 25 484 82 484H454C511 484 541 445 535 388L515 236C510 205 496 182 460 182Z'
export const HANDLES = 'M86.5 190V104.5A104.5 104.5 0 0 1 267.75 34A104.5 104.5 0 0 1 449.5 104.5V190ZM144.5 182V104.5A46.5 46.5 0 0 1 237.5 104.5V182ZM298.5 182V104.5A46.5 46.5 0 0 1 391.5 104.5V182Z'
export function Mark({ className = 'h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 536 484" className={className} fill="currentColor" aria-hidden>
      <path d={HANDLES} fillRule="evenodd" /><path d={BAG} />
    </svg>
  )
}
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark className="h-7 w-auto shrink-0" />
      <span className="font-titre text-[1.12rem] font-extrabold leading-none tracking-[-0.045em] whitespace-nowrap">Market Home</span>
    </span>
  )
}
