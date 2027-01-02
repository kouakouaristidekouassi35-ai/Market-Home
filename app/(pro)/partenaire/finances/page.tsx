import { H1, Stat, Table } from '@/components/pro/frame'
import { requirePartner } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { date, fcfa } from '@/lib/format'
export default async function Page() {
  const u = await requirePartner()
  const { p, sums, rows, payouts } = await forUser(u.id, async (tx) => ({ p: (await tx`select commission_rate::float as rate from partners where id = ${u.partnerId}`)[0], sums: (await tx`select coalesce(sum(base) filter (where payout_id is null), 0)::int as base, coalesce(sum(amount) filter (where payout_id is null), 0)::int as amount from commissions where partner_id = ${u.partnerId}`)[0],
    rows: await tx`select c.*, c.rate::float as rate, o.number from commissions c join orders o on o.id = c.order_id where c.partner_id = ${u.partnerId} order by c.created_at desc limit 100`, payouts: await tx`select * from payouts where partner_id = ${u.partnerId} order by created_at desc` }))
  return <><H1>Commissions et reversements</H1><div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Votre commission" value={`${p.rate.toLocaleString('fr-FR')} %`} /><Stat label="Ventes livrées" value={fcfa(sums.base)} /><Stat label="Commission" value={fcfa(sums.amount)} /><Stat label="À recevoir" value={fcfa(sums.base - sums.amount)} /></div>
    <h2 className="mb-3 text-xl text-vert">Reversements</h2><Table head={['Créé', 'Ventes', 'Commission', 'Net', 'État']} empty={!payouts.length}>{payouts.map((x) => <tr key={x.id}><td>{date(x.created_at)}</td><td className="prix">{fcfa(x.gross)}</td><td className="prix">{fcfa(x.commission)}</td><td className="prix">{fcfa(x.net)}</td><td>{x.status === 'paid' ? `Payé, réf. ${x.reference}` : 'En préparation'}</td></tr>)}</Table>
    <h2 className="mb-3 mt-8 text-xl text-vert">Détail par commande</h2><Table head={['Commande', 'Date', 'Ventes', 'Taux', 'Commission']} empty={!rows.length}>{rows.map((c) => <tr key={c.order_id}><td className="prix">{c.number}</td><td>{date(c.created_at)}</td><td className="prix">{fcfa(c.base)}</td><td className="prix">{c.rate} %</td><td className="prix">{fcfa(c.amount)}</td></tr>)}</Table></>
}
