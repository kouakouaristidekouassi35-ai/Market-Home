import Image from 'next/image'
import type { Saison } from '@/lib/saison'

/** La fête en photo. « lumiere » : feux, guirlandes ou lune, fondus dans la scène. « objet » : fleurs, œufs ou craies, posés sur le panneau de verre. */
export const Fete = ({ s, place }: { s: Saison; place: Saison['mode'] }) => s.mode !== place ? null : (
  <span aria-hidden className={place === 'lumiere' ? 'fete-lumiere' : 'fete-objet'}><Image src={`/fetes/${s.photo}.webp`} alt="" {...(place === 'lumiere' ? { fill: true, sizes: '(min-width: 1024px) 60vw, 120vw' } : { width: 700, height: 500, sizes: '(min-width: 1024px) 22rem, 46vw' })} /></span>
)
export const Voeux = ({ s }: { s: Saison }) => <p className="voeux verre-clair">{s.timbre.join(' ')}</p>
