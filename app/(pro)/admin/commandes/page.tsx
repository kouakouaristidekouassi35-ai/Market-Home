import { OrderList } from '@/components/order-list'
import { AutoRefresh } from '@/components/order-actions'
import { H1, Search } from '@/components/pro/frame'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { STATUS } from '@/lib/format'
import { readOrders } from '@/lib/order-view'
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireStaff('orders'), { q, statut, univers } = await searchParams
  const list = await staff(u.id, (tx) => readOrders(tx, tx`true ${statut && statut in STATUS ? tx`and o.status = ${statut}` : tx``} ${univers === 'food' || univers === 'supermarket' ? tx`and o.universe = ${univers}` : tx``} ${q ? tx`and (o.number ilike ${'%' + q + '%'} or norm(pa.name) like '%' || norm(${q}) || '%' or o.address->>'phone' like ${'%' + q.replace(/\s/g, '') + '%'})` : tx``}`, 100))
  return <><AutoRefresh seconds={30} /><H1>Commandes</H1><Search q={q} placeholder="Numéro, vendeur ou téléphone"><select name="statut" className="champ !w-auto" defaultValue={statut} aria-label="Statut"><option value="">Tous les statuts</option>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><select name="univers" className="champ !w-auto" defaultValue={univers} aria-label="Univers"><option value="">Les deux univers</option><option value="supermarket">Supermarket</option><option value="food">Mark Food</option></select></Search>
    {list.length ? <OrderList list={list} href={(o) => `/admin/commandes/${o.id}`} /> : <p className="surface p-8 text-center text-gris">Aucune commande.</p>}</>
}
