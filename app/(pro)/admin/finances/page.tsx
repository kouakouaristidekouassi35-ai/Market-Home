import { PaidOut, Payout } from '@/components/pro/controls'
import { H1, Table } from '@/components/pro/frame'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { date, fcfa } from '@/lib/format'
export default async function Page() {
  const u = await requireStaff('finance')
  const [due, payouts] = await staff(u.id, async (tx) => [await tx`select p.id, p.name, count(*)::int as n, sum(c.base)::int as base, sum(c.amount)::int as amount from commissions c join partners p on p.id = c.partner_id where c.payout_id is null and not p.is_house group by p.id order by base desc`, await tx`select y.*, p.name from payouts y join partners p on p.id = y.partner_id order by (y.status = 'paid'), y.created_at desc limit 100`] as const)
  return (
    <><H1>Commissions et reversements</H1><p className="mb-6 max-w-2xl text-gris">La commission est calculée quand une commande est remise au client. Les transferts d’argent se font hors du site : cette page prépare les montants et garde leur trace.</p>
      <h2 className="mb-3 text-xl text-vert">À reverser</h2><Table head={['Partenaire', 'Commandes', 'Ventes', 'Commission', 'Net', '']} empty={!due.length}>{due.map((d) => <tr key={d.id}><td className="font-semibold">{d.name}</td><td className="prix">{d.n}</td><td className="prix">{fcfa(d.base)}</td><td className="prix">{fcfa(d.amount)}</td><td className="prix">{fcfa(d.base - d.amount)}</td><td><Payout partner={d.id} /></td></tr>)}</Table>
      <h2 className="mb-3 mt-8 text-xl text-vert">Reversements</h2><Table head={['Partenaire', 'Créé', 'Net', 'État', '']} empty={!payouts.length}>{payouts.map((p) => <tr key={p.id}><td className="font-semibold">{p.name}</td><td>{date(p.created_at)}</td><td className="prix">{fcfa(p.net)}</td><td>{p.status === 'paid' ? `Payé, réf. ${p.reference}` : 'À payer'}</td><td>{p.status === 'pending' && <PaidOut id={p.id} />}</td></tr>)}</Table></>
  )
}
