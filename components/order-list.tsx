import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { date, fcfa } from '@/lib/format'
import type { OrderView } from '@/lib/order-view'
import { Badge } from './order'
export function OrderList({ list, href }: { list: OrderView[]; href: (o: OrderView) => string }) {
  return <ul className="grid grid-cols-1 gap-3">{list.map((o) => <li key={o.id}><Link href={href(o)} className="surface group flex items-center gap-4 p-4 transition active:scale-[0.99] sm:p-5"><span className="min-w-0 flex-1"><span className="mb-1 flex flex-wrap items-center gap-2"><Badge s={o.status} />{o.is_sandbox && <span className="etiquette bg-orange/30">Test</span>}</span><b className="block truncate">{o.vendor}</b><span className="block truncate text-sm text-gris">{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</span><span className="text-sm text-gris"><span className="prix font-normal">{o.number}</span> · {date(o.created_at)}</span></span><span className="prix">{fcfa(o.total)}</span><ChevronRight size={18} className="transition-transform group-hover:translate-x-1" /></Link></li>)}</ul>
}
