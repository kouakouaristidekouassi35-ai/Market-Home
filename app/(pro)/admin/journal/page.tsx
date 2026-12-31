import { H1, Table } from '@/components/pro/frame'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { date } from '@/lib/format'
export default async function Page() {
  const u = await requireStaff('*')
  const list = await staff(u.id, (tx) => tx`select a.*, p.full_name from audit_log a left join profiles p on p.user_id = a.actor_id order by a.id desc limit 200`)
  return <><H1>Journal des opérations</H1><Table head={['Date', 'Auteur', 'Action', 'Élément']} empty={!list.length}>{list.map((l) => <tr key={l.id}><td className="whitespace-nowrap">{date(l.created_at)}</td><td>{l.full_name ?? 'Système'}</td><td>{l.action}</td><td className="text-sm text-gris">{l.entity} {l.entity_id}</td></tr>)}</Table></>
}
