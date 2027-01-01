'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowRight, BadgePercent, ChevronDown, Clock, House, FileText, LayoutGrid, MapPin, Menu, MessageSquareText, Search, Store, UserRound, UtensilsCrossed, X, Check } from 'lucide-react'
import { setPlace } from '@/app/actions'
import type { City } from '@/lib/catalog'
import { fcfa } from '@/lib/format'
import { UNIVERS, universOf, type Univers } from '@/lib/univers'
import { CartButton } from './cart'
import { Logo } from './ui/logo'
import { Photo } from './ui/photo'

type Place = { cityId: number; communeId: number | null; label: string } | null
type Panel = 'search' | 'place' | 'menu' | null
const COMMUN: [string, string][] = [['/boutiques', 'Boutiques'], ['/food/restaurants', 'Restaurants'], ['/promotions', 'Promotions'], ['/devenir-partenaire', 'Vendre']]
const LISTE = Object.entries(UNIVERS) as [Univers, (typeof UNIVERS)[Univers]][]
/** Ouvre un panneau de l'en-tête depuis n'importe quelle page. */
export const ouvrir = (p: Exclude<Panel, null>) => window.dispatchEvent(new CustomEvent('mh:panneau', { detail: p }))

export function Header({ cities, place, user, decor }: { cities: City[]; place: Place; user: { name: string; href: string } | null; decor?: React.ReactNode }) {
  const [top, setTop] = useState(true)
  const [panel, setPanel] = useState<Panel>(null)
  const path = usePathname(), u = universOf(path), here = u && UNIVERS[u]
  useEffect(() => {
    const f = () => setTop(window.scrollY < 24), g = (e: Event) => setPanel((e as CustomEvent<Panel>).detail)
    f()
    addEventListener('scroll', f, { passive: true }); addEventListener('mh:panneau', g)
    return () => { removeEventListener('scroll', f); removeEventListener('mh:panneau', g) }
  }, [])
  const lien = user?.href ?? '/connexion'
  return (
    <>
      <header className="entete fixed inset-x-0 top-0 z-50 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] transition-colors duration-300 sm:px-4 sm:pt-3" data-haut={top} data-u={u ?? undefined}>
        <div className="relative mx-auto flex h-15 max-w-[88rem] items-center gap-0.5 px-3 sm:h-17 sm:gap-1 sm:px-4">
          <span className={`fond absolute inset-0 -z-10 rounded-[1.35rem] ${u === 'service' ? 'verre-nuit' : 'verre'}`} aria-hidden />
          {decor}
          <Link href="/" aria-label="Market Home, accueil" className="flex h-11 items-center rounded-xl"><Logo /></Link>
          <Selecteur key={path} u={u} />
          <nav aria-label={here ? `Navigation ${here.name}` : 'Principale'} className="hidden min-w-0 items-center xl:flex">
            {(here?.nav ?? COMMUN).map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className="group relative whitespace-nowrap rounded-xl px-3 py-2.5 text-[0.95rem] font-semibold">
                {label}<span aria-hidden className="absolute inset-x-3 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-current transition-transform duration-500 ease-sortie group-hover:scale-x-100 group-aria-[current=page]:scale-x-100" />
              </Link>
            ))}
          </nav>
          <span className="ml-auto" />
          <button onClick={() => setPanel('place')} className="hidden min-h-11 min-w-0 items-center gap-1.5 rounded-xl px-2.5 text-[0.95rem] font-semibold transition active:scale-95 sm:flex" aria-label={`Ville : ${place?.label ?? 'à choisir'}`}>
            <MapPin size={18} className="shrink-0" /><span className="max-w-36 truncate">{place?.label ?? 'Ma ville'}</span>
          </button>
          <button onClick={() => setPanel('search')} className="rond" aria-label="Rechercher"><Search size={21} strokeWidth={2} /></button>
          <Link href={lien} aria-label={user ? `Mon compte, ${user.name}` : 'Se connecter'} className="rond !hidden sm:!inline-grid">
            {user ? <span className="grid h-8 w-8 place-items-center rounded-[0.7rem] bg-lueur text-sm font-bold text-vert-nuit">{user.name[0]?.toUpperCase()}</span> : <UserRound size={21} strokeWidth={2} />}
          </Link>
          <CartButton />
          <button onClick={() => setPanel('menu')} className="rond xl:!hidden" aria-label="Ouvrir le menu"><Menu size={23} strokeWidth={2} /></button>
        </div>
      </header>
      {u ? <Barre u={u} compte={lien} /> : ['/', '/promotions'].includes(path) && <BarreAccueil path={path} compte={lien} ville={place?.label ?? null} />}
      {panel === 'place' && <PlacePanel cities={cities} place={place} close={() => setPanel(null)} />}
      {panel === 'search' && <SearchPanel u={u} close={() => setPanel(null)} />}
      {panel === 'menu' && <MenuPanel key={path} u={u} place={place} user={user} go={setPanel} close={() => setPanel(null)} />}
    </>
  )
}

