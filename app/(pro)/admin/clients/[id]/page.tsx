import { notFound } from 'next/navigation'
import { makeAgent, setRoles } from '@/app/pro-actions'
import { Field, Form } from '@/components/form'
import { OrderList } from '@/components/order-list'
import { ResetLink, Suspend } from '@/components/pro/controls'
import { H1 } from '@/components/pro/frame'
import { can, requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStaff('users'), { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { c, orders, roles, cities, agent } = await staff(u.id, async (tx) => ({ c: (await tx`select u.*, p.full_name, array(select role from user_roles where user_id = u.id) as roles from users u join profiles p on p.user_id = u.id where u.id = ${id} and u.status <> 'deleted'`)[0], orders: await readOrders(tx, tx`o.user_id = ${id}`, 20), roles: await tx`select * from roles where cardinality(permissions) > 0 order by label`, cities: await tx`select id, name from cities order by sort`, agent: (await tx`select * from delivery_agents where user_id = ${id}`)[0] }))
  if (!c) notFound()
  return (
    <><H1>{c.full_name}</H1><p className="-mt-4 mb-6 text-gris">{[c.phone, c.email].filter(Boolean).join(', ')}</p>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="surface grid h-fit gap-4 p-5 sm:p-7"><h2 className="text-xl text-vert">Compte</h2><ResetLink id={id} phone={c.phone} />{id !== u.id && <Suspend id={id} status={c.status} />}</section>
        {can(u, 'delivery') && <section className="surface p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">{agent ? 'Livreur' : 'Nommer livreur'}</h2><Form action={makeAgent.bind(null, id)} submit={agent ? 'Mettre à jour' : 'Donner l’accès livreur'} tone="btn-petit"><label className="block"><span className="mb-1.5 block font-semibold">Ville</span><select name="city_id" className="champ" required defaultValue={agent?.city_id ?? ''}><option value="">Choisir</option>{cities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><Field name="vehicle" label="Véhicule" optional value={agent?.vehicle} /></Form></section>}
        {can(u, '*') && <section className="surface p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">Accès à l’administration</h2><Form action={setRoles.bind(null, id)} submit="Enregistrer les rôles" tone="btn-petit">{roles.map((r) => <label key={r.key} className="flex min-h-10 items-center gap-3"><input type="checkbox" name="roles" value={r.key} defaultChecked={c.roles.includes(r.key)} className="h-5 w-5 accent-vert" />{r.label}</label>)}</Form></section>}
      </div>{orders.length > 0 && <><h2 className="mb-3 mt-8 text-xl text-vert">Commandes</h2><OrderList list={orders} href={(o) => `/admin/commandes/${o.id}`} /></>}</>
  )
}
