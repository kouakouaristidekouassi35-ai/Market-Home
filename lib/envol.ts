import { animate } from 'motion/react'

/** La photo du produit s'envole vers le panier. */
export function fly(from: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const img = from.closest('[data-envol]')?.querySelector<HTMLElement>('[data-photo]')
  const to = [...document.querySelectorAll<HTMLElement>('[data-panier]')].find((e) => e.offsetParent || e.getClientRects().length)
  if (!img || !to) return
  const a = img.getBoundingClientRect(), b = to.getBoundingClientRect(), size = Math.min(a.width, 160)
  const ghost = document.createElement('div')
  ghost.setAttribute('aria-hidden', 'true')
  const pic = img.querySelector('img')
  Object.assign(ghost.style, { position: 'fixed', zIndex: '90', left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px`, borderRadius: '28px',
    background: pic ? `center/cover url("${pic.currentSrc}")` : 'var(--color-orange)', pointerEvents: 'none', boxShadow: '0 20px 50px rgb(11 42 29 / .35)' })
  document.body.append(ghost)
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2)
  animate(ghost, { x: [0, dx * 0.35, dx], y: [0, Math.min(dy * 0.4, 0) - 110, dy], scale: [1, 0.72, 0.1], rotateY: [0, 180, 360], rotate: [0, -10, 14] }, { duration: 0.8, ease: [0.4, 0, 0.3, 1] }).then(() => {
    ghost.remove()
    to.classList.remove('bat'); void to.offsetWidth; to.classList.add('bat')
  })
}
