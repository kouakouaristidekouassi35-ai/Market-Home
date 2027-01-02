import type { Metadata } from 'next'
import Link from 'next/link'
import { logout } from '@/app/actions'
import { SideNav } from '@/components/side-nav'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'

export const metadata: Metadata = { title: 'Mon compte', robots: { index: false } }
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireUser()
  const [n] = await forUser(u.id, (tx) => tx`select count(*)::int as n from notifications where user_id = ${u.id} and read_at is null`)
  const pro = [u.permissions.length > 0 && ['/admin', 'Administration'], u.partnerId && ['/partenaire', 'Espace partenaire'], u.agentId && ['/livreur', 'Espace livreur']].filter(Boolean) as [string, string][]
  return (
    <div className="page pt-26 sm:pt-32">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><p className="font-titre text-2xl font-extrabold tracking-[-0.03em] text-vert">Bonjour {u.name.split(' ')[0]}</p><div className="flex flex-wrap gap-2">{pro.map(([h, l]) => <Link key={h} href={h} className="btn btn-petit btn-vif">{l}</Link>)}<form action={logout}><button className="btn btn-petit btn-trait">Se déconnecter</button></form></div></div>
      <div className="grid items-start gap-7 lg:grid-cols-[14rem_1fr] lg:gap-12">
        <SideNav label="Mon compte" root="/compte" items={[['/compte', 'Aperçu'], ['/compte/commandes', 'Commandes'], ['/compte/demandes', 'Devis'], ['/compte/adresses', 'Adresses'], ['/compte/favoris', 'Favoris'], ['/compte/avis', 'Avis'], ['/compte/paiements', 'Paiements'], ['/compte/notifications', 'Notifications', n.n], ['/compte/profil', 'Profil']]} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  )
}
