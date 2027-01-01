'use client'
import { useEffect, useRef, useState } from 'react'
import { UNIVERS, type Univers } from '@/lib/univers'

const ORDRE = Object.keys(UNIVERS) as Univers[]
let dernier: Univers = 'market' // retrouvé quand on revient à l'accueil sans recharger la page

/** Les trois univers sur un seul écran : l'onglet, les points ou un glissement changent l'affiche et la feuille posée dessus. */
export function Vitrine({ accueil, decor, ...panneaux }: Record<Univers, React.ReactNode> & { accueil: React.ReactNode; decor?: React.ReactNode }) {
  const [{ u, sens }, setU] = useState({ u: dernier, sens: 1 })
  useEffect(() => { dernier = u }, [u])
  // Une fois la page posée, les photos des deux autres univers arrivent : au changement, rien ne manque
  useEffect(() => {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    const t = setTimeout(() => document.querySelectorAll<HTMLImageElement>('[role=tabpanel] img[loading=lazy]').forEach((im) => { im.loading = 'eager' }), 1200)
    return () => clearTimeout(t)
  }, [])
  const x0 = useRef<[number, number] | null>(null), tabs = useRef<HTMLDivElement>(null)
  const i = ORDRE.indexOf(u)
  const va = (n: number, focus?: boolean) => {
    const k = ORDRE[(n + 3) % 3]
    if (k === u) return
    setU({ u: k, sens: n > i ? 1 : -1 })
    if (focus) tabs.current?.querySelectorAll('button')[(n + 3) % 3].focus()
  }
  return (
    <div className="affiche" data-ton="nuit" data-vue={u} style={{ '--sens': sens, '--n': i } as React.CSSProperties}>
      <div className="ciels" aria-hidden>{ORDRE.map((k) => <span key={k} data-ciel={k} data-on={k === u || undefined} />)}{decor}</div>
      <div className="page relative z-10 pt-27 sm:pt-32">
        {accueil}
        <div ref={tabs} role="tablist" aria-label="Choisir un univers" className="onglets mt-3.5 lg:mx-auto lg:max-w-2xl"
          onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); va(i + d, true) } }}>
          {ORDRE.map((k, n) => <button key={k} type="button" role="tab" id={`o-${k}`} aria-controls={`v-${k}`} aria-selected={k === u} tabIndex={k === u ? 0 : -1} onClick={() => va(n)}>{UNIVERS[k].name}</button>)}
        </div>
      </div>
      <div onTouchStart={(e) => { x0.current = e.target instanceof Element && e.target.closest('.scene') ? [e.touches[0].clientX, e.touches[0].clientY] : null }}
        onTouchEnd={(e) => {
          if (!x0.current) return
          const dx = e.changedTouches[0].clientX - x0.current[0], dy = e.changedTouches[0].clientY - x0.current[1]
          x0.current = null
          if (Math.abs(dx) > 45 && Math.abs(dx) > 1.6 * Math.abs(dy) && ORDRE[i - Math.sign(dx)]) va(i - Math.sign(dx))
        }}>
        {ORDRE.map((k) => <div key={k} id={`v-${k}`} role="tabpanel" aria-labelledby={`o-${k}`} hidden={k !== u}>{panneaux[k]}</div>)}
      </div>
    </div>
  )
}
