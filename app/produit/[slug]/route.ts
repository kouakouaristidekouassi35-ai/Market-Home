import { sql } from '@/lib/db'

/** Anciennes adresses de markethome.app : /produit/<nom>-<identifiant>. Article introuvable ou pas en vente : on mène à son univers. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const id = /-([a-z0-9]{8,14})$/.exec((await params).slug)?.[1]
  const go = (to: string, status: 302 | 308) => new Response(null, { status, headers: { Location: to } })
  if (!id) return go('/supermarket', 302)
  const [x] = await sql`select '/supermarket/' || slug as to from v_products where slug like ${'%-' + id} union all select '/food/plats/' || slug from v_meals where slug like ${'%-' + id} limit 1`
  return go(x?.to ?? '/supermarket', x ? 308 : 302)
}
