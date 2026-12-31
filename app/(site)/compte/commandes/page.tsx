import Link from 'next/link'
import { OrderList } from '@/components/order-list'
import { Vide } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page() {
  const u = await requireUser()
  const list = await forUser(u.id, (tx) => readOrders(tx, tx`o.user_id = ${u.id}`, 100))
  return <><h1 className="mb-5 text-3xl text-vert">Mes commandes</h1>{list.length ? <OrderList list={list} href={(o) => `/commande/${o.checkout_id}`} /> : <Vide titre="Pas encore de commande" action={<Link href="/supermarket" className="btn">Faire mes courses</Link>} />}</>
}
