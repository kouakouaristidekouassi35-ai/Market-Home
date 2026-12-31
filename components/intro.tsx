'use client'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { BAG } from './ui/logo'

const EASE = [0.16, 1, 0.3, 1] as const
/** Ouverture de marque : 1,9 s, une seule fois par appareil, interrompue au premier toucher. */
export function Intro() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    if (!root.dataset.intro) return // décidé avant le premier affichage par INTRO_SCRIPT
    const show = requestAnimationFrame(() => { setOn(true); requestAnimationFrame(() => delete root.dataset.intro) })
    const end = setTimeout(() => setOn(false), 1900)
    const skip = () => setOn(false)
    addEventListener('pointerdown', skip); addEventListener('keydown', skip); addEventListener('wheel', skip, { passive: true })
    return () => { cancelAnimationFrame(show); clearTimeout(end); removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); removeEventListener('wheel', skip) }
  }, [])
  return (
    <AnimatePresence>
      {on && (
        <m.div aria-hidden initial={{ opacity: 1 }} exit={{ clipPath: 'inset(0% 0% 100% 0% round 0px 0px 50% 50%)' }} transition={{ duration: 0.75, ease: [0.7, 0, 0.2, 1] }} style={{ clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0% 0%)' }}
          className="fixed inset-0 z-[100] grid place-content-center justify-items-center gap-7 bg-vert-nuit text-creme">
          <m.svg viewBox="0 0 536 484" className="h-28 overflow-visible sm:h-36" exit={{ y: -60, scale: 1.25 }} transition={{ duration: 0.7 }}>
            {/* Les deux anses se tracent, puis le sac se pose */}
            {['M115.500 196V104.500A75.500 75.500 0 0 1 266.500 104.500V196', 'M269.500 196V104.500A75.500 75.500 0 0 1 420.500 104.500V196'].map((d, i) => (
              <m.path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="58" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.65, delay: 0.1 + i * 0.14, ease: EASE }} />
            ))}
            <m.path d={BAG} fill="currentColor" style={{ transformOrigin: '50% 100%' }} initial={{ scaleY: 0, scaleX: 0.7 }} animate={{ scaleY: 1, scaleX: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 17, delay: 0.5 }} />
          </m.svg>
          <div className="flex overflow-hidden font-titre text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
            {[...'Market Home'].map((c, i) => <m.span key={i} className="whitespace-pre" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.6, delay: 0.62 + i * 0.025, ease: EASE }}>{c}</m.span>)}
          </div>
          <m.div className="lisiere lisiere-claire w-72" initial={{ clipPath: 'inset(0 50% 0 50%)' }} animate={{ clipPath: 'inset(0 0% 0 0%)' }} transition={{ duration: 0.8, delay: 0.85, ease: EASE }} />
        </m.div>
      )}
    </AnimatePresence>
  )
}
