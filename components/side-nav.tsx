'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
export function SideNav({ items, root, label }: { items: [string, string, number?][]; root: string; label: string }) {
  const path = usePathname(), ref = useRef<HTMLElement>(null)
  // Sur téléphone, le menu défile : la page ouverte reste visible
  useEffect(() => { const n = ref.current, a = n?.querySelector<HTMLElement>('[aria-current]'); if (n && a) n.scrollTo({ left: a.offsetLeft - n.offsetLeft - 16, top: a.offsetTop - n.offsetTop - 80 }) }, [path])
  return (
    <nav ref={ref} aria-label={label} className="defile !gap-1.5 lg:sticky lg:top-28 lg:!mx-0 lg:max-h-[calc(100dvh-8rem)] lg:flex-col lg:overflow-y-auto lg:!px-0">
      {items.map(([h, l, n]) => { const on = h === root ? path === h : path === h || path.startsWith(h + '/'); return <Link key={h} href={h} aria-current={on ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-2xl px-4 font-semibold transition active:scale-95 ${on ? 'bg-linear-to-b from-[#15805a] to-[#0d5a3f] text-white shadow-pose' : 'bg-white hover:bg-creme lg:bg-transparent'}`}>{l}{!!n && <span className="prix grid h-5 min-w-5 place-items-center rounded-full bg-lueur px-1.5 text-xs text-vert-nuit">{n}</span>}</Link> })}
    </nav>
  )
}
