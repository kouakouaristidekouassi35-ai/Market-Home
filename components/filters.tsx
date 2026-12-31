'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Modal } from './shell'
import { Photo } from './ui/photo'

type Cat = { id: number; name: string; slug: string; image_id: string | null; count: number }
/** Tous les filtres vivent dans l'adresse : partageables, et le bouton retour fonctionne. */
export function Filters({ cats, total, noun, sorts, toggles, children }: {
  cats: Cat[]; total: number; noun: [string, string]; sorts: [string, string][]; toggles: [string, string][]; children: React.ReactNode
}) {
  const params = useSearchParams(), path = usePathname(), router = useRouter()
  const [busy, start] = useTransition()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState(params.get('q') ?? '')
  const bar = useRef<HTMLDivElement>(null)
  const cat = params.get('cat')
  const link = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(params)
    n.delete('page')
    for (const [k, v] of Object.entries(patch)) if (v) n.set(k, v); else n.delete(k)
    return n.size ? `${path}?${n}` : path
  }
  const go = (patch: Record<string, string | null>) => start(() => router.replace(link(patch), { scroll: false }))
  useEffect(() => { bar.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [cat])
  const active = ['min', 'max', 'q', ...toggles.map((t) => t[0])].filter((k) => params.get(k))
  return (
    <>
      <div ref={bar} className="defile !gap-2 py-1">
        <Link href={link({ cat: null })} replace scroll={false} aria-current={!cat} className="puce">Tout</Link>
        {cats.map((c) => (
          <Link key={c.id} href={link({ cat: c.slug })} replace scroll={false} aria-current={cat === c.slug} className={`puce ${c.image_id ? '!pl-1.5' : ''}`}>
            {c.image_id && <span className="relative h-8 w-8 overflow-hidden rounded-full"><Photo id={c.image_id} alt="" sizes="32px" /></span>}{c.name}
          </Link>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <p className="mr-auto font-semibold" aria-live="polite">{total} {total > 1 ? noun[1] : noun[0]}</p>
        <button className="puce" onClick={() => setOpen(true)}><SlidersHorizontal size={16} /> Filtrer{active.length > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-orange text-xs text-vert-nuit">{active.length}</span>}</button>
        <label className="puce min-w-0 !pr-2"><span className="sr-only">Trier par</span>
          <select className="w-24 min-w-0 bg-transparent sm:w-auto pr-1 font-semibold outline-none" value={params.get('tri') ?? ''} onChange={(e) => go({ tri: e.target.value || null })}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      {active.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {active.map((k) => <button key={k} onClick={() => { if (k === 'q') setQ(''); go({ [k]: null }) }} className="etiquette !min-h-9 bg-vert/10 !px-3 text-vert" aria-label="Retirer ce filtre">
            {k === 'min' ? `Dès ${params.get(k)} FCFA` : k === 'max' ? `Jusqu’à ${params.get(k)} FCFA` : k === 'q' ? `« ${params.get(k)} »` : toggles.find((t) => t[0] === k)?.[1]} <X size={13} /></button>)}
          <button onClick={() => { setQ(''); go(Object.fromEntries(active.map((k) => [k, null]))) }} className="min-h-9 px-2 text-sm font-semibold underline underline-offset-4">Tout effacer</button>
        </div>
      )}
      <div aria-busy={busy} className={`mt-7 transition duration-300 ${busy ? 'translate-y-1 opacity-40' : ''}`}>{children}</div>
      {open && (
        <Modal label="Affiner" close={() => setOpen(false)}>
          <form className="grid gap-5" onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget), n = (k: string) => { const v = parseInt(String(f.get(k)), 10); return v > 0 ? String(v) : null }
            go({ q: q.trim() || null, min: n('min'), max: n('max'), ...Object.fromEntries(toggles.map(([k]) => [k, f.get(k) ? '1' : null])) })
            setOpen(false)
          }}>
            <label className="relative block"><span className="mb-1.5 block font-semibold">Mot-clé</span><Search size={18} className="absolute bottom-4 left-4 text-gris" /><input className="champ !pl-11" value={q} onChange={(e) => setQ(e.target.value)} type="search" /></label>
            <fieldset><legend className="mb-1.5 font-semibold">Prix, en FCFA</legend><div className="grid grid-cols-2 gap-3">
              <input className="champ" name="min" type="number" inputMode="numeric" min={0} step={50} placeholder="Minimum" aria-label="Prix minimum" defaultValue={params.get('min') ?? ''} />
              <input className="champ" name="max" type="number" inputMode="numeric" min={0} step={50} placeholder="Maximum" aria-label="Prix maximum" defaultValue={params.get('max') ?? ''} /></div></fieldset>
            <div className="flex flex-wrap gap-2">{toggles.map(([k, l]) => <label key={k} className="puce cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange"><input type="checkbox" name={k} defaultChecked={!!params.get(k)} className="sr-only" />{l}</label>)}</div>
            <button className="btn">Voir les résultats</button>
          </form>
        </Modal>
      )}
    </>
  )
}
export function Pages({ page, pages }: { page: number; pages: number }) {
  const params = useSearchParams(), path = usePathname()
  if (pages < 2) return null
  const to = (n: number) => { const s = new URLSearchParams(params); if (n > 1) s.set('page', String(n)); else s.delete('page'); return `${path}?${s}` }
  return (
    <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-3">
      {page > 1 && <Link className="btn btn-trait btn-petit" href={to(page - 1)}>Précédent</Link>}<span className="prix text-sm">Page {page} sur {pages}</span>{page < pages && <Link className="btn btn-petit" href={to(page + 1)}>Suivant</Link>}
    </nav>
  )
}
