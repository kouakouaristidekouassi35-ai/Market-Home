import type { MetadataRoute } from 'next'
import { getMarche } from '@/lib/catalog'
import { sql } from '@/lib/db'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  // Les articles de démonstration ne sont jamais proposés aux moteurs de recherche
  const rows = await sql`select '/supermarket/' || slug as path, created_at as at from v_products where not is_demo union all select '/food/plats/' || slug, created_at from v_meals where not is_demo union all select '/food/restaurants/' || slug, null from v_restaurants where not is_demo union all select '/services/' || slug, created_at from services where is_active and not is_demo union all select '/boutiques/' || slug, null from partners p where status = 'approved' and not is_demo and exists (select 1 from v_products x where x.partner_id = p.id) union all select '/infos/' || slug, updated_at from contents`, marche = await getMarche()
  return [...['', '/supermarket', '/food', '/food/restaurants', '/boutiques', '/services', '/services/devis', '/promotions', '/devenir-partenaire'].filter((p) => marche || !['/supermarket', '/boutiques'].includes(p)).map((p) => ({ url: base + p, changeFrequency: 'daily' as const })), ...rows.map((r) => ({ url: base + r.path, lastModified: r.at ?? undefined }))]
}