/** Choix de l'univers : trois cartes de verre et leurs objets. */
function Selecteur({ u }: { u: Univers | null }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('keydown', f); addEventListener('pointerdown', f)
    return () => { removeEventListener('keydown', f); removeEventListener('pointerdown', f) }
  }, [open])
  return (
    <div ref={ref} className="ml-2 hidden sm:block">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="univers" className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[0.95rem] font-bold shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,currentColor_26%,transparent)] transition active:scale-95">
        <span className="whitespace-nowrap">{u ? UNIVERS[u].name : 'Univers'}</span><ChevronDown size={16} className={`transition-transform duration-300 ease-ressort ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id="univers" className="verre absolute left-0 top-[calc(100%+0.6rem)] grid w-full max-w-3xl origin-top grid-cols-3 gap-2.5 rounded-[1.75rem] p-2.5 text-encre" style={{ animation: 'ouvre 0.45s var(--ease-sortie) both' }}>
          {LISTE.map(([k, x]) => <CarteUnivers key={k} x={x} on={k === u} onClick={() => setOpen(false)} />)}
        </div>
      )}
    </div>
  )
}
function CarteUnivers({ x, on, onClick }: { x: (typeof UNIVERS)[Univers]; on: boolean; onClick?: () => void }) {
  return (
    <Link href={x.href} onClick={onClick} aria-current={on ? 'true' : undefined} className="group relative flex min-h-36 flex-col justify-end overflow-hidden rounded-[1.3rem] p-4 text-white transition duration-300 active:scale-[0.97] aria-[current=true]:ring-3 aria-[current=true]:ring-lueur sm:min-h-52" style={{ background: x.ciel }}>
      <Image src={x.image} alt="" width={x.w} height={x.h} sizes="260px" className="absolute -right-3 top-1/2 h-auto w-44 -translate-y-1/2 transition duration-700 ease-sortie group-hover:-translate-y-[56%] group-hover:rotate-[-4deg] group-hover:scale-108 sm:left-1/2 sm:right-auto sm:top-[38%] sm:w-[88%] sm:-translate-x-1/2" />
      <b className="relative font-titre text-xl font-extrabold tracking-tight [text-shadow:0_2px_12px_rgb(0_0_0/.5)]">{x.name}</b><span className="relative text-sm font-medium [text-shadow:0_1px_8px_rgb(0_0_0/.7)]">{x.short}</span>
    </Link>
  )
}

/** Barre propre à chaque univers : trois destinations du lieu, le panier et le compte. */
function Barre({ u, compte }: { u: Univers; compte: string }) {
  const path = usePathname(), items: [string, string, typeof Store][] = {
    market: [['/supermarket', 'Produits', LayoutGrid], ['/boutiques', 'Boutiques', Store], ['/supermarket?promo=1', 'Promos', BadgePercent]] as [string, string, typeof Store][],
    food: [['/food', 'La carte', UtensilsCrossed], ['/food/restaurants', 'Restaurants', Store], ['/food?ouvert=1', 'Ouvert', Clock]] as [string, string, typeof Store][],
    service: [['/services', 'Prestations', LayoutGrid], ['/services/devis', 'Devis', MessageSquareText], ['/compte/demandes', 'Demandes', FileText]] as [string, string, typeof Store][],
  }[u]
  return (
    <nav aria-label={`Rapide, ${UNIVERS[u].name}`} data-u={u} className={`dock ${u === 'service' ? 'dock-nuit' : ''}`}>
      {items.map(([h, l, Icon]) => <Tab key={h} href={h} label={l} Icon={Icon} on={h.split('?')[0] === path && !h.includes('?')} />)}
      {u !== 'service' && <CartButton tab />}
      <Tab href={compte} label="Compte" Icon={UserRound} on={false} />
    </nav>
  )
}
/** Accueil : sa propre barre, qui ne se mêle pas à celles des univers. */
function BarreAccueil({ path, compte, ville }: { path: string; compte: string; ville: string | null }) {
  return (
    <nav aria-label="Rapide, accueil" className="dock">
      <Tab href="/" label="Accueil" Icon={House} on={path === '/'} />
      <Tab href="/promotions" label="Promos" Icon={BadgePercent} on={path === '/promotions'} />
      <CartButton tab />
      <button type="button" onClick={() => ouvrir('place')} aria-label={`Ville : ${ville ?? 'à choisir'}`} className="onglet"><MapPin size={22} /><span className="max-w-full truncate">{ville ?? 'Ma ville'}</span></button>
      <Tab href={compte} label="Compte" Icon={UserRound} on={false} />
    </nav>
  )
}
const Tab = ({ href, label, Icon, on }: { href: string; label: string; Icon: typeof Store; on: boolean }) => (
  <Link href={href} aria-current={on ? 'page' : undefined} className="onglet"><Icon size={22} strokeWidth={on ? 2.5 : 2} />{label}</Link>
)

export function Modal({ label, close, children, wide }: { label: string; close: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} data-lenis-prevent aria-label={label} onClose={close} onClick={(e) => e.target === e.currentTarget && ref.current?.close()} style={{ animation: 'ouvre 0.5s var(--ease-sortie) both' }}
      className={`verre m-auto mt-[max(1rem,8dvh)] max-h-[84dvh] w-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain rounded-[2rem] p-5 text-encre backdrop:bg-vert-nuit/60 backdrop:backdrop-blur-md sm:p-7 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
      <div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-2xl text-vert">{label}</h2><button onClick={() => ref.current?.close()} aria-label="Fermer" className="rond -mr-2"><X size={22} /></button></div>
      {children}
    </dialog>
  )
}

