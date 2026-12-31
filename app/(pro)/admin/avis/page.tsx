import { Moderate } from '@/components/pro/controls'
import { H1, Table } from '@/components/pro/frame'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { date } from '@/lib/format'
export default async function Page() {
  const u = await requireStaff('content')
  const list = await staff(u.id, (tx) => tx`select r.*, i.name, p.full_name from reviews r join order_items i on i.id = r.order_item_id join profiles p on p.user_id = r.user_id order by (r.status = 'pending') desc, r.created_at desc limit 200`)
  return <><H1>Avis clients</H1><Table head={['Article', 'Note', 'Commentaire', 'Client', 'État', '']} empty={!list.length}>{list.map((r) => <tr key={r.id}><td className="font-semibold">{r.name}</td><td className="prix">{r.rating}/5</td><td className="max-w-sm">{r.body}</td><td>{r.full_name}<span className="block text-xs text-gris">{date(r.created_at)}</span></td><td>{{ pending: 'À relire', published: 'Publié', hidden: 'Masqué' }[r.status as string]}</td><td><Moderate id={r.id} status={r.status} /></td></tr>)}</Table></>
}
