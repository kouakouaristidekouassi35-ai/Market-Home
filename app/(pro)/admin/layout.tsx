import type { Metadata } from 'next'
import { Purge } from '@/components/pro/controls'
import { Frame } from '@/components/pro/frame'
import { can, requireStaff } from '@/lib/auth'
import { getSettings } from '@/lib/catalog'
import { staff } from '@/lib/db'
import { isLive } from '@/lib/payments'

export const metadata: Metadata = { title: { default: 'Administration', template: '%s · Administration' } }
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff()
  const [[n], s] = await Promise.all([staff(u.id, (tx) => tx`select (select count(*)::int from orders where status in ('paid','ready')) as orders, (select count(*)::int from partners where status = 'pending') as partners, (select count(*)::int from refunds where status <> 'succeeded') as refunds, (select count(*)::int from reviews where status = 'pending') as reviews, (select count(*)::int from service_requests where status = 'new') as quotes`), getSettings()])
  const all: [string, string, string, number?][] = [['', '/admin', 'Tableau de bord'], ['orders', '/admin/commandes', 'Commandes', n.orders], ['catalog', '/admin/gerer/produits', 'Produits'], ['catalog', '/admin/gerer/plats', 'Repas'], ['catalog', '/admin/gerer/categories', 'Catégories'], ['catalog', '/admin/gerer/promotions', 'Promotions'], ['catalog', '/admin/gerer/services', 'Prestations'], ['orders', '/admin/gerer/demandes', 'Demandes de devis', n.quotes], ['catalog', '/admin/gerer/unites', 'Unités'],
    ['partners', '/admin/gerer/partenaires', 'Partenaires', n.partners], ['partners', '/admin/gerer/restaurants', 'Restaurants'], ['users', '/admin/clients', 'Clients et équipe'], ['finance', '/admin/paiements', 'Paiements', n.refunds], ['finance', '/admin/finances', 'Reversements'],
    ['delivery', '/admin/gerer/livreurs', 'Livreurs'], ['delivery', '/admin/gerer/villes', 'Villes'], ['delivery', '/admin/gerer/zones', 'Zones de livraison'], ['delivery', '/admin/gerer/zones-desservies', 'Zones par vendeur'], ['content', '/admin/avis', 'Avis', n.reviews], ['content', '/admin/gerer/bannieres', 'Bannières'], ['content', '/admin/gerer/contenus', 'Contenus'], ['settings', '/admin/gerer/reglages', 'Réglages'], ['*', '/admin/journal', 'Journal']]
  const demo = s.demo_visible === 'oui'
  return <Frame title="Administration" root="/admin" nav={all.filter(([p]) => !p || can(u, p)).map(([, h, l, c]) => [h, l, c])}
    banner={(demo || !isLive()) && <div className="bg-orange/30"><div className="page flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm font-semibold"><span>{[demo && 'Le catalogue de démonstration est visible', !isLive() && 'les paiements sont en mode test'].filter(Boolean).join(' et ')}.</span>{demo && can(u, '*') && <Purge />}</div></div>}>{children}</Frame>
}
