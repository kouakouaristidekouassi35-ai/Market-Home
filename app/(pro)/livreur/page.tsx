import type { Metadata } from 'next'
import Link from 'next/link'
import { AutoRefresh } from '@/components/order-actions'
import { Badge } from '@/components/order'
import { AgentOrder } from '@/components/pro/controls'
import { Frame, H1 } from '@/components/pro/frame'
import { Contact } from '@/components/pro/order-page'
import { requireAgent } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { date } from '@/lib/format'
import { readOrders } from '@/lib/order-view'

export const metadata: Metadata = { title: 'Espace livreur' }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireAgent(), old = (await searchParams).vue === 'historique'
  const { list, places } = await forUser(u.id, async (tx) => ({ list: await readOrders(tx, tx`exists (select 1 from deliveries d where d.order_id = o.id and d.agent_id = ${u.agentId}) and ${old ? tx`o.status in ('delivered','cancelled')` : tx`o.status in ('accepted','preparing','ready','delivering')`}`, 60), places: await tx`select p.id, coalesce(r.address, p.address) as address, c.name as city from partners p left join restaurants r on r.partner_id = p.id left join cities c on c.id = p.city_id where p.id in (select partner_id from orders)` }))
  return (
    <Frame title="Espace livreur" root="/livreur" nav={[['/livreur', 'Mes livraisons'], ['/compte', 'Mon compte']]}><AutoRefresh seconds={20} />
      <H1 action={<nav className="flex gap-1.5" aria-label="Vue"><Link href="?" className="puce" aria-current={!old}>En cours</Link><Link href="?vue=historique" className="puce" aria-current={old}>Historique</Link></nav>}>Bonjour {u.name.split(' ')[0]}</H1>
      {!list.length && <p className="surface p-8 text-center text-gris">{old ? 'Aucune livraison terminée.' : 'Aucune livraison en cours. Cette page se met à jour toute seule.'}</p>}
      <ul className="grid gap-5 lg:grid-cols-2">{list.map((o) => { const v = places.find((p) => p.id === o.partner_id); return (
        <li key={o.id} className="surface p-5 sm:p-6"><div className="mb-4 flex items-center justify-between gap-3"><b className="prix">{o.number}</b><Badge s={o.status} /></div>
          {old ? <p className="text-gris">{o.vendor} · {date(o.created_at)}</p> : <><div className="mb-4 border-l-4 border-orange pl-4"><p className="text-sm text-gris">À récupérer chez</p><p className="font-bold">{o.vendor}</p><p>{v?.address ? `${v.address}, ${v.city}` : v?.city}</p>{o.vendor_phone && <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={`tel:${o.vendor_phone}`}>{o.vendor_phone}</a>}</div>
            <div className="mb-4 border-l-4 border-vert pl-4"><p className="text-sm text-gris">À livrer à</p><Contact o={o} />{o.note && <p className="mt-2 rounded-xl bg-orange/20 p-3">« {o.note} »</p>}</div><p className="mb-4 text-sm text-gris">{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</p><AgentOrder id={o.id} status={o.status} /></>}</li>) })}</ul>
    </Frame>
  )
}
