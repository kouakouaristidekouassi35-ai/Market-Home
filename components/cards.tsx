'use client'
import { ViewTransition, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Heart, LoaderCircle, Plus, SlidersHorizontal } from 'lucide-react'
import { toggleFavorite } from '@/app/actions'
import type { Meal, Product, Restaurant } from '@/lib/catalog'
import { fcfa, minutes } from '@/lib/format'
import { useCart } from './cart'
import { Demo, Note, Ouvert, Prix, Promo } from './ui/bits'
import { Photo } from './ui/photo'

export function Fav({ kind, id, on, className = '' }: { kind: 'product' | 'meal' | 'restaurant'; id: string; on: boolean; className?: string }) {
  const [fav, setFav] = useState(on)
  const [busy, start] = useTransition()
  const router = useRouter()
  return (
    <button type="button" disabled={busy} aria-pressed={fav} aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} className={`rond verre ${className}`}
      onClick={() => start(async () => {
        const r = await toggleFavorite(kind, id)
        if (r.login) router.push(`/connexion?suite=${encodeURIComponent(location.pathname)}`)
        else if (r.on !== undefined) setFav(r.on)
      })}><Heart key={String(fav)} size={19} className={fav ? 'bat fill-rouge text-rouge' : 'text-vert'} /></button>
  )
}

