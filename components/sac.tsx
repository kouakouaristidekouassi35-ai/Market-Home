import Image from 'next/image'
import { getMarche } from '@/lib/catalog'

/** Le logo devenu sac : le dos, les vraies photos qui en sortent, puis l'avant en cuir. Position et largeur en % du sac. */
const CALQUES: [string, number, number, number, number, number][] = [
  ['dos', 2.81, 45.37, 90.21, 802, 223], ['ananas', 52.98, 0, 47.02, 418, 648], ['lait', 16.2, 4.32, 22.05, 196, 574], ['plantain', 0, 15.59, 77.28, 687, 411],
  ['avocat', 28.57, 27.4, 41.62, 370, 247], ['mangue', 47.36, 24.76, 28.01, 249, 390], ['tomate', 14.06, 31.89, 36.9, 328, 282], ['avant', 0.34, 21.15, 93.14, 828, 895],
]
/** Les plats à la place des courses, quand le site ne présente que les restaurants. */
const REPAS: typeof CALQUES = [
  CALQUES[0], ['objets/brochettes', 62, 4, 30, 270, 500], ['objets/bissap', 13, 6, 21, 209, 499], ['objets/pizza', 26, 20, 46, 500, 332],
  ['objets/poulet-riz', 1, 27, 50, 500, 428], ['objets/alloco', 58, 32, 37, 499, 402], ['objets/burger', 35, 33, 36, 499, 315], CALQUES[CALQUES.length - 1],
]
export async function Sac({ className = '', children }: { className?: string; children?: React.ReactNode }) {
  const calques = (await getMarche()) ? CALQUES : REPAS
  return (
  <span aria-hidden className={`sac ${className}`}>
    <span className="sac-corps">
      {calques.map(([n, x, y, l, w, h], i) => <Image key={n} src={`/${n.includes('/') ? n : `sac/${n}`}.webp`} alt="" width={w} height={h} loading="eager" sizes={`(min-width: 1024px) ${Math.ceil(l * 0.29)}rem, ${Math.ceil(l / 2)}vw`} className={n === 'dos' || n === 'avant' ? '' : 'sort'} style={{ left: `${x}%`, top: `${y}%`, width: `${l}%`, '--i': i } as React.CSSProperties} />)}
    </span>
    {children}
  </span>
  )
}
