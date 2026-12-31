import { Check, X } from 'lucide-react'
import { STATUS, date, fcfa, type OrderStatus } from '@/lib/format'
import type { OrderView } from '@/lib/order-view'

const TONE: Record<OrderStatus, string> = { pending: 'bg-sable text-encre', paid: 'bg-orange text-vert-nuit', accepted: 'bg-orange/40 text-encre', preparing: 'bg-orange/40 text-encre', ready: 'bg-vert/15 text-vert', delivering: 'bg-vert-2 text-creme', delivered: 'bg-vert text-creme', cancelled: 'bg-rouge/12 text-rouge' }
export const Badge = ({ s }: { s: OrderStatus }) => <span className={`etiquette ${TONE[s]}`}>{STATUS[s]}</span>

export function Steps({ o }: { o: OrderView }) {
  if (o.status === 'cancelled') { const e = o.events.at(-1); return <p className="flex items-center gap-2 font-semibold text-rouge"><X size={18} />Annulée le {date(e?.created_at ?? o.created_at)}{e?.note && ` : ${e.note.toLowerCase()}`}</p> }
  const all = (['pending', 'paid', 'accepted', 'preparing', 'ready', 'delivering', 'delivered'] as OrderStatus[]).filter((s) => o.mode === 'delivery' || s !== 'delivering')
  const now = all.indexOf(o.status)
  return (
    <ol className="relative grid gap-0">
      {all.map((s, i) => {
        const e = o.events.find((x) => x.to_status === s)
        return (
          <li key={s} className="relative flex gap-3.5 pb-4 last:pb-0" aria-current={i === now ? 'step' : undefined}>
            {i < all.length - 1 && <span aria-hidden className={`absolute left-[0.8rem] top-7 h-[calc(100%-1.75rem)] w-0.5 ${i < now ? 'bg-vert' : 'bg-sable'}`} />}
            <span className={`relative grid h-[1.65rem] w-[1.65rem] shrink-0 place-items-center rounded-t-full rounded-b-md ${i <= now ? 'bg-vert text-orange' : 'bg-sable'}`}>{i <= now && <Check size={14} strokeWidth={3} />}{i === now && o.status !== 'delivered' && <span className="absolute inset-0 animate-ping rounded-full bg-orange/50 [animation-duration:2s]" />}</span>
            <span className={i > now ? 'text-gris' : i === now ? 'font-bold' : ''}>{s === 'delivered' && o.mode === 'pickup' ? 'Retirée' : STATUS[s]}{e && <span className="block text-sm font-normal text-gris">{date(e.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>}</span>
          </li>
        )
      })}
    </ol>
  )
}
export function Items({ o }: { o: OrderView }) {
  return (
    <>
      <ul className="space-y-1.5">{o.items.map((i) => <li key={i.id} className="flex justify-between gap-4"><span><b className="prix">{i.qty} ×</b> {i.name}{i.detail && <span className="text-sm text-gris"> · {i.detail}</span>}{i.note && <em className="block text-sm">« {i.note} »</em>}</span><span className="prix">{fcfa(i.total)}</span></li>)}</ul>
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 border-t border-sable pt-3"><dt className="text-gris">{o.mode === 'pickup' ? 'Retrait' : 'Livraison'}</dt><dd className="prix text-right">{o.delivery_fee ? fcfa(o.delivery_fee) : 'Gratuit'}</dd><dt className="font-bold">Total</dt><dd className="prix text-right text-lg">{fcfa(o.total)}</dd></dl>
    </>
  )
}
export const addressLine = (a: NonNullable<OrderView['address']>) => [a.street, a.district, a.commune, a.city].filter(Boolean).join(', ')
