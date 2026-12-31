'use client'
import { ViewTransition, useState, useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, Check, Heart, LoaderCircle, Plus, SlidersHorizontal } from 'lucide-react'
import { toggleFavorite } from '@/app/actions'
import type { Meal, Product, Restaurant, Service, Shop } from '@/lib/catalog'
import { FAMILIES, PARTNER_TYPES, fcfa, minutes } from '@/lib/format'
import { useCart } from './cart'
import { Objet } from './objet'
import { Demo, Note, Ouvert, Prix, Promo } from './ui/bits'
import { Mark } from './ui/logo'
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

export function AddButton({ variantId, mealId, label, disabled, large }: { variantId?: string; mealId?: string; label: string; disabled?: boolean; large?: boolean }) {
  const { add } = useCart()
  const [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle')
  return (
    <button type="button" disabled={disabled || state === 'busy'} aria-label={label} data-ajout data-ok={state === 'ok'} className={large ? 'ajout' : 'plus'}
      onClick={async (e) => {
        const el = e.currentTarget
        setState('busy')
        const ok = await add({ variantId, mealId, qty: 1 }, el)
        setState(ok ? 'ok' : 'idle')
        if (ok) setTimeout(() => setState('idle'), 1400)
      }}>
      {state === 'busy' ? <LoaderCircle size={21} className="animate-spin" /> : state === 'ok' ? <Check size={22} strokeWidth={2.6} className="bat" /> : <Plus size={large ? 18 : 22} strokeWidth={2.4} />}
      {large && (state === 'ok' ? 'Ajouté' : 'Ajouter')}
    </button>
  )
}

/** Market Place : le produit posé sur un socle clair, en relief. */
export function ProductCard({ p, fav, sizes = '(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw', priority, vt = true }: { p: Product; vt?: boolean; fav: boolean; sizes?: string; priority?: boolean }) {
  const out = p.total_stock === 0
  return (
    <article data-envol data-u="market" className="lever group relative h-full min-w-0 text-encre">
      <div className="carte-market relief flex h-full flex-col p-2 sm:p-2.5">
        <span className="reflet" />
        <div className="plan-1 relative">
          <Link href={`/supermarket/${p.slug}`} tabIndex={-1} aria-hidden data-photo className="relative block aspect-square overflow-hidden rounded-[1.3rem] bg-creme">
            <ViewTransition name={vt ? `p-${p.id}` : 'auto'} share="photo" default="none"><span className="absolute inset-0"><Photo id={p.image_id} alt="" sizes={sizes} priority={priority} className={`transition duration-900 ease-sortie group-hover:scale-110 ${out ? 'grayscale-75 opacity-70' : ''}`} /></span></ViewTransition>
          </Link>
          <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1.5">{p.percent != null && <Promo percent={p.percent} />}{p.is_demo && <Demo />}</div>
          <Fav kind="product" id={p.id} on={fav} className="!absolute right-1.5 top-1.5" />
          {out && <span className="etiquette absolute bottom-2 left-2 bg-encre text-white">Rupture de stock</span>}
          {!out && p.total_stock <= 5 && <span className="etiquette absolute bottom-2 left-2 bg-white text-braise">Plus que {p.total_stock}</span>}
        </div>
        <div className="flex flex-1 flex-col px-1.5 pb-1 pt-3">
          <h3 className="text-[1.05rem]"><Link href={`/supermarket/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">{p.name}</Link></h3>
          <p className="mt-0.5 truncate text-sm text-gris">{p.variants > 1 ? `${p.variants} formats` : p.variant_label}{p.origin && ` · ${p.origin}`}</p>
          <div className="mt-auto flex items-end justify-between gap-1 pt-2">
            <Prix price={p.price} base={p.base_price} percent={p.percent} prefix={p.variants > 1 ? 'dès' : undefined} size="text-[1.08rem] sm:text-[1.2rem]" />
            <span className="plan-2 relative z-10">
              {p.variants > 1 ? <Link href={`/supermarket/${p.slug}`} aria-label={`Choisir le format, ${p.name}`} className="plus"><SlidersHorizontal size={19} /></Link>
                : <AddButton variantId={p.variant_id} label={`Ajouter ${p.name} au panier`} disabled={out} />}
            </span>
          </div>
        </div>
      </div>
    </article>
  )
}

/** Mark Food : la photo prend toute la carte, le texte vient dans sa pénombre. */
export function MealCard({ p, fav, sizes = '(min-width: 1024px) 24vw, (min-width: 640px) 31vw, 47vw', hideRestaurant, vt = true }: { p: Meal; vt?: boolean; fav: boolean; sizes?: string; hideRestaurant?: boolean }) {
  const off = !p.is_available || !p.is_open
  return (
    <article data-envol data-u="food" className="lever group relative h-full min-w-0 text-white">
      <div className="carte-food relief aspect-[3/4] h-full w-full">
        <Link href={`/food/plats/${p.slug}`} tabIndex={-1} aria-hidden data-photo className="absolute inset-0 block">
          <ViewTransition name={vt ? `m-${p.id}` : 'auto'} share="photo" default="none"><span className="absolute inset-0"><Photo id={p.image_id} alt="" sizes={sizes} className={`transition duration-[1200ms] ease-sortie group-hover:rotate-1 group-hover:scale-112 ${off ? 'grayscale-50' : ''}`} /></span></ViewTransition>
          <span className="absolute inset-0 bg-[linear-gradient(to_top,rgb(28_11_2/.94)_0%,rgb(28_11_2/.78)_34%,rgb(28_11_2/.08)_66%)]" />
        </Link>
        <span className="reflet" />
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">{p.percent != null && <Promo percent={p.percent} />}{p.is_demo && <Demo />}{!p.is_available ? <span className="etiquette bg-encre text-white">Indisponible</span> : !p.is_open && <Ouvert open={false} />}</div>
        <Fav kind="meal" id={p.id} on={fav} className="!absolute right-2 top-2" />
        <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4">
          <h3 className="text-[1.12rem] sm:text-xl"><Link href={`/food/plats/${p.slug}`} className="after:absolute after:-inset-4 after:-top-60 after:content-['']">{p.name}</Link></h3>
          <p className="mt-0.5 line-clamp-1 text-sm text-white/85">{!hideRestaurant && `${p.restaurant_name} · `}{minutes(p.prep_min)}</p>
          <div className="mt-1.5 flex items-end justify-between gap-1">
            <Prix price={p.price} base={p.base_price} percent={p.percent} size="text-[1.08rem] sm:text-[1.2rem]" dark />
            <span className="relative z-10">
              {p.has_options ? <Link href={`/food/plats/${p.slug}`} aria-label={`Personnaliser ${p.name}`} className="plus"><SlidersHorizontal size={19} /></Link>
                : <AddButton mealId={p.id} label={`Ajouter ${p.name} au panier`} disabled={off} />}
            </span>
          </div>
        </div>
      </div>
    </article>
  )
}

export function RestaurantCard({ r, sizes = '(min-width: 1024px) 40vw, 90vw' }: { r: Restaurant; sizes?: string }) {
  return (
    <article className="lever group relative h-full min-w-0 text-encre">
      <div className="carte-food relief flex h-full min-h-80 flex-col justify-end p-3 sm:min-h-96">
        <ViewTransition name={`r-${r.id}`} share="photo" default="none"><span className="absolute inset-0"><Photo id={r.cover_id} alt="" sizes={sizes} className="transition duration-[1200ms] ease-sortie group-hover:scale-108" /></span></ViewTransition>
        <span className="reflet" />
        <div className="absolute left-3 top-3 flex gap-1.5"><Ouvert open={r.is_open} />{r.is_demo && <Demo />}</div>
        <div className="verre relative rounded-[1.4rem] p-4 transition-transform duration-500 ease-sortie group-hover:-translate-y-1">
          <h3 className="text-2xl"><Link href={`/food/restaurants/${r.slug}`} className="after:absolute after:-inset-96 after:content-['']">{r.name}</Link></h3>
          <p className="text-gris">{r.tagline}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Note value={r.rating} count={r.review_count} /><span>{minutes(r.prep_min, r.prep_max)}</span>
            {r.fee_from != null && <span>Livraison dès <b className="prix">{fcfa(r.fee_from)}</b></span>}
          </div>
        </div>
      </div>
    </article>
  )
}
export function ShopCard({ s }: { s: Shop }) {
  return (
    <article className="lever group relative h-full min-w-0">
      <div className="carte-market relief flex h-full flex-col p-3"><span className="reflet" />
        <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <span key={i} className={`relative block aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-creme ${i === 1 ? 'plan-2' : 'plan-1'}`}><Photo id={s.photos[i] ?? null} alt="" sizes="(min-width: 1024px) 12vw, 30vw" className="transition duration-900 ease-sortie group-hover:scale-110" /></span>)}</div>
        <div className="flex flex-1 items-center gap-3.5 px-1.5 pb-1 pt-4">
          <span className="relative grid h-13 w-13 shrink-0 place-items-center overflow-hidden rounded-2xl bg-vert text-white">{s.logo_id ? <Photo id={s.logo_id} alt="" sizes="52px" /> : <Mark className="h-6" />}</span>
          <div className="min-w-0 flex-1"><h3 className="truncate text-xl text-vert"><Link href={`/boutiques/${s.slug}`} className="after:absolute after:inset-0 after:content-['']">{s.name}</Link></h3><p className="text-sm text-gris">{PARTNER_TYPES[s.type as keyof typeof PARTNER_TYPES]} · {s.products} produit{s.products > 1 ? 's' : ''}{s.city_name && ` · ${s.city_name}`}</p></div>{s.is_demo && <Demo />}
        </div>
      </div>
    </article>
  )
}
/** Service : panneau de verre dans la nuit, objet dont les couches s'écartent. */
export function ServiceCard({ s }: { s: Service }) {
  return (
    <article className="carte-service relief lever group flex h-full flex-col p-5 sm:p-6"><span className="reflet" />
      <Objet shape={s.shape} className="mx-auto mb-6 mt-2 w-[74%] max-w-60" />
      <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-[#7dffc4]">{FAMILIES[s.family]}</span>{s.is_demo && <Demo />}</div>
      <h3 className="mt-1.5 text-2xl"><Link href={`/services/${s.slug}`} className="after:absolute after:inset-0 after:content-['']">{s.name}</Link></h3>
      <p className="mt-2 text-[#c2ddd0]">{s.tagline}</p>
      <p className="mt-auto flex items-center justify-between pt-5 font-semibold"><span>{s.price_from ? <>Dès <span className="prix">{fcfa(s.price_from)}</span></> : 'Sur devis'}</span><ArrowUpRight size={22} className="text-[#7dffc4] transition-transform duration-400 ease-ressort group-hover:-translate-y-1 group-hover:translate-x-1" /></p>
    </article>
  )
}
/** Accueil : le produit détouré posé sur du blanc, le prix, un bouton. */
export function ArticleSimple({ href, nom, photo, coupe, detail, prix, des, choix, demo, off, variantId, mealId, i = 0 }: { href: string; nom: string; photo: string | null; coupe?: string; detail: string; prix: { price: number; base_price: number; percent: number | null }; des?: boolean; choix: boolean; demo: boolean; off: boolean; variantId?: string; mealId?: string; i?: number }) {
  return (
    <article data-envol data-u={mealId ? 'food' : 'market'} className="article surgir group" style={{ '--i': i } as React.CSSProperties}>
      <Link href={href} tabIndex={-1} aria-hidden data-photo className={`relative block aspect-square ${off ? 'grayscale-75' : ''}`}>
        {coupe ? <span className="pose"><Image src={`/detoure/${coupe}.webp`} alt="" width={560} height={560} sizes="(min-width: 1024px) 15vw, 40vw" className="h-full w-full object-contain" /></span>
          : <span className="absolute inset-0 overflow-hidden rounded-2xl"><Photo id={photo} alt="" sizes="(min-width: 1024px) 15vw, 40vw" /></span>}
      </Link>
      {prix.percent != null && <span className="absolute left-2.5 top-2.5"><Promo percent={prix.percent} /></span>}
      <h3 className="mt-2 line-clamp-2 min-h-[2.5em] px-1 text-base leading-tight"><Link href={href} className="after:absolute after:inset-0 after:content-['']">{nom}</Link></h3>
      <p className="truncate px-1 text-sm text-gris">{demo ? `Démo · ${detail}` : detail}</p>
      <div className="mb-3 mt-1 px-1"><Prix price={prix.price} base={prix.base_price} percent={prix.percent} prefix={des ? 'dès' : undefined} size="text-[1.1rem]" /></div>
      <span className="relative z-10 mt-auto">{choix ? <Link href={href} aria-label={`Choisir, ${nom}`} className="ajout ajout-clair">Choisir</Link> : <AddButton large variantId={variantId} mealId={mealId} label={`Ajouter ${nom} au panier`} disabled={off} />}</span>
    </article>
  )
}
