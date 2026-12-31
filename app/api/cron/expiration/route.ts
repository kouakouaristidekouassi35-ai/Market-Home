import { createHash, timingSafeEqual } from 'node:crypto'
import { expireOrders } from '@/lib/orders'

const h = (s: string) => createHash('sha256').update(s).digest()
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET
  if (!s || !timingSafeEqual(h(req.headers.get('authorization') ?? ''), h(`Bearer ${s}`))) return new Response(null, { status: 401 })
  return Response.json({ annulees: await expireOrders() })
}
