import Link from 'next/link'
import { logout } from '@/app/actions'
import { SideNav } from '../side-nav'
import { Logo } from '../ui/logo'

export function Frame({ title, root, nav, banner, children }: { title: string; root: string; nav: [string, string, number?][]; banner?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 bg-vert text-creme"><div className="page flex h-16 items-center gap-4"><Link href="/" aria-label="Retour au site" className="rounded-full"><Logo /></Link><span className="etiquette hidden bg-creme/15 sm:inline-flex">{title}</span>
        <form action={logout} className="ml-auto"><button className="min-h-11 rounded-full px-3 text-sm font-semibold underline underline-offset-4">Se déconnecter</button></form></div><div className="lisiere lisiere-claire !h-[9px] !bg-[length:72px_9px]" aria-hidden /></header>
      {banner}
      <div className="page grid gap-6 py-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10 lg:py-9"><SideNav label={title} root={root} items={nav} /><main className="min-w-0">{children}</main></div>
    </div>
  )
}
export const H1 = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl text-vert sm:text-4xl">{children}</h1>{action}</div>
export function Stat({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href?: string }) {
  const c = <><span className="text-sm text-gris">{label}</span><b className="prix block truncate text-2xl text-vert sm:text-[1.7rem]">{value}</b>{sub && <span className="text-sm text-gris">{sub}</span>}</>
  return href ? <Link href={href} className="surface block p-4 transition hover:-translate-y-0.5 active:scale-[0.98] sm:p-5">{c}</Link> : <div className="surface p-4 sm:p-5">{c}</div>
}
export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return empty ? <p className="surface p-8 text-center text-gris">Rien à afficher.</p> : (
    <div className="surface overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau"><table className="w-full min-w-[38rem] text-left text-[0.93rem] [&_td]:px-4 [&_td]:py-3 [&_tbody_tr]:border-t [&_tbody_tr]:border-sable/70"><thead><tr>{head.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-gris">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
  )
}
export function Search({ q, children, placeholder = 'Rechercher' }: { q?: string; children?: React.ReactNode; placeholder?: string }) {
  return <form className="mb-4 flex flex-wrap gap-2"><input className="champ min-w-0 !shrink sm:!w-auto sm:flex-1" type="search" name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} />{children}<button className="btn">Filtrer</button></form>
}
export function Pager({ page, pages, params }: { page: number; pages: number; params: Record<string, string | undefined> }) {
  if (pages < 2) return null
  const to = (n: number) => `?${new URLSearchParams({ ...(Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as Record<string, string>), page: String(n) })}`
  return <nav aria-label="Pages" className="mt-5 flex items-center justify-center gap-3">{page > 1 && <Link className="btn btn-petit btn-trait" href={to(page - 1)}>Précédent</Link>}<span className="prix text-sm">Page {page} sur {pages}</span>{page < pages && <Link className="btn btn-petit" href={to(page + 1)}>Suivant</Link>}</nav>
}
