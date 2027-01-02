import { MapPin, Phone } from 'lucide-react'
import { date } from '@/lib/format'
import type { OrderView } from '@/lib/order-view'
import { addressLine, Badge, Items, Steps } from '../order'
import { H1 } from './frame'

export const mapUrl = (a: NonNullable<OrderView['address']>) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.lat != null ? `${a.lat},${a.lng}` : `${addressLine(a)}, Côte d’Ivoire`)}`
export function Contact({ o }: { o: OrderView }) {
  const a = o.address
  if (!a) return <p>Retrait sur place par le client.</p>
  return <div className="space-y-1"><p className="font-bold">{a.full_name}</p><p><a className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4" href={`tel:${a.phone}`}><Phone size={17} />{a.phone}</a></p><p><a className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4" target="_blank" rel="noreferrer" href={mapUrl(a)}><MapPin size={17} className="shrink-0" />{addressLine(a)}</a></p>{a.landmark && <p>Repère : {a.landmark}</p>}</div>
}
export function OrderPage({ o, children, contact }: { o: OrderView; children: React.ReactNode; contact: React.ReactNode }) {
  return (
    <><H1 action={<Badge s={o.status} />}><span className="prix">{o.number}</span></H1><p className="-mt-4 mb-6 text-gris">{o.vendor} · {date(o.created_at)}{o.is_sandbox && ' · commande de test'}</p>
      <div className="mb-6">{children}</div>
      <div className="grid gap-5 lg:grid-cols-2"><section className="surface p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">Articles</h2><Items o={o} />{o.note && <p className="mt-4 rounded-xl bg-orange/20 p-3">« {o.note} »</p>}</section>
        <div className="space-y-5"><section className="surface p-5 sm:p-7"><h2 className="mb-3 text-xl text-vert">{o.mode === 'delivery' ? 'Livraison' : 'Retrait'}</h2>{contact}</section><section className="surface p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">Suivi</h2><Steps o={o} /></section></div></div></>
  )
}
