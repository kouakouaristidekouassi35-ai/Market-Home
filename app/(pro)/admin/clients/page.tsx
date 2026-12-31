import Link from 'next/link'
import { H1, Pager, Search, Table } from '@/components/pro/frame'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { date } from '@/lib/format'
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireStaff('users'), { q, role, page: pg } = await searchParams, page = Math.max(1, Number(pg) || 1)
  const [rows, roles] = await staff(u.id, async (tx) => [await tx`select u.id, p.full_name, u.phone, u.email, u.status, u.created_at, (select string_agg(r.label, ', ' order by r.label) from user_roles x join roles r on r.key = x.role where x.user_id = u.id) as roles, (select count(*)::int from orders o where o.user_id = u.id and o.status not in ('pending','cancelled')) as orders, count(*) over()::int as total
    from users u join profiles p on p.user_id = u.id where u.status <> 'deleted' ${q ? tx`and norm(concat_ws(' ', p.full_name, u.email, u.phone)) like '%' || norm(${q}) || '%'` : tx``} ${role ? tx`and exists (select 1 from user_roles x where x.user_id = u.id and x.role = ${role})` : tx``} order by u.created_at desc limit 40 offset ${(page - 1) * 40}`, await tx`select key, label from roles order by label`] as const)
  return <><H1>Clients et équipe</H1><Search q={q} placeholder="Nom, téléphone ou email"><select name="role" className="champ !w-auto" defaultValue={role} aria-label="Rôle"><option value="">Tous les rôles</option>{roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></Search>
    <Table head={['Nom', 'Contact', 'Rôles', 'Commandes', 'Inscription', '']} empty={!rows.length}>{rows.map((r) => <tr key={r.id}><td className="font-semibold">{r.full_name}{r.status === 'suspended' && <span className="etiquette ml-2 bg-rouge/12 text-rouge">Suspendu</span>}</td><td>{r.phone ?? r.email}</td><td>{r.roles}</td><td className="prix">{r.orders}</td><td>{date(r.created_at, { dateStyle: 'medium' })}</td><td><Link href={`/admin/clients/${r.id}`} className="font-semibold underline underline-offset-4">Ouvrir</Link></td></tr>)}</Table><Pager page={page} pages={Math.ceil((rows[0]?.total ?? 0) / 40)} params={{ q, role }} /></>
}
