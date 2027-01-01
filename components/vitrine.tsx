'use client'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { UNIVERS, type Univers } from '@/lib/univers'
import { Titre } from './ui/bits'

const ORDRE = Object.keys(UNIVERS) as Univers[]
const SCENES: Record<Univers, { titre: string; phrase: string; action: string }> = {
  market: { titre: 'Le vrai marché', phrase: 'Le frais, livré chez vous.', action: 'Faire mes courses' },
  food: { titre: 'Le goût braisé', phrase: 'Chaud, prêt, à votre porte.', action: 'Voir la carte' },
  service: { titre: 'Votre vitrine', phrase: 'Votre commerce, en ligne.', action: 'Voir les services' },
}
let dernier: Univers = 'market' // retrouvé quand on revient à l'accueil sans recharger la page

/** Une photo plein écran par univers : le titre passe entre le décor et la personne, le panneau de verre choisit la scène. */
export function Vitrine({ lumiere, objet, voeux, ...panneaux }: Record<Univers, React.ReactNode> & { lumiere?: React.ReactNode; objet?: React.ReactNode; voeux?: React.ReactNode }) {
  const [u, setU] = useState<Univers>(dernier)
  useEffect(() => { dernier = u }, [u])
  // Les deux autres photos arrivent une fois la page posée : au changement, rien ne manque
  const [pret, setPret] = useState(false)
  useEffect(() => { const t = setTimeout(() => setPret(true), 1200); return () => clearTimeout(t) }, [])
  const x0 = useRef<[number, number] | null>(null), tabs = useRef<HTMLDivElement>(null), i = ORDRE.indexOf(u)
  const va = (n: number, focus?: boolean) => { const m = (n + 3) % 3; setU(ORDRE[m]); if (focus) tabs.current?.querySelectorAll('button')[m].focus() }
  const photo = (k: Univers, sujet?: boolean) => (k === u || pret) && <Image src={`/photos/${k}${sujet ? '-sujet' : ''}.webp`} alt="" fill preload={k === 'market'} sizes="(min-width: 1024px) 64vw, 70svh" className="cliche" />
  return (
    <>
      <div className="affiche" data-ton="nuit" data-vue={u} onTouchStart={(e) => { x0.current = [e.touches[0].clientX, e.touches[0].clientY] }}
        onTouchEnd={(e) => {
          if (!x0.current) return
          const dx = e.changedTouches[0].clientX - x0.current[0], dy = e.changedTouches[0].clientY - x0.current[1]
          x0.current = null
          if (Math.abs(dx) > 45 && Math.abs(dx) > 1.6 * Math.abs(dy) && ORDRE[i - Math.sign(dx)]) va(i - Math.sign(dx))
        }}>
        {ORDRE.map((k) => <div key={k} aria-hidden className="plan fond-photo" data-k={k} data-on={k === u || undefined}>{photo(k)}</div>)}
        {lumiere}
        <h1 className="sr-only">Market Home</h1>
        <Titre key={u} as="h2" delay={180} className="geant">{SCENES[u].titre}</Titre>
        {ORDRE.map((k) => <div key={k} aria-hidden className="plan sujet" data-k={k} data-on={k === u || undefined}>{photo(k, true)}</div>)}
        <span aria-hidden className="voile" />
        <div className="socle">
          {objet}
          {voeux}
          <div className="verre-clair rounded-[2.1rem] p-4 lg:p-5">
            <div key={u} className="entrer mb-3.5 flex items-center justify-between gap-3">
              <p className="font-titre text-[1.45rem] font-extrabold leading-[1.05] tracking-tight lg:text-[1.9rem]">{SCENES[u].phrase}</p>
              <Link href={UNIVERS[u].href} data-univers={u} aria-label={SCENES[u].action} className="fleche"><ArrowRight size={22} /></Link>
            </div>
            <div ref={tabs} role="tablist" aria-label="Choisir un univers" className="grid grid-cols-3 gap-2" onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); va(i + d, true) } }}>
              {ORDRE.map((k, n) => <button key={k} type="button" role="tab" id={`o-${k}`} aria-controls={`v-${k}`} aria-selected={k === u} tabIndex={k === u ? 0 : -1} onClick={() => va(n)} className="vignette"><Image src={`/photos/v-${k}.webp`} alt="" fill sizes="(min-width: 1024px) 10rem, 30vw" /><span>{UNIVERS[k].name}</span></button>)}
            </div>
          </div>
        </div>
      </div>
      {ORDRE.map((k) => <div key={k} id={`v-${k}`} role="tabpanel" aria-labelledby={`o-${k}`} hidden={k !== u}>{panneaux[k]}</div>)}
    </>
  )
}
