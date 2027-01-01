import type { Orn, Saison } from '@/lib/saison'

const P = (i: number, t: string[]) => t[i % t.length]
/** Petits objets de fête, dessinés ici : aucun fichier à charger. c = couleur principale, d = couleur d'appui. */
function forme(k: Orn, c: string, d: string) {
  switch (k) {
    case 'etoile': return <><path d="m20 3 5 11.200 12.200 1.300-9.100 8.200 2.600 12L20 29.600 9.300 35.700l2.600-12-9.100-8.200L15 14.200z" fill={c} /><path d="m20 3 5 11.200L20 21z" fill="#fff" opacity=".45" /></>
    case 'boule': return <><rect x="16" y="3" width="8" height="6" rx="2" fill="#f6e3ab" /><circle cx="20" cy="23" r="14.500" fill={c} /><path d="M6 20c6 5 22 5 28 0v6c-6 5-22 5-28 0z" fill={d} opacity=".75" /><ellipse cx="14.500" cy="16" rx="4.500" ry="3" fill="#fff" opacity=".7" transform="rotate(-35 14.5 16)" /></>
    case 'ampoule': return <><rect x="15.500" y="2" width="9" height="9" rx="2" fill="#0b3f2d" /><path d="M20 10c8 5 9.500 11 9.500 15.500A9.500 9.500 0 0 1 20 36a9.500 9.500 0 0 1-9.500-10.500C10.500 21 12 15 20 10z" fill={c} /><ellipse cx="16" cy="22" rx="2.400" ry="5" fill="#fff" opacity=".65" transform="rotate(14 16 22)" /></>
    case 'coeur': return <><path d="M20 35C8 26 4 20 4 13.500A8.500 8.500 0 0 1 20 10a8.500 8.500 0 0 1 16 3.500C36 20 32 26 20 35z" fill={c} /><ellipse cx="12" cy="13" rx="3.600" ry="2.500" fill="#fff" opacity=".65" transform="rotate(-35 12 13)" /></>
    case 'fleur': return <>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="20" cy="10.500" rx="6.800" ry="8.500" fill={c} transform={`rotate(${a} 20 20)`} />)}<circle cx="20" cy="20" r="5.500" fill={d} /></>
    case 'lanterne': return <><path d="M14 8h12l3 6H11z" fill={d} /><path d="M11 14h18l2.500 13L26 34H14l-5.500-7z" fill={c} /><path d="M15 16h10l1.500 11-3 4.500h-7l-3-4.500z" fill="#fffbe6" opacity=".9" /><path d="M20 15v17" stroke={d} strokeWidth="1.600" /><circle cx="20" cy="5" r="2.600" fill="none" stroke={d} strokeWidth="1.800" /></>
    case 'croissant': return <path d="M27 4.500A16 16 0 1 0 35.500 28 13 13 0 1 1 27 4.500z" fill={c} />
    case 'oeuf': return <><path d="M20 3c8 0 13 11 13 19.500A13 13 0 0 1 20 37 13 13 0 0 1 7 22.500C7 14 12 3 20 3z" fill={c} /><path d="m7.500 20 4.200-4 4.200 4 4.200-4 4.200 4 4.200-4 4 4v5l-4-4-4.200 4-4.200-4-4.200 4-4.200-4-4.200 4z" fill={d} /><ellipse cx="15" cy="10.500" rx="2" ry="3.600" fill="#fff" opacity=".65" transform="rotate(24 15 10.500)" /></>
    case 'fanion': return <><path d="M5 2h30L20 37z" fill={c} /><path d="M5 2h15v35z" fill="#fff" opacity=".18" /></>
    case 'crayon': return <g transform="rotate(18 20 20)"><rect x="15" y="2" width="10" height="5" rx="2" fill="#ff9ec4" /><path d="M15 7h10v20H15z" fill={c} /><path d="M18.500 7h3v20h-3z" fill="#fff" opacity=".35" /><path d="m15 27 5 11 5-11z" fill="#ffe7c2" /><path d="m18.200 34 1.800 4 1.800-4z" fill="#15211b" /></g>
    case 'avion': return <><path d="M3 19 37 4 26 35l-8-11z" fill="#fff" /><path d="M37 4 18 24l-1 10 4.500-6z" fill={c} opacity=".8" /></>
    case 'flocon': return <g stroke="#fff" strokeWidth="2.600" strokeLinecap="round" fill="none">{[0, 60, 120].map((a) => <path key={a} d="M20 4v32M15 8l5 5 5-5M15 32l5-5 5 5" transform={`rotate(${a} 20 20)`} />)}</g>
    case 'confetti': return <rect x="13" y="6" width="13" height="26" rx="3" fill={c} />
    case 'petale': return <path d="M20 4c10 8 12 20 0 32C8 24 10 12 20 4z" fill={c} opacity=".92" />
    case 'feu': return <g strokeWidth="2" strokeLinecap="round">{Array.from({ length: 12 }, (_, a) => <path key={a} d="M20 13V3" stroke={a % 2 ? c : d} transform={`rotate(${a * 30} 20 20)`} />)}</g>
  }
}
const Dessin = ({ k, i, t }: { k: Orn; i: number; t: string[] }) => <svg viewBox="0 0 40 40" aria-hidden>{forme(k, P(i, t), P(i + 1, t))}</svg>

