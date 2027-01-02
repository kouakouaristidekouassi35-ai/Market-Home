import type { MetadataRoute } from 'next'
import { sql } from '@/lib/db'
export const dynamic = 'force-dynamic'
export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = process.env.SITE_URL ?? 'http://localhost:3000'
  const [s] = await sql`select setting('demo_visible') = 'oui' as demo`
  // Tant que le catalogue est fictif ou les paiements en test, le site reste hors des moteurs
  if (s?.demo || process.env.PAYMENT_MODE !== 'live') return { rules: { userAgent: '*', disallow: '/' } }
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/partenaire', '/livreur', '/compte', '/commander', '/commande/', '/paiement/', '/api/', '/recherche'] }, sitemap: `${base}/sitemap.xml` }
}
