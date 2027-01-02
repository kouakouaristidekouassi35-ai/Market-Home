import Link from 'next/link'
import { Sales } from '@/components/pro/chart'
import { H1, Stat, Table } from '@/components/pro/frame'
import { requirePartner } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { fcfa } from '@/lib/format'
import { isLive } from '@/lib/payments'
import { RANGES, salesByDay } from '@/lib/stats'
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requirePartner(), sp = await searchParams, days = RANGES.find((r) => String(r) === sp.jours) ?? 30, sb = !isLive()
  const { s, series, low } = await forUser(u.id, async (tx) => ({
    s: (await tx`select coalesce(sum(subtotal) filter (where status not in ('pending','cancelled')), 0)::int as sales, count(*) filter (where status not in ('pending','cancelled'))::int as orders, count(*) filter (where status in ('paid','accepted','preparing'))::int as todo, count(*) filter (where status = 'cancelled')::int as cancelled,
      (select coalesce(sum(base - amount), 0)::int from commissions where partner_id = ${u.partnerId} and payout_id is null) as due from orders where partner_id = ${u.partnerId} and is_sandbox = ${sb} and created_at >= current_date - ${days - 1}::int`)[0],
    series: await salesByDay(tx, days, sb, u.partnerId), low: await tx`select p.id, p.name, v.label, v.stock from v_variants v join products p on p.id = v.product_id where v.partner_id = ${u.partnerId} and p.is_active and v.stock <= v.low_threshold order by v.stock, p.name limit 20`,
  }))
  const one = series.some((d) => d.market) ? (series.some((d) => d.food) ? undefined : 'market') : series.some((d) => d.food) ? 'food' : undefined
  return (
    <><H1 action={<nav aria-label="Période" className="flex gap-1.5">{RANGES.map((r) => <Link key={r} href={`?jours=${r}`} className="puce" aria-current={r === days}>{r} jours</Link>)}</nav>}>Tableau de bord</H1>
      {sp.bienvenue && <p className="mb-5 rounded-2xl bg-vert p-5 text-creme"><b>Candidature envoyée.</b> Nous examinons vos justificatifs. En attendant, complétez votre fiche et votre catalogue.</p>}
      {sb && <p className="etiquette mb-4 bg-orange/40">Chiffres issus de commandes de test</p>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><Stat label="Ventes" value={fcfa(s.sales)} /><Stat label="Commandes" value={s.orders} sub={s.cancelled ? `${s.cancelled} annulées` : undefined} /><Stat label="À traiter" value={s.todo} href="/partenaire/commandes" /><Stat label="À recevoir" value={fcfa(s.due)} href="/partenaire/finances" /></div>
      <section className="surface mt-6 p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">Ventes par jour</h2><Sales days={series} single={one} /></section>
      {low.length > 0 && <><h2 className="mb-3 mt-8 text-xl text-vert">Stocks à surveiller</h2><Table head={['Produit', 'Format', 'Disponible', '']}>{low.map((l, i) => <tr key={i}><td className="font-semibold">{l.name}</td><td>{l.label}</td><td className={`prix ${l.stock ? '' : 'text-rouge'}`}>{l.stock || 'Rupture'}</td><td><Link className="font-semibold underline underline-offset-4" href={`/partenaire/gerer/produits/${l.id}`}>Réapprovisionner</Link></td></tr>)}</Table></>}</>
  )
}