export function AddButton({ variantId, mealId, label, disabled }: { variantId?: string; mealId?: string; label: string; disabled?: boolean }) {
  const { add } = useCart()
  const [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle')
  return (
    <button type="button" disabled={disabled || state === 'busy'} aria-label={label} data-ajout
      onClick={async (e) => {
        const el = e.currentTarget
        setState('busy')
        const ok = await add({ variantId, mealId, qty: 1 }, el)
        setState(ok ? 'ok' : 'idle')
        if (ok) setTimeout(() => setState('idle'), 1400)
      }}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition duration-300 ease-ressort hover:scale-110 active:scale-85 disabled:opacity-40 disabled:hover:scale-100 ${state === 'ok' ? 'bg-orange text-vert-nuit' : 'bg-vert text-creme'}`}>
      {state === 'busy' ? <LoaderCircle size={20} className="animate-spin" /> : state === 'ok' ? <Check size={20} className="bat" /> : <Plus size={20} />}
    </button>
  )
}

/** Produit de rayon : cadre droit, fond clair. */
export function ProductCard({ p, fav, sizes = '(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw', priority, vt = true }: { p: Product; vt?: boolean; fav: boolean; sizes?: string; priority?: boolean }) {
  const out = p.total_stock === 0
  return (
    <article data-envol className="lever group relative flex flex-col">
      <div className="relative">
        <Link href={`/supermarket/${p.slug}`} tabIndex={-1} aria-hidden data-photo className="relative block aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-sable">
          <ViewTransition name={vt ? `p-${p.id}` : 'auto'} share="photo" default="none"><span className="absolute inset-0"><Photo id={p.image_id} alt="" sizes={sizes} priority={priority} className={`transition duration-700 ease-sortie group-hover:scale-107 ${out ? 'grayscale-75 opacity-70' : ''}`} /></span></ViewTransition>
        </Link>
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">{p.percent != null && <Promo percent={p.percent} />}{p.is_demo && <Demo />}</div>
        <Fav kind="product" id={p.id} on={fav} className="!absolute right-2 top-2" />
        {out && <span className="etiquette absolute bottom-3 left-3 bg-encre text-white">Rupture de stock</span>}
        {!out && p.total_stock <= 5 && <span className="etiquette absolute bottom-3 left-3 bg-white/95 text-braise">Plus que {p.total_stock}</span>}
      </div>
      <div className="flex flex-1 items-end justify-between gap-2 px-0.5 pt-3">
        <div className="min-w-0">
          <h3 className="font-texte text-[0.98rem] font-bold leading-snug tracking-normal"><Link href={`/supermarket/${p.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:underline">{p.name}</Link></h3>
          <p className="truncate text-sm text-gris">{p.variants > 1 ? `${p.variants} formats` : p.variant_label}{p.origin && ` · ${p.origin}`}</p>
          <Prix price={p.price} base={p.base_price} percent={p.percent} prefix={p.variants > 1 ? 'dès' : undefined} size="text-[1.05rem]" />
        </div>
        <span className="relative z-10">
          {p.variants > 1 ? <Link href={`/supermarket/${p.slug}`} aria-label={`Choisir le format, ${p.name}`} className="grid h-11 w-11 place-items-center rounded-full bg-vert text-creme transition duration-300 ease-ressort hover:scale-110 active:scale-85"><SlidersHorizontal size={18} /></Link>
            : <AddButton variantId={p.variant_id} label={`Ajouter ${p.name} au panier`} disabled={out} />}
        </span>
      </div>
    </article>
  )
}

/** Plat : la photo passe sous l'arche du logo. */
export function MealCard({ p, fav, dark = false, sizes = '(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw', hideRestaurant, vt = true }: { p: Meal; vt?: boolean; fav: boolean; dark?: boolean; sizes?: string; hideRestaurant?: boolean }) {
  const off = !p.is_available || !p.is_open
  return (
    <article data-envol className="lever group relative flex flex-col">
      <div className="relative">
        <Link href={`/food/plats/${p.slug}`} tabIndex={-1} aria-hidden data-photo className="arche relative block aspect-[4/5] bg-vert-2">
          <ViewTransition name={vt ? `m-${p.id}` : 'auto'} share="photo" default="none"><span className="absolute inset-0"><Photo id={p.image_id} alt="" sizes={sizes} className={`transition duration-700 ease-sortie group-hover:scale-107 ${off ? 'grayscale-50 opacity-75' : ''}`} /></span></ViewTransition>
        </Link>
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-1.5">{p.percent != null && <Promo percent={p.percent} />}{p.is_demo && <Demo />}{!p.is_available ? <span className="etiquette bg-encre text-white">Indisponible</span> : !p.is_open && <Ouvert open={false} />}</div>
        <Fav kind="meal" id={p.id} on={fav} className="!absolute -right-1 top-0" />
      </div>
      <div className="flex flex-1 items-end justify-between gap-2 px-0.5 pt-3">
        <div className="min-w-0">
          <h3 className="font-texte text-[0.98rem] font-bold leading-snug tracking-normal"><Link href={`/food/plats/${p.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:underline">{p.name}</Link></h3>
          <p className={`truncate text-sm ${dark ? 'text-creme/75' : 'text-gris'}`}>{!hideRestaurant && `${p.restaurant_name} · `}{minutes(p.prep_min)}</p>
          <Prix price={p.price} base={p.base_price} percent={p.percent} size="text-[1.05rem]" dark={dark} />
        </div>
        <span className="relative z-10">
          {p.has_options ? <Link href={`/food/plats/${p.slug}`} aria-label={`Personnaliser ${p.name}`} className={`grid h-11 w-11 place-items-center rounded-full transition duration-300 ease-ressort hover:scale-110 active:scale-85 ${dark ? 'bg-orange text-vert-nuit' : 'bg-vert text-creme'}`}><SlidersHorizontal size={18} /></Link>
            : <AddButton mealId={p.id} label={`Ajouter ${p.name} au panier`} disabled={off} />}
        </span>
      </div>
    </article>
  )
}

export function RestaurantCard({ r, sizes = '(min-width: 1024px) 40vw, 85vw' }: { r: Restaurant; sizes?: string }) {
  return (
    <article className="lever group relative">
      <div className="relative aspect-[16/11] overflow-hidden rounded-[1.5rem] bg-vert-2">
        <ViewTransition name={`r-${r.id}`} share="photo" default="none"><span className="absolute inset-0"><Photo id={r.cover_id} alt="" sizes={sizes} className="transition duration-700 ease-sortie group-hover:scale-105" /></span></ViewTransition>
        <span className="absolute inset-0 bg-gradient-to-t from-vert-nuit/85 via-vert-nuit/10 to-transparent" aria-hidden />
        <div className="absolute left-3 top-3 flex gap-1.5"><Ouvert open={r.is_open} />{r.is_demo && <Demo />}</div>
        <div className="absolute inset-x-4 bottom-4 text-creme">
          <h3 className="text-xl"><Link href={`/food/restaurants/${r.slug}`} className="after:absolute after:inset-0 after:content-['']">{r.name}</Link></h3>
          <p className="text-sm text-creme/85">{r.tagline}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pt-3 text-sm">
        <Note value={r.rating} count={r.review_count} />
        <span>{minutes(r.prep_min, r.prep_max)} de préparation</span>
        {r.fee_from != null && <span>Livraison dès <b className="prix">{fcfa(r.fee_from)}</b></span>}
      </div>
    </article>
  )
}
