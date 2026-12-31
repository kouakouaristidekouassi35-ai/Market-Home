import type { Metadata } from 'next'
import { Frame } from '@/components/pro/frame'
import { requirePartner } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { isRestaurantType } from '@/lib/format'

export const metadata: Metadata = { title: 'Espace partenaire' }
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requirePartner()
  const [p] = await forUser(u.id, (tx) => tx`select name, type, status, status_note, is_house, (select count(*)::int from orders o where o.partner_id = p.id and o.status = 'paid') as todo, exists (select 1 from restaurants r where r.partner_id = p.id) as resto from partners p where id = ${u.partnerId}`)
  const food = isRestaurantType(p.type) || p.resto, shop = !isRestaurantType(p.type)
  const nav: [string, string, number?][] = [['/partenaire', 'Tableau de bord'], ['/partenaire/commandes', 'Commandes', p.todo], ...(shop ? [['/partenaire/gerer/produits', 'Produits et stocks']] as [string, string][] : []), ...(food ? [['/partenaire/gerer/plats', 'Menus'], ['/partenaire/gerer/restaurants', 'Restaurant et horaires']] as [string, string][] : []), ['/partenaire/gerer/promotions', 'Promotions'], ['/partenaire/gerer/zones-desservies', 'Zones desservies'], ['/partenaire/finances', 'Commissions et reversements'], ['/partenaire/gerer/partenaires', 'Ma fiche']]
  return <Frame title={p.name} root="/partenaire" nav={nav} banner={p.status !== 'approved' && <div className="bg-orange/30"><p className="page py-3 font-semibold">{p.status === 'pending' ? 'Votre dossier est en cours de validation. Préparez votre catalogue : il sera visible dès l’accord de Market Home.' : p.status === 'rejected' ? 'Votre candidature n’a pas été retenue.' : 'Votre commerce est suspendu : vos articles ne sont plus visibles.'}{p.status_note && ` Motif : ${p.status_note}`}</p></div>}>{children}</Frame>
}
