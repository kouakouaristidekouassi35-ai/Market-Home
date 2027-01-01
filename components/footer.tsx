import Link from 'next/link'
import { Mark } from './ui/logo'

export function Footer({ settings: s, sandbox, marche }: { settings: Record<string, string>; sandbox: boolean; marche: boolean }) {
  const cols: [string, [string, string][]][] = [
    ['Univers', [['/supermarket', 'Market Place'], ['/food', 'Mark Food'], ['/services', 'Service'], ['/boutiques', 'Boutiques'], ['/food/restaurants', 'Restaurants'], ['/promotions', 'Promotions'], ['/supermarket?cat=produits-locaux', 'Produits ivoiriens']].filter(([h]) => marche || !/^\/(supermarket|boutiques)/.test(h)) as [string, string][]],
    ['Market Home', [['/devenir-partenaire', 'Devenir partenaire'], ['/partenaire', 'Espace partenaire'], ['/compte', 'Mon compte'], ['/infos/aide', 'Centre d’aide']]],
    ['Informations', [['/infos/mentions-legales', 'Mentions légales'], ['/infos/conditions-generales', 'Conditions de vente'], ['/infos/confidentialite', 'Données personnelles'], ['/infos/conditions-partenaires', 'Conditions partenaires'], ['/credits', 'Crédits photos']]],
  ]
  const contact = [s.support_phone && [`tel:${s.support_phone.replace(/\s/g, '')}`, s.support_phone], s.support_whatsapp && [`https://wa.me/${s.support_whatsapp.replace(/\D/g, '')}`, 'WhatsApp'], s.support_email && [`mailto:${s.support_email}`, s.support_email], /^https:\/\//.test(s.facebook_url ?? '') && [s.facebook_url, 'Facebook']].filter(Boolean) as [string, string][]
  return (
    <footer className="relative isolate mt-24 overflow-hidden bg-vert-nuit pb-32 text-creme md:pb-10" style={{ background: 'radial-gradient(70% 90% at 15% 0%, #0f5a3f 0%, #062016 60%)' }}>
      <Mark className="tourne-vue pointer-events-none absolute -bottom-20 right-[-3rem] -z-10 h-[24rem] text-white/5" />
      <div className="page grid gap-12 pt-16 md:grid-cols-[1.3fr_2fr] md:pt-24">
        <div>
          <p className="font-titre text-[clamp(2.4rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.04em]">{marche && <>Achetez.<br /></>}Savourez.<br />Créez.</p>
          {contact.length > 0 && <ul className="mt-6 space-y-1.5">{contact.map(([h, l]) => <li key={h}><a href={h} className="inline-block py-1 underline decoration-lueur underline-offset-4">{l}</a></li>)}</ul>}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {cols.map(([t, links]) => (
            <nav key={t} aria-label={t}><h2 className="mb-3 font-texte text-sm font-bold tracking-normal text-lueur">{t}</h2>
              <ul>{links.map(([h, l]) => <li key={h}><Link href={h} className="inline-block py-1.5 text-creme/85 transition hover:translate-x-1 hover:text-creme">{l}</Link></li>)}</ul></nav>
          ))}
        </div>
      </div>
      <div className="page mt-14 flex flex-wrap justify-between gap-3 text-sm text-creme/70">
        <span>Market Home, Côte d’Ivoire. Prix en francs CFA.</span>
        {(sandbox || s.demo_visible === 'oui') && <span className="etiquette bg-lueur text-vert-nuit">{[s.demo_visible === 'oui' && 'Catalogue de démonstration', sandbox && 'Paiements de test'].filter(Boolean).join(' · ')}</span>}
      </div>
    </footer>
  )
}