function MenuPanel({ u, place, user, go, close }: { u: Univers | null; place: Place; user: { name: string; href: string } | null; go: (p: Panel) => void; close: () => void }) {
  return (
    <Modal label="Menu" close={close}>
      <div className="grid gap-2.5 sm:grid-cols-3">{LISTE.map(([k, x]) => <CarteUnivers key={k} x={x} on={k === u} onClick={close} />)}</div>
      <nav aria-label="Menu" className="mt-4 grid">
        {[...(u ? UNIVERS[u].nav : []), ...COMMUN, ['/infos/aide', 'Centre d’aide'] as [string, string]].filter(([h], i, a) => a.findIndex((x) => x[0] === h) === i).map(([h, l]) => (
          <Link key={h} href={h} onClick={close} className="group flex min-h-13 items-center justify-between border-b border-vert/12 font-titre text-lg font-medium text-vert">{l}<ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" /></Link>
        ))}
      </nav>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button onClick={() => go('place')} className="btn btn-trait min-w-0 !px-3"><MapPin size={18} className="sur-place" /><span className="truncate">{place?.label ?? 'Ma ville'}</span></button>
        <Link href={user?.href ?? '/connexion'} onClick={close} className="btn min-w-0 !px-3"><UserRound size={18} className="sur-place" />{user ? 'Mon compte' : 'Se connecter'}</Link>
      </div>
    </Modal>
  )
}
/** La loupe de l'accueil ouvre la recherche complète. */
export const Loupe = () => <button type="button" onClick={() => ouvrir('search')} aria-label="Rechercher un produit, un plat ou un service" className="loupe"><Search size={21} /></button>
export function PlaceChip({ label, dark }: { label: string | null; dark?: boolean }) {
  return <button onClick={() => ouvrir('place')} className={`inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 text-[0.95rem] font-semibold transition active:scale-95 ${dark ? 'verre-nuit' : 'verre text-vert'}`}><MapPin size={17} />{label ? `Livré à ${label}` : 'Choisir ma ville'}<ChevronDown size={15} /></button>
}

