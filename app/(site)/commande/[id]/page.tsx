import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { AutoRefresh, Cancel, PayAgain } from '@/components/order-actions'
import { addressLine, Badge, Items, Steps } from '@/components/order'
import { Titre } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { METHODS, PAY_STATUS, date, fcfa, minutes, type Method } from '@/lib/format'
import { readOrders } from '@/lib/order-view'
import { expireOrders } from '@/lib/orders'
import { availableMethods, recheck } from '@/lib/payments'
import type { PaymentRow } from '@/lib/payments/types'

export const metadata: Metadata = { title: 'Suivi de commande', robots: { index: false } }
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params
  const u = await requireUser(`/commande/${id}`)
  if (!z.uuid().safeParse(id).success) notFound()
  const [[mine], [wait]] = await forUser(u.id, async (tx) => [await tx`select 1 from checkouts where id = ${id} and user_id = ${u.id}`, await tx<PaymentRow[]>`select * from payments where checkout_id = ${id} and user_id = ${u.id} and status in ('pending','processing') and provider <> 'sandbox' limit 1`] as const)
  if (wait) await recheck(wait)
  if (mine) await expireOrders({ checkoutId: id })
  const [orders, pays] = await forUser(u.id, async (tx) => [await readOrders(tx, tx`o.checkout_id = ${id} and o.user_id = ${u.id}`), await tx`select * from payments where checkout_id = ${id} and user_id = ${u.id} order by created_at desc`] as const)
  if (!orders.length) notFound()
  const pay = pays[0], due = orders.filter((o) => o.status === 'pending'), live = orders.some((o) => !['delivered', 'cancelled'].includes(o.status))
  const failed = pay?.status === 'failed' || ((await searchParams).paiement === 'echec' && due.length > 0)
  const title = due.length ? (failed ? 'Le paiement n’a pas abouti.' : 'En attente de votre paiement.') : orders.every((o) => o.status === 'cancelled') ? 'Commande annulée.' : orders.every((o) => o.status === 'delivered') ? 'Tout est arrivé. Bon appétit !' : 'C’est parti !'
  return (
    <div className="page pt-26 sm:pt-34">
      {live && <AutoRefresh seconds={due.length ? 6 : 15} />}
      <Titre key={title} className="text-[clamp(2.2rem,6vw,4.2rem)] text-vert">{title}</Titre>
      {orders[0].is_sandbox && <p className="etiquette mt-4 bg-orange text-vert-nuit">Commande de test, aucun argent débité</p>}
      {due.length > 0 && <section className="mt-6 rounded-[1.75rem] bg-vert p-6 text-creme"><h2 className="text-xl">{pay && ['pending', 'processing'].includes(pay.status) ? 'Paiement en cours de confirmation' : 'Régler la commande'}</h2><p className="mb-5 mt-1.5 text-creme/85">{fcfa(due.reduce((n, o) => n + o.total, 0))} à régler avant {date(due[0].expires_at!, { timeStyle: 'short' })}. Passé ce délai, les articles sont remis en rayon.</p>
        {pay && ['pending', 'processing'].includes(pay.status) && pay.redirect_url && <a href={pay.redirect_url} className="btn btn-creme mb-4">Reprendre avec {METHODS[pay.method as Method]}</a>}<PayAgain id={id} methods={availableMethods()} /></section>}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {orders.map((o, i) => (
          <article key={o.id} className="surface p-5 sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3"><div>{orders.length > 1 && <p className="text-sm font-bold text-braise">Commande {i + 1} sur {orders.length}</p>}<h2 className="text-xl text-vert">{o.vendor}</h2><p className="prix text-sm font-normal text-gris">{o.number}</p></div><Badge s={o.status} /></div>
            {!['pending', 'cancelled', 'delivered'].includes(o.status) && <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl bg-creme p-4"><p className="text-sm">Code de remise<span className="block text-gris">À donner seulement une fois la commande en main.</span></p><span data-code className="prix text-3xl tracking-[0.12em] text-vert">{o.handover_code}</span></div>}
            <Steps o={o} />
            <div className="my-5 space-y-1 border-y border-sable py-4 text-sm"><p><b>{o.mode === 'delivery' ? 'Livraison' : 'Retrait'}</b> · {minutes(o.eta_min, o.eta_max)} après confirmation</p><p className="text-gris">{o.mode === 'delivery' && o.address ? addressLine(o.address) : o.pickup}</p>{o.note && <p className="text-gris">« {o.note} »</p>}</div>
            <Items o={o} />
            {['pending', 'paid'].includes(o.status) && <div className="mt-5"><Cancel id={o.id} /></div>}
            {o.status === 'delivered' && o.items.some((x) => !x.reviewed) && <Link href="/compte/avis" className="btn btn-petit mt-5">Donner mon avis</Link>}
          </article>
        ))}
      </div>
      {pays.length > 0 && <section className="mt-10"><h2 className="mb-3 text-xl text-vert">Paiements</h2><ul className="surface divide-y divide-sable px-5">{pays.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-sm"><span><b>{METHODS[p.method as Method]}</b> · <span className="prix font-normal">{p.reference}</span><span className="block text-gris">{date(p.created_at)}</span></span><span className="text-right"><span className="prix block">{fcfa(p.amount)}</span>{PAY_STATUS[p.status]}{p.refunded > 0 && ` (${fcfa(p.refunded)})`}</span></li>)}</ul></section>}
      <Link href="/compte/commandes" className="mt-8 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Toutes mes commandes</Link>
    </div>
  )
}
