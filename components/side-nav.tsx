'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
export function SideNav({ items, root, label }: { items: [string, string, number?][]; root: string; label: string }) {
  const path = usePathname()
  return (
    <nav aria-label={label} className="defile !gap-1.5 lg:sticky lg:top-28 lg:!mx-0 lg:max-h-[calc(100dvh-8rem)] lg:flex-col lg:overflow-y-auto lg:!px-0">
      {items.map(([h, l, n]) => { const on = h === root ? path === h : path === h || path.startsWith(h + '/'); return <Link key={h} href={h} aria-current={on ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 font-semibold transition active:scale-95 ${on ? 'bg-vert text-creme' : 'bg-white hover:bg-creme lg:bg-transparent'}`}>{l}{!!n && <span className="prix grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1.5 text-xs text-vert-nuit">{n}</span>}</Link> })}
    </nav>
  )
}
