import Link from 'next/link'
import { OrderList } from '@/components/order-list'
import { Vide } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page() {
  const u = await requireUser()
  const { live, n } = await forUser(u.id, async (tx) => ({ live: await readOrders(tx, tx`o.user_id = ${u.id} and o.status not in ('delivered','cancelled')`, 10), n: (await tx`select (select count(*) from orders where user_id = ${u.id})::int as orders, (select count(*) from favorites where user_id = ${u.id})::int as favs, (select count(*) from addresses where user_id = ${u.id})::int as addrs`)[0] }))
  return (
    <div className="space-y-8">
      <section><h1 className="mb-4 text-3xl text-vert">En cours</h1>{live.length ? <OrderList list={live} href={(o) => `/commande/${o.checkout_id}`} /> : <Vide titre="Aucune commande en cours" action={<Link href="/food" className="btn">Une petite faim ?</Link>} />}</section>
      <ul className="grid gap-3 sm:grid-cols-3">{([['/compte/commandes', n.orders, n.orders > 1 ? 'commandes' : 'commande'], ['/compte/favoris', n.favs, n.favs > 1 ? 'favoris' : 'favori'], ['/compte/adresses', n.addrs, n.addrs > 1 ? 'adresses' : 'adresse']] as const).map(([h, v, l]) => <li key={h}><Link href={h} className="surface block p-5 transition active:scale-95"><b className="prix block text-3xl text-vert">{v}</b>{l}</Link></li>)}</ul>
    </div>
  )
}
