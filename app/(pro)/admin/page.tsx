import Link from 'next/link'
import { Sales } from '@/components/pro/chart'
import { H1, Stat, Table } from '@/components/pro/frame'
import { can, requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { fcfa } from '@/lib/format'
import { isLive } from '@/lib/payments'
import { RANGES, salesByDay } from '@/lib/stats'

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireStaff(), sp = await searchParams, days = RANGES.find((r) => String(r) === sp.jours) ?? 30, sb = !isLive()
  const money = can(u, 'finance')
  const { s, series, top } = await staff(u.id, async (tx) => ({
    s: (await tx`with o as (select * from orders where is_sandbox = ${sb} and created_at >= current_date - ${days - 1}::int)
      select coalesce(sum(subtotal) filter (where status not in ('pending','cancelled')), 0)::int as sales, coalesce(sum(subtotal) filter (where universe = 'supermarket' and status not in ('pending','cancelled')), 0)::int as market, coalesce(sum(subtotal) filter (where universe = 'food' and status not in ('pending','cancelled')), 0)::int as food,
        count(*) filter (where status not in ('pending','cancelled'))::int as orders, count(*) filter (where status = 'delivering')::int as delivering, count(*) filter (where mode = 'delivery' and status = 'delivered')::int as delivered,
        (select count(*)::int from users u where status = 'active' and exists (select 1 from user_roles r where r.user_id = u.id and r.role = 'client')) as clients, (select count(*)::int from partners where status = 'approved' and not is_house) as partners,
        (select count(*)::int from payments p where p.is_sandbox = ${sb} and p.status in ('succeeded','refunded','partially_refunded') and p.created_at >= current_date - ${days - 1}::int) as tx, (select coalesce(sum(c.amount), 0)::int from commissions c join orders x on x.id = c.order_id where x.is_sandbox = ${sb} and c.created_at >= current_date - ${days - 1}::int) as commissions from o`)[0],
    series: await salesByDay(tx, days, sb),
    top: await tx`select i.name, pa.name as vendor, sum(i.qty)::int as qty, sum(i.total)::int as total from order_items i join orders o on o.id = i.order_id join partners pa on pa.id = o.partner_id where o.is_sandbox = ${sb} and o.status not in ('pending','cancelled') and o.created_at >= current_date - ${days - 1}::int group by 1, 2 order by total desc limit 8`,
  }))
  return (
    <>
      <H1 action={<nav aria-label="Période" className="flex gap-1.5">{RANGES.map((r) => <Link key={r} href={`?jours=${r}`} className="puce" aria-current={r === days}>{r} jours</Link>)}</nav>}>Tableau de bord</H1>
      {sb && <p className="etiquette mb-4 bg-orange/40">Chiffres issus de commandes de test</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {money && <><Stat label="Ventes, hors livraison" value={fcfa(s.sales)} /><Stat label="Market Place" value={fcfa(s.market)} /><Stat label="Mark Food" value={fcfa(s.food)} /><Stat label="Commissions" value={fcfa(s.commissions)} /></>}
        <Stat label="Commandes payées" value={s.orders} href="/admin/commandes" /><Stat label="Transactions réussies" value={s.tx} /><Stat label="Livraisons" value={s.delivered} sub={`${s.delivering} en route`} /><Stat label="Clients actifs" value={s.clients} /><Stat label="Partenaires validés" value={s.partners} />
      </div>
      {money && <section className="surface mt-6 p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">Ventes par jour</h2><Sales days={series} /></section>}
      <h2 className="mb-3 mt-8 text-xl text-vert">Articles les plus vendus</h2>
      <Table head={['Article', 'Vendeur', 'Quantité', 'Montant']} empty={!top.length}>{top.map((t) => <tr key={t.name + t.vendor}><td className="font-semibold">{t.name}</td><td>{t.vendor}</td><td className="prix">{t.qty}</td><td className="prix">{fcfa(t.total)}</td></tr>)}</Table>
    </>
  )
}
