import { trySaspay } from '@/app/pro-actions'
import { Field, Form } from '@/components/form'
import { Refunded } from '@/components/pro/controls'
import { H1, Search, Table } from '@/components/pro/frame'
import { can, requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { METHODS, PAY_STATUS, date, fcfa, type Method } from '@/lib/format'
import { availableMethods } from '@/lib/payments'
import { TRIAL, keyShape, readRates, readTrial, trialReady } from '@/lib/payments/saspay'
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireStaff('finance'), { q, statut } = await searchParams
  const { pays, refunds, events, trial } = await staff(u.id, async (tx) => ({
    pays: await tx`select p.*, pr.full_name from payments p join profiles pr on pr.user_id = p.user_id where true ${q ? tx`and (p.reference ilike ${'%' + q + '%'} or norm(pr.full_name) like '%' || norm(${q}) || '%')` : tx``} ${statut && statut in PAY_STATUS ? tx`and p.status = ${statut}` : tx``} order by p.created_at desc limit 100`,
    refunds: await tx`select r.*, o.number, p.reference, p.method from refunds r left join orders o on o.id = r.order_id join payments p on p.id = r.payment_id order by (r.status = 'succeeded'), r.created_at desc limit 50`,
    events: await tx`select e.*, p.reference from payment_events e left join payments p on p.id = e.payment_id order by e.id desc limit 30`,
    trial: (await tx`select entity_id, created_at from audit_log where action = 'saspay.essai' order by id desc limit 1`)[0],
  }))
  const boss = can(u, '*') && trialReady(), why = (e: unknown) => { console.error('Essai SasPay', e); return { error: String((e as Error).message).slice(0, 300) } }
  const [read, rates] = boss ? await Promise.all([trial ? readTrial(trial.entity_id).catch(why) : null, readRates().catch(why)]) : [null, null]
  const result = read && !('error' in read) ? read : null, fault = read && 'error' in read ? read.error : null
  return (
    <><H1>Paiements</H1><ul className="mb-6 flex flex-wrap gap-2">{availableMethods().map((m) => <li key={m.key} className={`etiquette ${m.available ? 'bg-vert text-creme' : 'bg-sable/70'}`}>{m.label} : {m.available ? 'actif' : 'non configuré'}</li>)}</ul>
      {boss && <section className="surface mb-8 p-5 sm:p-7"><h2 className="text-xl text-vert">Essai réel SasPay</h2><p className="mb-4 mt-1.5 max-w-xl text-gris">Un vrai paiement de {fcfa(TRIAL)} depuis votre téléphone, pour vérifier la clé et voir les frais exacts. L’argent va sur votre compte SasPay. Il ne crée ni commande ni abonnement.</p>
        {trial && <div className="mb-5 rounded-2xl bg-creme p-4"><p className="font-semibold">Essai du {date(trial.created_at)} : {!result ? 'état illisible chez SasPay.' : result.paid ? 'payé, tout fonctionne.' : `pas encore payé (${result.status}).`}</p>{fault && <p className="mt-1.5 break-words text-sm text-gris">{fault}</p>}
          {result?.paid && <dl className="mt-3 grid max-w-xs grid-cols-[1fr_auto] gap-y-1.5">{([['Montant', result.amount], ['Frais SasPay', result.fee], ['Débité au client', result.debited], ['Reçu', result.net]] as const).map(([l, v]) => <div key={l} className="contents"><dt>{l}</dt><dd className="prix text-right">{v == null ? 'non précisé' : fcfa(v)}</dd></div>)}</dl>}</div>}
        {rates && <div className="mb-5"><h3 className="font-semibold">Vos tarifs SasPay, Côte d’Ivoire</h3>{'error' in rates ? <p className="mt-1.5 break-words text-sm text-gris">Tarifs illisibles : {rates.error}<br />Clé enregistrée : {keyShape()}.</p> : !rates.length ? <p className="mt-1.5 text-gris">SasPay n’annonce aucun tarif pour la Côte d’Ivoire.</p> : <ul className="mt-1.5 grid max-w-md gap-1">{rates.map((x) => <li key={x.name}>{x.name} : {!x.available ? 'non disponible' : x.tiers.length ? x.tiers.map((t) => `${t.percent ?? 0} %${t.fixed ? ` + ${fcfa(t.fixed)}` : ''}${x.tiers.length > 1 && t.min != null ? ` dès ${fcfa(t.min)}` : ''}`).join(', ') : 'tarif non précisé'}</li>)}</ul>}</div>}
        <Form action={trySaspay} submit={`Payer ${fcfa(TRIAL)} pour de vrai`} className="grid max-w-sm gap-4"><Field name="email" label="Votre email, pour le reçu" type="email" autoComplete="email" /></Form></section>}
      {refunds.length > 0 && <section className="mb-8"><h2 className="mb-3 text-xl text-vert">Remboursements</h2><Table head={['Commande', 'Paiement', 'Montant', 'État', '']}>{refunds.map((r) => <tr key={r.id}><td className="prix">{r.number ?? 'Double paiement'}</td><td>{METHODS[r.method as Method]}<span className="prix block text-xs font-normal">{r.reference}</span></td><td className="prix">{fcfa(r.amount)}</td><td>{r.status === 'succeeded' ? 'Effectué' : r.status === 'failed' ? 'Échec' : 'À traiter'}{r.error && <span className="block max-w-xs text-xs text-gris">{r.error}</span>}</td><td>{r.status !== 'succeeded' && <Refunded id={r.id} />}</td></tr>)}</Table></section>}
      <Search q={q} placeholder="Référence ou client"><select name="statut" className="champ !w-auto" defaultValue={statut} aria-label="Statut"><option value="">Tous les statuts</option>{Object.entries(PAY_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Search>
      <Table head={['Référence', 'Client', 'Moyen', 'Montant', 'Statut', 'Date']} empty={!pays.length}>{pays.map((p) => <tr key={p.id}><td className="prix text-sm">{p.reference}{p.is_sandbox && <span className="etiquette ml-2 bg-orange/30">Test</span>}</td><td>{p.full_name}</td><td>{METHODS[p.method as Method]}</td><td className="prix">{fcfa(p.amount)}</td><td>{PAY_STATUS[p.status]}{p.error && <span className="block text-xs text-gris">{p.error}</span>}</td><td>{date(p.created_at)}</td></tr>)}</Table>
      <h2 className="mb-3 mt-8 text-xl text-vert">Derniers messages des prestataires</h2><Table head={['Reçu', 'Prestataire', 'Type', 'Référence', 'Traitement']} empty={!events.length}>{events.map((e) => <tr key={e.id}><td>{date(e.received_at)}</td><td>{e.provider}</td><td>{e.type}</td><td className="prix text-sm">{e.reference}</td><td>{e.outcome}</td></tr>)}</Table></>
  )
}
