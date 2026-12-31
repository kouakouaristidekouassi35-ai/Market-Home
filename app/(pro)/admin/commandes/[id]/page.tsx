import { notFound } from 'next/navigation'
import { AdminOrder, Assign } from '@/components/pro/controls'
import { Contact, OrderPage } from '@/components/pro/order-page'
import { can, requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStaff('orders'), { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const [o, d, agents] = await staff(u.id, async (tx) => [(await readOrders(tx, tx`o.id = ${id}`))[0], (await tx`select agent_id from deliveries where order_id = ${id}`)[0], await tx`select a.id, p.full_name || coalesce(', ' || c.name, '') as name from delivery_agents a join profiles p on p.user_id = a.user_id left join cities c on c.id = a.city_id where a.is_active order by 2`] as const)
  if (!o) notFound()
  return <OrderPage o={o} contact={<><Contact o={o} />{o.mode === 'delivery' && ['accepted', 'preparing', 'ready'].includes(o.status) && can(u, 'delivery') && <div className="mt-5 border-t border-sable pt-4"><h3 className="mb-2 font-texte text-base font-bold tracking-normal">Livreur</h3>{agents.length ? <Assign order={id} agent={d?.agent_id ?? null} agents={[...agents] as { id: string; name: string }[]} /> : <p className="text-gris">Aucun livreur actif. Nommez-en un depuis « Clients et équipe ».</p>}</div>}</>}><AdminOrder id={id} status={o.status} mode={o.mode} /></OrderPage>
}
