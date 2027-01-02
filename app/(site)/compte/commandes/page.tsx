import Link from 'next/link'
import { OrderList } from '@/components/order-list'
import { Vide } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { getMarche } from '@/lib/catalog'
import { forUser } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page() {
  const [u, marche] = await Promise.all([requireUser(), getMarche()])
  const list = await forUser(u.id, (tx) => readOrders(tx, tx`o.user_id = ${u.id}`, 100))
  return <><h1 className="mb-5 text-3xl text-vert">Mes commandes</h1>{list.length ? <OrderList list={list} href={(o) => `/commande/${o.checkout_id}`} /> : <Vide titre="Pas encore de commande" action={<Link href={marche ? '/supermarket' : '/food'} className="btn">{marche ? 'Faire mes courses' : 'Commander un repas'}</Link>} />}</>
}
