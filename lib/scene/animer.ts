/** Anime la scène d'accueil : étapes au défilement, puis 3D en direct si l'appareil le permet. Renvoie de quoi tout arrêter. */
export function animer(el: HTMLElement) {
  const etape = () => Math.min(3, Math.max(0, -el.getBoundingClientRect().top / (el.offsetHeight / 4)))
  const suivre = () => { const e = String(Math.round(etape())); if (el.dataset.e !== e) el.dataset.e = e }
  suivre(); addEventListener('scroll', suivre, { passive: true })
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
  let force = false; try { force = localStorage.getItem('mh_3d') === '1' } catch { /* stockage fermé */ }
  let fini = false, nettoyer = () => {}
  const fin = () => { fini = true; removeEventListener('scroll', suivre); nettoyer() }
  if (calme) return fin
  const lancer = async () => {
    const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
    if (fini) return
    gsap.registerPlugin(ScrollTrigger)
    const ctx = gsap.context(() => {
      for (const [i, p] of gsap.utils.toArray<HTMLElement>('[data-temps]').entries()) {
        const carte = p.querySelector('[data-carte]')
        if (i) gsap.fromTo(carte, { yPercent: 26, rotateX: -16, opacity: 0, transformPerspective: 1100 }, { yPercent: 0, rotateX: 0, opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: p, start: 'top 78%', end: 'top 18%', scrub: 0.5 } })
        if (i < 3) gsap.fromTo(carte, { y: 0, autoAlpha: 1 }, { y: -70, autoAlpha: 0, immediateRender: false, ease: 'power1.in', scrollTrigger: { trigger: p, start: 'bottom 72%', end: 'bottom 34%', scrub: 0.5 } })
        if (i) gsap.from(p.querySelectorAll('[data-puce]'), { x: 60, rotate: 8, opacity: 0, stagger: 0.15, ease: 'power2.out', scrollTrigger: { trigger: p, start: 'top 45%', end: 'top 5%', scrub: 0.6 } })
      }
    }, el)
    // Défilement adouci à la souris seulement : au doigt, celui du téléphone est déjà le meilleur
    let lenis: { raf: (t: number) => void; on: (e: 'scroll', f: () => void) => void; destroy: () => void } | null = null
    const tic = (t: number) => lenis?.raf(t * 1000)
    if (matchMedia('(pointer: fine)').matches) { const { default: Lenis } = await import('lenis'); if (!fini) { lenis = new Lenis({ lerp: 0.12 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(tic); gsap.ticker.lagSmoothing(0) } }
    nettoyer = () => { ctx.revert(); gsap.ticker.remove(tic); lenis?.destroy() }
    if (fini) return nettoyer()
    const faible = nav.connection?.saveData || (nav.deviceMemory ?? 8) < 3 || (nav.hardwareConcurrency ?? 8) < 4
    if (faible && !force) return
    const canvas = el.querySelector('canvas')!
    const essai = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !force })
    if (!essai) return
    essai.getExtension('WEBGL_lose_context')?.loseContext()
    try {
      const { creer } = await import('@/lib/scene/scene')
      if (fini) return
      const s = creer(canvas, { mobile: innerWidth < 900 })
      el.dataset.prete = ''
      const avance = () => s.aller(etape()), regard = (e: PointerEvent) => { if (e.pointerType === 'mouse') s.regard(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5) }
      let vu = true
      const jouer = () => s.jouer(vu && !document.hidden), io = new IntersectionObserver(([x]) => { vu = x.isIntersecting; jouer() }), ro = new ResizeObserver(() => s.taille())
      avance(); io.observe(el); ro.observe(canvas)
      addEventListener('scroll', avance, { passive: true }); addEventListener('pointermove', regard, { passive: true }); document.addEventListener('visibilitychange', jouer)
      canvas.addEventListener('webglcontextlost', () => { delete el.dataset.prete; s.jouer(false) })
      const avant = nettoyer
      nettoyer = () => { avant(); io.disconnect(); ro.disconnect(); removeEventListener('scroll', avance); removeEventListener('pointermove', regard); document.removeEventListener('visibilitychange', jouer); s.fin() }
    } catch { delete el.dataset.prete /* les images restent en place */ }
  }
  const oisif = 'requestIdleCallback' in window // absent de Safari
  const id = oisif ? requestIdleCallback(lancer, { timeout: 1500 }) : setTimeout(lancer, 400) as unknown as number
  return () => { if (oisif) cancelIdleCallback(id); else clearTimeout(id); fin() }
}
