'use client'
import { useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { fcfa } from '@/lib/format'
import { UNIVERS } from '@/lib/univers'
import { Titre } from './ui/bits'
import { Photo } from './ui/photo'

export type Shot = { id: string | null; name: string; price: number | null; href: string }
const { market, food, service } = UNIVERS
const CIEL = ['radial-gradient(85% 75% at 72% 42%, #1c8259 0%, #0c4631 42%, #051c13 100%)', market.ciel, food.ciel, service.ciel]
const RENDUS = [['/scene/ensemble.webp', 1000, 692], ['/scene/market.webp', market.w, market.h], ['/scene/food.webp', food.w, food.h], ['/scene/service.webp', service.w, service.h]] as const

/** Une scène fixe, quatre temps : l'ensemble, puis chaque univers vient au premier plan pendant le défilement.
 *  Les images rendues d'avance s'affichent tout de suite ; la 3D en direct les remplace si l'appareil le permet. */
export function Hero({ shots }: { shots: Record<'market' | 'food' | 'service', Shot[]> }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current!, etape = () => Math.min(3, Math.max(0, -el.getBoundingClientRect().top / (el.offsetHeight / 4)))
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
  }, [])
  return (
    <section ref={ref} data-ton="nuit" data-e="0" className="scene">
      <div className="scene-fond" aria-hidden>
        {CIEL.map((b, i) => <div key={i} className="ciel" style={{ background: b }}>{i === 3 && <span className="trame absolute inset-0" />}</div>)}
        {RENDUS.map(([src, w, h], i) => <Image key={src} src={src} alt="" width={w} height={h} preload={!i} loading={i ? 'lazy' : undefined} sizes="(min-width: 900px) 52vw, 92vw" className="scene-image left-[4%] top-[13%] h-auto max-h-[43vh] w-[92%] object-contain min-[900px]:left-auto min-[900px]:right-[2%] min-[900px]:top-[16%] min-[900px]:max-h-[70vh] min-[900px]:w-[50%]" />)}
        <canvas />
      </div>
      <div className="scene-textes">
        <div data-temps className="page flex min-h-svh flex-col justify-end pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-24 min-[900px]:justify-center min-[900px]:pb-10">
          <div data-carte className="min-[900px]:max-w-[46%]">
            <Titre className="text-[clamp(2.3rem,10.4vw,3.4rem)] min-[900px]:text-[clamp(3.2rem,5.6vw,6.2rem)]" delay={150}>Tout ce dont vous avez envie, au même endroit.</Titre>
            <p className="entrer mt-4 max-w-lg text-[1.02rem] text-white/88 sm:text-xl" style={{ '--d': '750ms' } as React.CSSProperties}>Boutiques, repas et services numériques, partout en Côte d’Ivoire.</p>
            <ul className="mt-5 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-3">
              {([['market', market], ['food', food], ['service', service]] as const).map(([k, x], i) => (
                <li key={k} className="entrer" style={{ '--d': `${900 + i * 110}ms` } as React.CSSProperties}>
                  <Link href={x.href} data-univers={k} className="verre-nuit relief group flex h-full flex-col items-center rounded-[1.35rem] px-1.5 pb-3 pt-2 text-center sm:items-start sm:px-4 sm:pb-4 sm:text-left">
                    <span className="reflet" /><span className="plan-3 -mt-5 block h-16 sm:-mt-9 sm:h-24"><Image src={x.image} alt="" width={x.w} height={x.h} sizes="140px" className="h-full w-auto object-contain transition duration-500 ease-ressort group-hover:-translate-y-1.5 group-hover:scale-110" /></span>
                    <b className="plan-1 mt-1.5 font-titre text-[0.98rem] font-semibold leading-tight tracking-tight sm:text-xl">{x.name}</b><span className="mt-0.5 hidden text-sm text-white/80 sm:block">{x.short}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Temps x={market} titre={market.baseline} texte="Des vendeurs choisis, des produits du quotidien et des trouvailles ivoiriennes, réunis dans un seul panier." cta="Explorer Market Place" shots={shots.market} />
        <Temps x={food} u="food" titre={food.baseline} texte={'Garba, kedjenou, braisés ou envies d’ailleurs\u00a0: choisissez une table, le livreur s’occupe du reste.'} cta="Découvrir Mark Food" shots={shots.food} />
        <Temps x={service} u="service" titre={service.baseline} texte="Site, boutique en ligne, identité, vidéo : décrivez votre projet, vous recevez une réponse et un devis." cta="Découvrir Service" shots={shots.service} />
      </div>
    </section>
  )
}
function Temps({ x, u, titre, texte, cta, shots }: { x: (typeof UNIVERS)['market']; u?: 'food' | 'service'; titre: string; texte: string; cta: string; shots: Shot[] }) {
  return (
    <div data-temps data-u={u} className="page flex min-h-svh flex-col justify-end pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-24 min-[900px]:justify-center">
      <div data-carte className="verre-nuit rounded-[2rem] p-5 sm:p-8 min-[900px]:max-w-[45%] min-[900px]:p-10">
        <p className="font-titre text-lg font-semibold tracking-tight text-(--vif)">{x.name}</p>
        <h2 className="mt-1.5 text-[clamp(2rem,8.4vw,2.9rem)] min-[900px]:text-[clamp(2.6rem,4.1vw,4.4rem)]">{titre}</h2>
        <p className="mt-3 max-w-md text-white/85 sm:text-lg">{texte}</p>
        <Link href={x.href} className="btn btn-vif mt-5 sm:mt-7">{cta} <ArrowRight size={19} /></Link>
        {shots.length > 0 && <ul className="mt-5 grid grid-cols-2 gap-2 sm:mt-7">{shots.slice(0, 2).map((s) => (
          <li key={s.href} data-puce><Link href={s.href} className="flex items-center gap-2.5 rounded-2xl bg-white/10 p-1.5 pr-3 transition duration-300 hover:bg-white/20 active:scale-95">
            {s.id && <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl"><Photo id={s.id} alt="" sizes="48px" /></span>}
            <span className={`min-w-0 text-sm leading-tight ${s.id ? '' : 'px-2 py-2'}`}><b className="line-clamp-2">{s.name}</b>{s.price != null && <span className="prix text-(--vif)">{fcfa(s.price)}</span>}</span>
          </Link></li>
        ))}</ul>}
      </div>
    </div>
  )
}
