import { Check, FlaskConical } from 'lucide-react'
import { AutoRefresh } from '@/components/order-actions'
import { H1, Table } from '@/components/pro/frame'
import { Subscribe } from '@/components/pro/subscribe'
import { requirePartner } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { METHODS, PAY_STATUS, date, fcfa, isRestaurantType, type Method } from '@/lib/format'
import { availableMethods, isLive, recheck } from '@/lib/payments'
import { readPrice } from '@/lib/payments/subscriptions'
import type { Charge } from '@/lib/payments/types'

const day = (d: Date) => date(d, { dateStyle: 'long' })
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requirePartner(), { paiement } = await searchParams
  const [wait] = await forUser(u.id, (tx) => tx<Charge[]>`select * from subscriptions where partner_id = ${u.partnerId} and status in ('pending','processing') and provider <> 'sandbox' limit 1`)
  if (wait) await recheck(wait)
  const { p, list } = await forUser(u.id, async (tx) => ({
    p: (await tx`select type, setting('market_place') = 'non' as ferme, status, is_house or is_demo as free, paid_until, coalesce(paid_until > now() and paid_until = free_until, false) as offert, coalesce(paid_until > now(), false) as active, commission_rate::float as rate, setting('abonnement_vendeur') as price from partners where id = ${u.partnerId}`)[0],
    list: await tx`select * from subscriptions where partner_id = ${u.partnerId} order by created_at desc limit 24`,
  }))
  const open = list.find((s) => ['pending', 'processing'].includes(s.status)), price = fcfa(readPrice(p.price)), methods = availableMethods()
  if (p.free) return <><H1>Abonnement</H1><p className="surface p-6">Ce commerce est dispensé d’abonnement.</p></>
  if (p.ferme && !isRestaurantType(p.type)) return <><H1>Abonnement</H1><p className="surface p-6">Le Market Place est fermé pour le moment : vous n’avez rien à payer. Votre catalogue est conservé.</p></>
  return (
    <><H1>Abonnement</H1>
      {open && <AutoRefresh seconds={8} />}
      {paiement === 'echec' && !open && <p role="alert" className="mb-5 rounded-2xl bg-rouge/10 p-4 font-semibold text-rouge">Le paiement n’a pas abouti. Vous pouvez réessayer.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-[1.75rem] bg-vert p-6 text-creme sm:p-8">
          <h2 className="text-xl">{p.offert ? `Offert jusqu’au ${day(p.paid_until)}` : p.active ? `En vente jusqu’au ${day(p.paid_until)}` : p.paid_until ? `Terminé depuis le ${day(p.paid_until)}` : 'Commencez à vendre'}</h2>
          <p className="prix mt-3 text-4xl">{price}<span className="text-base font-normal"> par mois{p.offert && ', ensuite'}</span></p>
          {p.status !== 'approved' ? <p className="mt-4 rounded-2xl bg-white/12 p-4">{p.status === 'pending' ? 'Rien à payer pour l’instant. L’abonnement se règle une fois votre dossier validé par Market Home.' : 'Votre commerce n’est pas validé : l’abonnement ne peut pas être réglé.'}</p>
            : <div className="mt-5">
              <p className="mb-3 font-semibold">{p.offert ? 'Payer le mois suivant avec' : p.active ? 'Ajouter un mois avec' : 'Payer un mois avec'}</p>
              {!isLive() && <p className="mb-4 flex gap-3 rounded-2xl bg-white/12 p-4 text-sm"><FlaskConical size={20} className="shrink-0" /><span><b>Paiement de test.</b> Aucun argent ne sera débité.</span></p>}
              {methods.some((m) => m.available) ? <Subscribe methods={methods} /> : <p className="rounded-2xl bg-white/12 p-4">Le paiement en ligne n’est pas encore ouvert. Vous serez prévenu dès qu’il l’est.</p>}
              {open?.redirect_url && <a href={open.redirect_url} className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Reprendre le paiement en cours</a>}
            </div>}
        </section>
        <section className="surface p-6 sm:p-8"><h2 className="mb-4 text-xl text-vert">Comment ça marche</h2>
          <ul className="space-y-3">{['L’inscription et le compte sont gratuits.', 'L’abonnement met vos articles en vente pendant un mois.', `Market Home garde ${p.rate.toLocaleString('fr-FR')} % du prix des articles vendus, hors livraison.`, 'Aucun prélèvement automatique : vous renouvelez vous-même, et nous vous prévenons cinq jours avant la fin.', 'Sans abonnement, votre catalogue est conservé mais n’est plus proposé aux clients.'].map((x) => <li key={x} className="flex gap-3"><Check size={20} className="mt-0.5 shrink-0 text-vert" />{x}</li>)}</ul></section>
      </div>
      {list.length > 0 && <><h2 className="mb-3 mt-8 text-xl text-vert">Paiements</h2><Table head={['Date', 'Référence', 'Moyen', 'Montant', 'Période', 'État']}>{list.map((s) => <tr key={s.id}><td>{date(s.created_at)}</td><td className="prix text-sm">{s.reference}{s.is_sandbox && <span className="etiquette ml-2 bg-orange/30">Test</span>}</td><td>{METHODS[s.method as Method]}</td><td className="prix">{fcfa(s.amount)}</td><td>{s.period_end ? `${date(s.period_start, { dateStyle: 'short' })} au ${date(s.period_end, { dateStyle: 'short' })}` : '–'}</td><td>{PAY_STATUS[s.status]}</td></tr>)}</Table></>}</>
  )
}
