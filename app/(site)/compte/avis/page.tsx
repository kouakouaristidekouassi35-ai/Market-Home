import { ReviewForm } from '@/components/order-actions'
import { Vide } from '@/components/ui/bits'
import { Photo } from '@/components/ui/photo'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { date } from '@/lib/format'
export default async function Page() {
  const u = await requireUser()
  const [todo, done] = await forUser(u.id, async (tx) => [await tx`select i.id, i.name, i.image_id, o.number from order_items i join orders o on o.id = i.order_id where o.user_id = ${u.id} and o.status = 'delivered' and num_nonnulls(i.product_id, i.meal_id) > 0 and not exists (select 1 from reviews r where r.order_item_id = i.id) order by o.created_at desc limit 30`,
    await tx`select r.*, i.name from reviews r join order_items i on i.id = r.order_item_id where r.user_id = ${u.id} order by r.created_at desc`] as const)
  return <><h1 className="mb-5 text-3xl text-vert">Mes avis</h1>
    {todo.length > 0 && <ul className="mb-10 grid gap-3 sm:grid-cols-2">{todo.map((i) => <li key={i.id} className="surface p-5"><div className="mb-3 flex items-center gap-3"><span className="relative h-14 w-14 overflow-hidden rounded-xl"><Photo id={i.image_id} alt="" sizes="56px" /></span><span><b>{i.name}</b><span className="prix block text-sm font-normal text-gris">{i.number}</span></span></div><ReviewForm item={i.id} /></li>)}</ul>}
    {done.length > 0 && <><h2 className="mb-3 text-xl text-vert">Déjà donnés</h2><ul className="grid gap-3">{done.map((r) => <li key={r.id} className="surface p-5"><b>{r.name}</b> <span className="prix" aria-label={`${r.rating} sur 5`}>{'★'.repeat(r.rating)}</span><p>{r.body}</p><p className="text-sm text-gris">{date(r.created_at, { dateStyle: 'medium' })} · {r.status === 'published' ? 'Publié' : r.status === 'pending' ? 'En relecture' : 'Non publié'}</p></li>)}</ul></>}
    {!todo.length && !done.length && <Vide titre="Rien à noter pour l’instant">Vous pourrez donner votre avis une fois une commande reçue.</Vide>}</>
}
