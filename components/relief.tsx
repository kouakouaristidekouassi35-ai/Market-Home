'use client'
import { useEffect } from 'react'

/** Un seul écouteur pour tout le site : inclinaison des cartes, lumière et magnétisme des boutons, onde au toucher. */
export function Relief() {
  useEffect(() => {
    const doux = matchMedia('(prefers-reduced-motion: reduce)')
    let carte: HTMLElement | null = null, bouton: HTMLElement | null = null, raf = 0, ev: PointerEvent | null = null
    const repos = (el: HTMLElement | null) => { el?.classList.remove('vif'); for (const k of ['--rx', '--ry', '--tx', '--ty']) el?.style.removeProperty(k) }
    const suivre = () => {
      raf = 0
      const t = ev?.target
      const c = t instanceof Element ? t.closest<HTMLElement>('.relief') : null, b = t instanceof Element ? t.closest<HTMLElement>('.btn, .rond, .plus') : null
      if (c !== carte) { repos(carte); carte = c }
      if (b !== bouton) { repos(bouton); bouton = b }
      if (c && ev) {
        const r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height, f = Math.min(9, 2600 / r.width)
        c.classList.add('vif')
        c.style.cssText += `;--rx:${((0.5 - y) * f).toFixed(2)}deg;--ry:${((x - 0.5) * f).toFixed(2)}deg;--mx:${(x * 100).toFixed(1)}%;--my:${(y * 100).toFixed(1)}%`
      }
      if (b && ev) {
        const r = b.getBoundingClientRect(), dx = ev.clientX - r.left - r.width / 2, dy = ev.clientY - r.top - r.height / 2
        b.style.cssText += `;--mx:${(ev.clientX - r.left).toFixed(0)}px;--my:${(ev.clientY - r.top).toFixed(0)}px;--tx:${Math.max(-7, Math.min(7, dx * 0.14)).toFixed(1)}px;--ty:${Math.max(-5, Math.min(5, dy * 0.2)).toFixed(1)}px`
      }
    }
    const bouge = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || doux.matches) return; ev = e; raf ||= requestAnimationFrame(suivre) }
    const sort = () => { repos(carte); repos(bouton); carte = bouton = null }
    const presse = (e: PointerEvent) => {
      const b = e.target instanceof Element ? e.target.closest<HTMLElement>('.btn') : null
      if (!b || doux.matches) return
      const r = b.getBoundingClientRect()
      b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`)
      b.classList.remove('clic'); void b.offsetWidth; b.classList.add('clic')
    }
    addEventListener('pointermove', bouge, { passive: true }); addEventListener('pointerdown', presse, { passive: true }); document.documentElement.addEventListener('pointerleave', sort)
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', bouge); removeEventListener('pointerdown', presse); document.documentElement.removeEventListener('pointerleave', sort) }
  }, [])
  return null
}
