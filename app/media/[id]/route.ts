import { z } from 'zod'
import { can, getUser } from '@/lib/auth'
import { forUser, sql, staff } from '@/lib/db'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 })
  let [m] = await sql`select mime, bytes from media where id = ${id} and not is_private`
  let priv = false
  if (!m) {
    const u = await getUser()
    if (u) [m] = await (can(u, 'partners') ? staff : forUser)(u.id, (tx) => tx`select mime, bytes from media where id = ${id}`)
    priv = true
  }
  if (!m) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(m.bytes), { headers: {
    'Content-Type': m.mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': priv ? 'private, no-store' : 'public, max-age=31536000, immutable', ...(m.mime === 'application/pdf' ? { 'Content-Disposition': 'attachment' } : {}),
  } })
}
