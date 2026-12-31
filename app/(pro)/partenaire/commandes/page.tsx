import Link from 'next/link'
import { AutoRefresh } from '@/components/order-actions'
import { OrderList } from '@/components/order-list'
import { H1 } from '@/components/pro/frame'
import { requirePartner } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requirePartner(), old = (await searchParams).vue === 'historique'
  const list = await forUser(u.id, (tx) => readOrders(tx, tx`o.partner_id = ${u.partnerId} and ${old ? tx`o.status in ('delivered','cancelled')` : tx`o.status in ('paid','accepted','preparing','ready','delivering')`}`, 100))
  return <><AutoRefresh seconds={20} /><H1 action={<nav className="flex gap-1.5" aria-label="Vue"><Link href="?" className="puce" aria-current={!old}>En cours</Link><Link href="?vue=historique" className="puce" aria-current={old}>Historique</Link></nav>}>Commandes</H1>{list.length ? <OrderList list={list} href={(o) => `/partenaire/commandes/${o.id}`} /> : <p className="surface p-8 text-center text-gris">{old ? 'Aucune commande terminée.' : 'Aucune commande en cours. Cette page se met à jour toute seule.'}</p>}</>
}