function PlacePanel({ cities, place, close }: { cities: City[]; place: Place; close: () => void }) {
  const [city, setCity] = useState<City | undefined>(cities.find((c) => c.id === place?.cityId))
  const [busy, start] = useTransition()
  const router = useRouter()
  const pick = (c: number | null, co: number | null) => start(async () => { await setPlace(c, co); router.refresh(); close() })
  return (
    <Modal label="Où vous livrer ?" close={close}>
      <p className="mb-4 text-sm text-gris">Nous n’affichons que les vendeurs qui desservent réellement votre ville.</p>
      <div className={`grid gap-2 transition-opacity ${busy ? 'opacity-50' : ''}`} aria-busy={busy}>
        {cities.map((c) => (
          <div key={c.id} className="rounded-2xl bg-white/80">
            <button disabled={busy} onClick={() => (c.communes.length ? setCity(city?.id === c.id ? undefined : c) : pick(c.id, null))} aria-expanded={c.communes.length ? city?.id === c.id : undefined}
              className="flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl px-4 text-left font-semibold transition hover:bg-white active:scale-[0.98]">
              <span className="flex items-center gap-2">{c.name}{place?.cityId === c.id && <Check size={16} className="text-vert-2" />}</span>
              <span className={`etiquette ${c.served ? 'bg-vert text-creme' : 'bg-sable/60 text-encre'}`}>{c.served ? 'Vendeurs actifs' : 'Pas encore desservie'}</span>
            </button>
            {city?.id === c.id && c.communes.length > 0 && (
              <div className="entrer flex flex-wrap gap-2 px-4 pb-4 pt-1">
                <button className="puce" disabled={busy} aria-pressed={place?.cityId === c.id && !place.communeId} onClick={() => pick(c.id, null)}>Toute la ville</button>
                {c.communes.map((co) => <button key={co.id} disabled={busy} className="puce" aria-pressed={place?.communeId === co.id} onClick={() => pick(c.id, co.id)}>{co.name}</button>)}
              </div>
            )}
          </div>
        ))}
      </div>
      {place && <button disabled={busy} onClick={() => pick(null, null)} className="mt-4 min-h-11 font-semibold underline underline-offset-4">Voir toute la Côte d’Ivoire</button>}
    </Modal>
  )
}

type Hit = { kind: string; name: string; href: string; image: string | null; price: number | null; by: string }
function SearchPanel({ u, close }: { u: Univers | null; close: () => void }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<{ q: string; list: Hit[] } | null>(null)
  const router = useRouter()
  const term = q.trim()
  useEffect(() => {
    if (term.length < 2) return
    const ctl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/recherche?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        if (r.ok) setHits({ q: term, list: await r.json() })
      } catch { /* requête remplacée par la suivante */ }
    }, 180)
    return () => { clearTimeout(t); ctl.abort() }
  }, [term])
  const show = term.length >= 2 && hits
  return (
    <Modal label="Que cherchez-vous ?" close={close} wide>
      <form onSubmit={(e) => { e.preventDefault(); if (term) { router.push(`/recherche?q=${encodeURIComponent(term)}`); close() } }} className="relative">
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gris" />
        <input autoFocus type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={u === 'service' ? 'Site, logo, vidéo…' : 'Attiéké, mangue, poulet braisé…'} aria-label="Rechercher un produit, un plat, un restaurant ou un service" className="champ !min-h-14 !rounded-[1.2rem] !pl-12" />
      </form>
      {!show ? (
        <div className="mt-5 flex flex-wrap gap-2">{(u === 'service' ? ['Site', 'Boutique', 'Application', 'Vidéo'] : ['Garba', 'Attiéké', 'Alloco', 'Riz', 'Tomate', 'Mangue', 'Kedjenou']).map((w) => <button key={w} className="puce" onClick={() => setQ(w)}>{w}</button>)}</div>
      ) : hits.list.length ? (
        <ul className="mt-4 grid gap-1">
          {hits.list.map((h) => (
            <li key={h.href}><Link href={h.href} onClick={close} className="flex items-center gap-3.5 rounded-2xl p-2 transition hover:bg-white active:scale-[0.99]">
              <span className={`relative h-14 w-14 shrink-0 overflow-hidden ${h.kind === 'Plat' ? 'rounded-full' : 'rounded-2xl'}`}><Photo id={h.image} alt="" sizes="56px" /></span>
              <span className="min-w-0 flex-1"><b className="block truncate">{h.name}</b><span className="text-sm text-gris">{h.kind} · {h.by}</span></span>
              {h.price != null && <span className="prix text-sm">{fcfa(h.price)}</span>}
            </Link></li>
          ))}
          <li><Link href={`/recherche?q=${encodeURIComponent(term)}`} onClick={close} className="btn btn-trait btn-petit mt-3">Tous les résultats</Link></li>
        </ul>
      ) : <p className="mt-6 text-gris">Aucun résultat pour « {hits.q} ». Essayez un mot plus court.</p>}
    </Modal>
  )
}
