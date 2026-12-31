'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { AnimatePresence, LazyMotion, MotionConfig, animate } from 'motion/react'
import * as m from 'motion/react-m'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight, Truck, Check, TriangleAlert } from 'lucide-react'
import { addToCart, setQty as setQtyAction } from '@/app/actions'
import type { Cart, CartGroup, CartItem } from '@/lib/cart'
import { fcfa, minutes } from '@/lib/format'
import { Passage } from './passage'
import { Relief } from './relief'
import { Photo } from './ui/photo'

const features = () => import('motion/react').then((r) => r.domAnimation)
type Ctx = {
  cart: Cart; open: boolean; setOpen: (v: boolean) => void; busy: boolean; toast: (msg: string, bad?: boolean) => void
  add: (input: Parameters<typeof addToCart>[0], from?: HTMLElement | null) => Promise<boolean>
  setQty: (id: string, qty: number) => void
}
const CartCtx = createContext<Ctx>(null!)
export const useCart = () => useContext(CartCtx)

export function CartProvider({ initial, children }: { initial: Cart; children: React.ReactNode }) {
  const [cart, setCart] = useState(initial)
  const [seen, setSeen] = useState(initial)
  if (seen !== initial) { setSeen(initial); setCart(initial) } // rafraîchi par le serveur
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState<{ id: number; text: string; bad?: boolean } | null>(null)
  const [busy, start] = useTransition()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const path = usePathname()
  const [lastPath, setLastPath] = useState(path)
  if (lastPath !== path) { setLastPath(path); setOpen(false) }

  const toast = useCallback((text: string, bad?: boolean) => {
    setMsg({ id: Date.now(), text, bad })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(null), bad ? 5000 : 2600)
  }, [])
  const add = useCallback<Ctx['add']>(async (input, from) => {
    const r = await addToCart(input)
    setCart(r.cart)
    if (r.error) { toast(r.error, true); return false }
    if (from) fly(from)
    toast('Ajouté au panier')
    return true
  }, [toast])
  const setQty = useCallback((id: string, qty: number) => start(async () => {
    const r = await setQtyAction(id, qty)
    setCart(r.cart)
  }), [])
  const value = useMemo(() => ({ cart, open, setOpen, busy, toast, add, setQty }), [cart, open, busy, toast, add, setQty])

  return (
    <CartCtx value={value}>
      <LazyMotion features={features} strict>
        <MotionConfig reducedMotion="user">
          {children}
          <Drawer /><Passage /><Relief />
          <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] grid justify-items-center px-4 md:bottom-8">
            <AnimatePresence mode="popLayout">
              {msg && (
                <m.div key={msg.id} initial={{ y: 40, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className={`verre-nuit pointer-events-auto flex items-center gap-2.5 rounded-[1.3rem] py-3 pl-4 pr-5 text-sm font-semibold ${msg.bad ? '!bg-rouge/95' : ''}`}>
                  {msg.bad ? <TriangleAlert size={18} /> : <Check size={18} className="text-lueur" />}{msg.text}
                  {!msg.bad && <button onClick={() => { setMsg(null); setOpen(true) }} className="ml-1 underline underline-offset-4">Voir</button>}
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </MotionConfig>
      </LazyMotion>
    </CartCtx>
  )
}

/** La photo du produit s'envole vers le panier. */
function fly(from: HTMLElement) {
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

export function CartButton({ tab = false }: { tab?: boolean }) {
  const { cart, setOpen } = useCart()
  const badge = cart.count > 0 && <span key={cart.count} className="bat prix absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lueur px-1 text-[0.75rem] font-bold text-vert-nuit shadow-[0_0_0_2px_#0f4430]">{cart.count}</span>
  const label = `Panier, ${cart.count} article${cart.count > 1 ? 's' : ''}`
  return tab ? (
    <button onClick={() => setOpen(true)} aria-label={label} className="grid justify-items-center gap-1 pb-2 pt-2.5 text-[0.75rem] font-semibold transition active:scale-90"><span data-panier className="relative grid h-7 w-12 place-items-center"><ShoppingBag size={20} strokeWidth={2} />{badge}</span>Panier</button>
  ) : (
    <button onClick={() => setOpen(true)} aria-label={label} className="rond relative" data-panier><ShoppingBag size={21} strokeWidth={2} />{badge}</button>
  )
}

export function Stepper({ qty, max, onChange, small, label }: { qty: number; max: number; onChange: (n: number) => void; small?: boolean; label: string }) {
  const c = `grid place-items-center rounded-2xl transition active:scale-90 disabled:opacity-35 ${small ? 'h-9 w-9' : 'h-11 w-11'} hover:bg-vert/10`
  return (
    <div role="group" aria-label={`Quantité, ${label}`} className="inline-flex items-center rounded-[1.1rem] bg-creme p-0.5 text-encre">
      <button type="button" className={c} onClick={() => onChange(qty - 1)} disabled={qty <= 1} aria-label="Retirer un"><Minus size={16} /></button>
      <span className="prix min-w-7 text-center" aria-live="polite"><span key={qty} className="bat inline-block">{qty}</span></span>
      <button type="button" className={c} onClick={() => onChange(qty + 1)} disabled={qty >= max} aria-label="Ajouter un"><Plus size={16} /></button>
    </div>
  )
}

export function Line({ item }: { item: CartItem }) {
  const { setQty, busy } = useCart()
  return (
    <m.li layout exit={{ opacity: 0, x: 60 }} transition={{ duration: 0.25 }} className="flex gap-3.5 py-3.5">
      <div className={`relative h-20 w-18 shrink-0 overflow-hidden ${item.kind === 'meal' ? 'rounded-full !h-18' : 'rounded-2xl'}`}><Photo id={item.imageId} alt={item.name} sizes="80px" /></div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2">
          <Link href={item.kind === 'meal' ? `/food/plats/${item.slug}` : `/supermarket/${item.slug}`} className="font-semibold leading-snug hover:underline">{item.name}</Link>
          <button onClick={() => setQty(item.id, 0)} disabled={busy} aria-label={`Supprimer ${item.name}`} className="rond -mr-2 -mt-2 !h-10 !w-10 text-gris hover:text-rouge"><Trash2 size={17} /></button>
        </div>
        {(item.detail || item.note) && <p className="text-sm text-gris">{item.detail}{item.note && <em className="block">« {item.note} »</em>}</p>}
        {item.problem && <p className="mt-1 text-sm font-semibold text-rouge">{item.problem}</p>}
        <div className="mt-2 flex items-center justify-between gap-2">
          <Stepper small qty={item.qty} max={Math.max(item.max, 1)} label={item.name} onChange={(n) => setQty(item.id, n)} />
          <span className="text-right">{item.basePrice > item.price && <span className="prix mr-2 text-xs font-medium text-gris line-through">{fcfa(item.basePrice * item.qty)}</span>}<span className="prix">{fcfa(item.price * item.qty)}</span></span>
        </div>
      </div>
    </m.li>
  )
}
export function GroupHead({ g, n, total }: { g: CartGroup; n: number; total: number }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        {total > 1 && <p className="text-xs font-bold text-braise">Commande {n} sur {total}</p>}
        <h3 className="text-base text-vert">{g.vendor}</h3>
      </div>
      <span className={`etiquette ${g.universe === 'food' ? 'bg-orange/25 text-encre' : 'bg-vert/10 text-vert'}`}>{g.universe === 'food' ? 'Mark Food' : 'Market Place'}</span>
    </div>
  )
}
export function DeliveryLine({ g, place }: { g: CartGroup; place: string | null }) {
  return (
    <p className="flex items-center gap-2 text-sm text-gris"><Truck size={16} className="shrink-0" />
      {g.quote ? <span><b className="prix text-encre">{g.quote.fee ? fcfa(g.quote.fee) : 'Livraison offerte'}</b> · {minutes(g.quote.etaMin, g.quote.etaMax)} · {g.quote.zoneName}</span>
        : place && g.canDeliver ? <span>Pas de livraison confirmée pour {place}{g.canPickup ? ' : retrait possible' : ''}</span> : g.canDeliver ? <span>Frais affichés dès que votre ville est choisie</span> : <span>Retrait sur place uniquement</span>}
    </p>
  )
}

function Drawer() {
  const { cart, open, setOpen, busy } = useCart()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) d.showModal()
    document.documentElement.style.overflow = open ? 'hidden' : ''
    return () => { document.documentElement.style.overflow = '' }
  }, [open])
  const fees = cart.groups.every((g) => g.quote) ? cart.groups.reduce((n, g) => n + g.quote!.fee, 0) : null
  return (
    <AnimatePresence>
      {open && (
        <dialog ref={ref} data-lenis-prevent aria-label="Panier" onCancel={(e) => { e.preventDefault(); setOpen(false) }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent backdrop:bg-vert-nuit/50 backdrop:backdrop-blur-sm">
          <m.aside initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 320, damping: 36 }}
            className="verre absolute inset-y-0 right-0 flex w-full max-w-md flex-col text-encre sm:inset-y-3 sm:right-3 sm:rounded-[2rem]">
            <div className="flex items-center justify-between px-5 pb-3 pt-5">
              <h2 className="text-2xl text-vert">Votre panier</h2>
              <button onClick={() => setOpen(false)} aria-label="Fermer le panier" className="rond"><X size={22} /></button>
            </div>
            {cart.count === 0 ? (
              <div className="grid flex-1 place-content-center justify-items-center gap-4 px-8 text-center">
                <Image src="/scene/ensemble.webp" alt="" width={1000} height={692} sizes="260px" className="flotte h-auto w-60" /><p className="font-titre text-2xl font-semibold tracking-tight text-vert">Rien dans le sac pour l’instant.</p>
                <p className="text-gris">Courses et repas se retrouvent ici, dans un seul panier.</p>
                <Link href="/supermarket" className="btn">Faire mes courses <ArrowRight size={18} /></Link>
                <Link href="/food" className="btn btn-trait">Commander un repas <ArrowRight size={18} /></Link>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
                  {cart.groups.map((g, i) => (
                    <section key={g.key} className="rounded-3xl bg-white p-4 shadow-pose">
                      <GroupHead g={g} n={i + 1} total={cart.groups.length} />
                      <ul className="divide-y divide-sable/70"><AnimatePresence initial={false}>{g.items.map((it) => <Line key={it.id} item={it} />)}</AnimatePresence></ul>
                      <div className="border-t border-sable/70 pt-3"><DeliveryLine g={g} place={cart.place} /></div>
                    </section>
                  ))}
                </div>
                <div className="space-y-3 border-t border-vert/10 bg-white/70 sm:rounded-b-[2rem] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
                  {cart.groups.length > 1 && <p className="text-sm text-gris">{cart.groups.length} vendeurs, donc {cart.groups.length} livraisons séparées.</p>}
                  <div className="flex items-baseline justify-between"><span className="font-semibold">{fees == null ? 'Sous-total, hors livraison' : 'Total estimé, livraison incluse'}</span><span className={`prix text-xl transition-opacity ${busy ? 'opacity-40' : ''}`}>{fcfa(cart.subtotal + (fees ?? 0))}</span></div>
                  <Link href="/commander" className="btn btn-vif w-full">Commander <ArrowRight size={18} /></Link>
                  <Link href="/panier" className="block py-1 text-center text-sm font-semibold underline underline-offset-4">Voir le panier en détail</Link>
                </div>
              </>
            )}
          </m.aside>
        </dialog>
      )}
    </AnimatePresence>
  )
}
