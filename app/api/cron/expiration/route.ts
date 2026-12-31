import { createHash, timingSafeEqual } from 'node:crypto'
import { expireOrders } from '@/lib/orders'
import { isLive, recheckAll } from '@/lib/payments'
import { dropTestSubscriptions, remindSubscriptions } from '@/lib/payments/subscriptions'

const h = (s: string) => createHash('sha256').update(s).digest()
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET
  if (!s || !timingSafeEqual(h(req.headers.get('authorization') ?? ''), h(`Bearer ${s}`))) return new Response(null, { status: 401 })
  if (isLive()) await dropTestSubscriptions()
  await recheckAll() // avant d'annuler : un paiement a pu aboutir sans notification
  return Response.json({ annulees: await expireOrders(), rappels: await remindSubscriptions() })
}
