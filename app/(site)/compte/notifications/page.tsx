import Link from 'next/link'
import { MarkRead } from '@/components/order-actions'
import { Vide } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { date } from '@/lib/format'
export default async function Page() {
  const u = await requireUser()
  const list = await forUser(u.id, (tx) => tx`select * from notifications where user_id = ${u.id} order by created_at desc limit 100`)
  return <><MarkRead /><h1 className="mb-5 text-3xl text-vert">Notifications</h1>{list.length ? <ul className="grid gap-2.5">{list.map((n) => <li key={n.id}><Link href={n.href ?? '/compte'} className={`block rounded-2xl p-4 transition active:scale-[0.99] ${n.read_at ? 'bg-white' : 'bg-orange/20'}`}><b>{n.title}</b><p>{n.body}</p><p className="text-sm text-gris">{date(n.created_at)}</p></Link></li>)}</ul> : <Vide titre="Rien de nouveau">L’avancement de vos commandes s’affichera ici.</Vide>}</>
}
