'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { UNIVERS, universOf, type Univers } from '@/lib/univers'

/** Passage d'un univers à l'autre : sa lumière s'ouvre depuis le doigt, puis s'efface dès que la page est prête. */
export function Passage() {
  const path = usePathname()
  const [vers, setVers] = useState<{ u: Univers; x: number; y: number; de: string } | null>(null)
  if (vers && vers.de !== path) setVers(null)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const f = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const a = e.target instanceof Element ? e.target.closest('a') : null
      if (!a || a.target || a.origin !== location.origin) return
      const u = universOf(a.pathname)
      if (!u || u === universOf(location.pathname)) return
      setVers({ u, x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2, de: location.pathname })
      clearTimeout(t); t = setTimeout(() => setVers(null), 2500)
    }
    addEventListener('click', f, true)
    return () => { removeEventListener('click', f, true); clearTimeout(t) }
  }, [])
  const u = vers && UNIVERS[vers.u]
  return (
    <AnimatePresence>
      {vers && u && (
        <m.div aria-hidden className="pointer-events-none fixed inset-0 z-[95] grid place-content-center justify-items-center gap-4 text-white" style={{ background: u.ciel }}
          initial={{ clipPath: `circle(0% at ${vers.x}px ${vers.y}px)` }} animate={{ clipPath: `circle(150% at ${vers.x}px ${vers.y}px)` }} exit={{ opacity: 0, scale: 1.06 }} transition={{ duration: 0.55, ease: [0.5, 0, 0.1, 1] }}>
          <m.span initial={{ scale: 0.6, rotate: -14, y: 40 }} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 20 }}><Image src={u.image} alt="" width={u.w} height={u.h} sizes="320px" className="h-auto w-56 sm:w-72" /></m.span>
          <span className="font-titre text-3xl font-extrabold tracking-tight">{u.name}</span>
        </m.div>
      )}
    </AnimatePresence>
  )
}
