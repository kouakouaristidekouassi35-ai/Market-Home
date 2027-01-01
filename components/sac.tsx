import Image from 'next/image'

/** Le logo devenu sac : le dos, les vraies photos qui en sortent, puis l'avant en cuir. Position et largeur en % du sac. */
const CALQUES: [string, number, number, number, number, number][] = [
  ['dos', 2.81, 45.37, 90.21, 802, 223], ['ananas', 52.98, 0, 47.02, 418, 648], ['lait', 16.2, 4.32, 22.05, 196, 574], ['plantain', 0, 15.59, 77.28, 687, 411],
  ['avocat', 28.57, 27.4, 41.62, 370, 247], ['mangue', 47.36, 24.76, 28.01, 249, 390], ['tomate', 14.06, 31.89, 36.9, 328, 282], ['avant', 0.34, 21.15, 93.14, 828, 895],
]
export const Sac = ({ className = '', children }: { className?: string; children?: React.ReactNode }) => (
  <span aria-hidden className={`sac ${className}`}>
    <span className="sac-corps">
      {CALQUES.map(([n, x, y, l, w, h], i) => <Image key={n} src={`/sac/${n}.webp`} alt="" width={w} height={h} loading="eager" sizes={`(min-width: 1024px) ${Math.ceil(l * 0.29)}rem, ${Math.ceil(l / 2)}vw`} className={n === 'dos' || n === 'avant' ? '' : 'sort'} style={{ left: `${x}%`, top: `${y}%`, width: `${l}%`, '--i': i } as React.CSSProperties} />)}
    </span>
    {children}
  </span>
)
