import Link from 'next/link'
import { PaidOut, Payout } from '@/components/pro/controls'
import { H1, Table } from '@/components/pro/frame'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { METHODS, PAY_STATUS, date, fcfa, type Method } from '@/lib/format'
import { isLive } from '@/lib/payments'
export default async function Page() {
  const u = await requireStaff('finance')
  const [due, payouts, subs, total] = await staff(u.id, async (tx) => [await tx`select p.id, p.name, count(*)::int as n, sum(c.base)::int as base, sum(c.amount)::int as amount from commissions c join partners p on p.id = c.partner_id where c.payout_id is null and not p.is_house group by p.id order by base desc`, await tx`select y.*, p.name from payouts y join partners p on p.id = y.partner_id order by (y.status = 'paid'), y.created_at desc limit 100`,
    await tx`select s.*, p.name from subscriptions s join partners p on p.id = s.partner_id order by s.created_at desc limit 60`,
    (await tx`select coalesce(sum(amount) filter (where status = 'succeeded' and updated_at >= date_trunc('month', now())), 0)::int as month, (select count(*)::int from partners where paid_until > now() and status = 'approved') as active from subscriptions where is_sandbox = ${!isLive()}`)[0]] as const)
  return (
    <><H1>Abonnements, commissions et reversements</H1><p className="mb-6 max-w-2xl text-gris">La commission est calculée quand une commande est remise au client. Les transferts d’argent se font hors du site : cette page prépare les montants et garde leur trace.</p>
      <h2 className="mb-3 text-xl text-vert">À reverser</h2><Table head={['Partenaire', 'Commandes', 'Ventes', 'Commission', 'Net', '']} empty={!due.length}>{due.map((d) => <tr key={d.id}><td className="font-semibold">{d.name}</td><td className="prix">{d.n}</td><td className="prix">{fcfa(d.base)}</td><td className="prix">{fcfa(d.amount)}</td><td className="prix">{fcfa(d.base - d.amount)}</td><td><Payout partner={d.id} /></td></tr>)}</Table>
      <h2 className="mb-3 mt-8 text-xl text-vert">Reversements</h2><Table head={['Partenaire', 'Créé', 'Net', 'État', '']} empty={!payouts.length}>{payouts.map((p) => <tr key={p.id}><td className="font-semibold">{p.name}</td><td>{date(p.created_at)}</td><td className="prix">{fcfa(p.net)}</td><td>{p.status === 'paid' ? `Payé, réf. ${p.reference}` : 'À payer'}</td><td>{p.status === 'pending' && <PaidOut id={p.id} />}</td></tr>)}</Table>
      <h2 className="mb-1 mt-8 text-xl text-vert">Abonnements vendeurs</h2><p className="mb-3 text-gris">{total.active} en cours, {fcfa(total.month)} encaissés ce mois-ci{!isLive() && ' en mode test'}. Le prix se règle dans <Link className="underline" href="/admin/gerer/reglages">Réglages</Link>.</p>
      <Table head={['Vendeur', 'Date', 'Référence', 'Moyen', 'Montant', 'Fin', 'État']} empty={!subs.length}>{subs.map((s) => <tr key={s.id}><td className="font-semibold">{s.name}</td><td>{date(s.created_at)}</td><td className="prix text-sm">{s.reference}{s.is_sandbox && <span className="etiquette ml-2 bg-orange/30">Test</span>}</td><td>{METHODS[s.method as Method]}</td><td className="prix">{fcfa(s.amount)}</td><td>{s.period_end ? date(s.period_end, { dateStyle: 'medium' }) : '–'}</td><td>{PAY_STATUS[s.status]}</td></tr>)}</Table></>
  )
}
