'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, Home, MapPin, Search, ShoppingBasket, UtensilsCrossed, UserRound, X, Check } from 'lucide-react'
import { setPlace } from '@/app/actions'
import type { City } from '@/lib/catalog'
import { fcfa } from '@/lib/format'
import { CartButton } from './cart'
import { Logo } from './ui/logo'
import { Photo } from './ui/photo'

type Place = { cityId: number; communeId: number | null; label: string } | null
const NAV = [['/', 'Accueil'], ['/supermarket', 'Supermarket'], ['/food', 'MarkFood'], ['/promotions', 'Promotions'], ['/devenir-partenaire', 'Devenir partenaire']] as const
const isOn = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'))

export function Header({ cities, place, user }: { cities: City[]; place: Place; user: { name: string; href: string } | null }) {
  const [top, setTop] = useState(true)
  const [panel, setPanel] = useState<'search' | 'place' | null>(null)
  const path = usePathname()
  useEffect(() => {
    const f = () => setTop(window.scrollY < 24)
    f()
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  return (
    <>
      <header className="entete fixed inset-x-0 top-0 z-50 px-2 pt-2 transition-colors duration-300 sm:px-4 sm:pt-3" data-haut={top}>
        <div className="relative mx-auto flex h-14 max-w-[86rem] items-center gap-1 px-3 sm:h-16 sm:px-5">
          <span className="fond verre absolute inset-0 -z-10 rounded-full shadow-pose" aria-hidden />
          <Link href="/" aria-label="Market Home, accueil" className="mr-auto flex h-11 items-center rounded-full lg:mr-6"><Logo /></Link>
          <nav aria-label="Principale" className="mr-auto hidden items-center lg:flex">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} aria-current={isOn(path, href) ? 'page' : undefined} className="group relative px-3 py-3 text-[0.92rem] font-semibold">
                {label}<span aria-hidden className={`absolute bottom-1.5 left-1/2 h-2 w-4 -translate-x-1/2 rounded-t-full border-2 border-b-0 border-orange transition duration-300 ease-ressort ${isOn(path, href) ? '' : 'translate-y-1 scale-50 opacity-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100'}`} />
              </Link>
            ))}
          </nav>
          <button onClick={() => setPanel('place')} className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold transition active:scale-95" aria-label={`Ville : ${place?.label ?? 'à choisir'}`}>
            <MapPin size={18} className="shrink-0" /><span className="max-w-24 truncate sm:max-w-44">{place?.label ?? 'Ma ville'}</span><ChevronDown size={14} className="hidden shrink-0 sm:block" />
          </button>
          <button onClick={() => setPanel('search')} className="rond" aria-label="Rechercher"><Search size={21} strokeWidth={1.8} /></button>
          <Link href={user?.href ?? '/connexion'} aria-label={user ? `Mon compte, ${user.name}` : 'Se connecter'} className="rond !hidden md:!inline-grid">
            {user ? <span className="grid h-8 w-8 place-items-center rounded-full bg-orange text-sm font-bold text-vert-nuit">{user.name[0]?.toUpperCase()}</span> : <UserRound size={21} strokeWidth={1.8} />}
          </Link>
          <span className="hidden md:block"><CartButton /></span>
        </div>
      </header>
      <nav aria-label="Rapide" className="verre fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-50 grid grid-cols-5 rounded-[1.6rem] px-1 text-vert shadow-haut md:hidden">
        {([['/', 'Accueil', Home], ['/supermarket', 'Courses', ShoppingBasket], ['/food', 'MarkFood', UtensilsCrossed]] as const).map(([href, label, Icon]) => <Tab key={href} href={href} label={label} Icon={Icon} on={isOn(path, href)} />)}
        <CartButton tab />
        <Tab href={user?.href ?? '/connexion'} label="Compte" Icon={UserRound} on={['/compte', '/connexion', '/inscription'].some((p) => isOn(path, p))} />
      </nav>
      {panel === 'place' && <PlacePanel cities={cities} place={place} close={() => setPanel(null)} />}
      {panel === 'search' && <SearchPanel close={() => setPanel(null)} />}
    </>
  )
}
function Tab({ href, label, Icon, on }: { href: string; label: string; Icon: typeof Home; on: boolean }) {
  return (
    <Link href={href} aria-current={on ? 'page' : undefined} className="relative grid justify-items-center gap-0.5 py-2 text-[0.7rem] font-semibold transition active:scale-90">
      <span aria-hidden className={`absolute top-0 h-1.5 w-8 rounded-b-full bg-orange transition duration-300 ease-ressort ${on ? '' : 'scale-x-0'}`} />
      <Icon size={22} strokeWidth={on ? 2.2 : 1.8} />{label}
    </Link>
  )
}

export function Modal({ label, close, children, wide }: { label: string; close: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={label} onClose={close} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className={`entrer verre m-auto mt-[max(1rem,8dvh)] max-h-[82dvh] w-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain rounded-[1.75rem] p-5 shadow-haut backdrop:bg-vert-nuit/55 backdrop:backdrop-blur-sm sm:p-7 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
      <div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-2xl text-vert">{label}</h2><button onClick={() => ref.current?.close()} aria-label="Fermer" className="rond -mr-2"><X size={22} /></button></div>
      {children}
    </dialog>
  )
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
function SearchPanel({ close }: { close: () => void }) {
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
        <input autoFocus type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Attiéké, mangue, poulet braisé…" aria-label="Rechercher un produit, un plat ou un restaurant" className="champ !min-h-14 !rounded-full !pl-12" />
      </form>
      {!show ? (
        <div className="mt-5 flex flex-wrap gap-2">{['Garba', 'Attiéké', 'Alloco', 'Riz', 'Tomate', 'Mangue', 'Kedjenou'].map((w) => <button key={w} className="puce" onClick={() => setQ(w)}>{w}</button>)}</div>
      ) : hits.list.length ? (
        <ul className="mt-4 grid gap-1">
          {hits.list.map((h) => (
            <li key={h.href}><Link href={h.href} onClick={close} className="flex items-center gap-3.5 rounded-2xl p-2 transition hover:bg-white active:scale-[0.99]">
              <span className={`relative h-14 w-14 shrink-0 overflow-hidden ${h.kind === 'Produit' ? 'rounded-xl' : 'rounded-t-full rounded-b-lg'}`}><Photo id={h.image} alt="" sizes="56px" /></span>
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
