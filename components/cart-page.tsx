'use client'
import Link from 'next/link'
import { AnimatePresence } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { fcfa } from '@/lib/format'
import { DeliveryLine, GroupHead, Line, useCart } from './cart'
import { Titre, Vide } from './ui/bits'

export function CartPage() {
  const { cart, marche, busy } = useCart()
  const fees = cart.groups.every((g) => g.quote) ? cart.groups.reduce((n, g) => n + g.quote!.fee, 0) : null
  return (
    <div className="page pt-26 sm:pt-34">
      <Titre className="mb-8 text-[clamp(2.2rem,6vw,4.2rem)] text-vert">Votre panier</Titre>
      {!cart.count ? <Vide titre="Rien dans le sac pour l’instant" action={<div className="flex flex-wrap justify-center gap-3">{marche && <Link className="btn" href="/supermarket">Faire mes courses</Link>}<Link className="btn btn-vif" href="/food">Commander un repas</Link></div>}>{marche ? 'Courses et repas se retrouvent ici, dans un seul panier.' : 'Vos plats se retrouvent ici, même de plusieurs restaurants.'}</Vide> : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_23rem] lg:gap-10">
          <div className="space-y-5">
            {cart.groups.map((g, i) => (
              <section key={g.key} className="surface p-5 sm:p-6"><GroupHead g={g} n={i + 1} total={cart.groups.length} />
                <ul className="mt-1 divide-y divide-sable/70"><AnimatePresence initial={false}>{g.items.map((x) => <Line key={x.id} item={x} />)}</AnimatePresence></ul>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sable/70 pt-4"><DeliveryLine g={g} place={cart.place} /><span className="text-sm">Sous-total <b className="prix ml-1 text-base">{fcfa(g.subtotal)}</b></span></div>
              </section>
            ))}
          </div>
          <aside className="surface p-6 lg:sticky lg:top-28" aria-busy={busy}>
            <h2 className="mb-4 text-xl text-vert">Récapitulatif</h2>
            <dl className="grid grid-cols-[1fr_auto] gap-y-2.5">
              <dt>Articles</dt><dd className="prix text-right">{fcfa(cart.subtotal + cart.discount)}</dd>
              {cart.discount > 0 && <><dt>Promotions</dt><dd className="prix text-right text-braise">−{fcfa(cart.discount)}</dd></>}
              {cart.groups.map((g) => <div key={g.key} className="contents text-gris"><dt>Livraison {g.vendor}</dt><dd className="prix text-right">{g.quote ? (g.quote.fee ? fcfa(g.quote.fee) : 'Offerte') : 'À préciser'}</dd></div>)}
              <dt className="mt-2 border-t border-sable pt-4 font-bold">{fees == null ? 'Total hors livraison' : 'Total estimé'}</dt><dd className="prix mt-2 border-t border-sable pt-3.5 text-right text-xl">{fcfa(cart.subtotal + (fees ?? 0))}</dd>
            </dl>
            <Link href="/commander" className="btn btn-vif mt-5 w-full">Commander <ArrowRight size={18} /></Link>
            <p className="mt-3 text-sm text-gris">Les frais définitifs dépendent de l’adresse et du mode de réception choisis à l’étape suivante.</p>
          </aside>
        </div>
      )}
    </div>
  )
}
