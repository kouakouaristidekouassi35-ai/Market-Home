import { notFound } from 'next/navigation'
import { PartnerOrder } from '@/components/pro/controls'
import { OrderPage } from '@/components/pro/order-page'
import { requirePartner } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePartner(), { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const [o] = await forUser(u.id, (tx) => readOrders(tx, tx`o.id = ${id} and o.partner_id = ${u.partnerId} and o.status <> 'pending'`))
  if (!o) notFound()
  // Le vendeur n'a pas besoin de l'adresse exacte ni du téléphone : le livreur, si
  return <OrderPage o={o} contact={<p>{o.mode === 'delivery' ? `${o.address!.full_name}, ${[o.address!.commune, o.address!.city].filter(Boolean).join(', ')}. Un livreur Market Home passe prendre la commande.` : 'Le client vient chercher sa commande et vous donne son code de remise.'}</p>}><PartnerOrder id={id} status={o.status} mode={o.mode} /></OrderPage>
}
