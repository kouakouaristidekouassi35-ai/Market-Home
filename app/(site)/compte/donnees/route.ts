import { getUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { readOrders } from '@/lib/order-view'
export async function GET() {
  const u = await getUser()
  if (!u) return new Response(null, { status: 401 })
  const data = await forUser(u.id, async (tx) => ({
    compte: { nom: u.name, email: u.email, telephone: u.phone }, adresses: await tx`select label, full_name, phone, district, street, landmark, lat, lng from addresses where user_id = ${u.id}`,
    commandes: (await readOrders(tx, tx`o.user_id = ${u.id}`, 10000)).map(({ number, status, vendor, items, total, address, created_at }) => ({ number, status, vendor, items, total, address, created_at })),
    paiements: await tx`select reference, method, status, amount, created_at from payments where user_id = ${u.id}`, avis: await tx`select rating, body, created_at from reviews where user_id = ${u.id}`,
  }))
  return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="mes-donnees-market-home.json"', 'Cache-Control': 'no-store' } })
}