/** Suspendue sous l'en-tête, en haut de chaque page ; elle s'efface dès que l'on descend. */
export function Guirlande({ s }: { s: Saison }) {
  const n = 22, serre = s.guirlande[0] === 'fanion'
  return (
    <div className="guirlande" aria-hidden data-serre={serre || undefined}>
      <svg className="fil" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 0Q12.500 12 25 0Q37.500 12 50 0Q62.500 12 75 0Q87.500 12 100 0" fill="none" stroke="currentColor" strokeWidth="1.200" vectorEffect="non-scaling-stroke" /></svg>
      {Array.from({ length: n }, (_, i) => {
        const x = (i + 0.5) / n, f = (x * 4) % 1
        return <span key={i} style={{ left: `${x * 100}%`, '--y': (4 * f * (1 - f)).toFixed(3), '--i': i } as React.CSSProperties}><Dessin k={P(i, s.guirlande) as Orn} i={i} t={s.teintes} /></span>
      })}
    </div>
  )
}
/** Ce qui tombe ou scintille derrière le titre. Trois passages, puis la scène se calme. */
export function Pluie({ s, n = 20 }: { s: Saison; n?: number }) {
  return (
    <div className="pluie" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const k = P(i, s.pluie) as Orn, feu = k === 'feu', astre = k === 'etoile'
        return <span key={i} className={feu ? 'eclat' : astre ? 'scintille' : 'tombe'} style={{ '--x': `${(i * 61.8 + 7) % 100}%`, '--haut': `${6 + ((i * 37) % 52)}%`, '--t': `${feu ? 5 : astre ? 1.1 + (i % 3) * 0.4 : 0.75 + ((i * 7) % 5) * 0.16}rem`, '--dur': `${9 + ((i * 5) % 7)}s`, '--d': `${(i * 1.7) % 11}s`, '--r': `${(i * 83) % 360}deg` } as React.CSSProperties}><Dessin k={k} i={i} t={s.teintes} /></span>
      })}
    </div>
  )
}
/** Le timbre de la fête, posé de travers sur le visuel. */
export const Timbre = ({ s }: { s: Saison }) => (
  <p className="timbre"><span className="timbre-orn" aria-hidden><Dessin k={s.guirlande[0] === 'fanion' ? 'fleur' : s.guirlande[0]} i={0} t={s.teintes} /></span><span>{s.timbre[0]}</span> <b>{s.timbre[1]}</b></p>
)
