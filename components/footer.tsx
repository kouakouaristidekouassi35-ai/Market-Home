import Link from 'next/link'
import { Mark } from './ui/logo'

export function Footer({ settings: s, sandbox }: { settings: Record<string, string>; sandbox: boolean }) {
  const cols: [string, [string, string][]][] = [
    ['Acheter', [['/supermarket', 'Supermarket'], ['/food', 'MarkFood'], ['/food/restaurants', 'Restaurants'], ['/promotions', 'Promotions'], ['/supermarket?cat=produits-locaux', 'Produits ivoiriens']]],
    ['Market Home', [['/devenir-partenaire', 'Devenir partenaire'], ['/partenaire', 'Espace partenaire'], ['/compte', 'Mon compte'], ['/infos/aide', 'Centre d’aide']]],
    ['Informations', [['/infos/mentions-legales', 'Mentions légales'], ['/infos/conditions-generales', 'Conditions de vente'], ['/infos/confidentialite', 'Données personnelles'], ['/infos/conditions-partenaires', 'Conditions partenaires'], ['/credits', 'Crédits photos']]],
  ]
  const contact = [s.support_phone && [`tel:${s.support_phone.replace(/\s/g, '')}`, s.support_phone], s.support_whatsapp && [`https://wa.me/${s.support_whatsapp.replace(/\D/g, '')}`, 'WhatsApp'], s.support_email && [`mailto:${s.support_email}`, s.support_email], /^https:\/\//.test(s.facebook_url ?? '') && [s.facebook_url, 'Facebook']].filter(Boolean) as [string, string][]
  return (
    <footer className="relative mt-24 overflow-hidden bg-vert-nuit pb-28 text-creme md:pb-10">
      <div className="lisiere lisiere-claire court" aria-hidden />
      <Mark className="pointer-events-none absolute -bottom-24 right-[-4rem] h-[26rem] text-vert opacity-60" />
      <div className="page relative grid gap-12 pt-14 md:grid-cols-[1.3fr_2fr]">
        <div>
          <p className="font-titre text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">Achetez.<br />Savourez.<br />Vivez l’expérience.</p>
          {contact.length > 0 && <ul className="mt-6 space-y-1.5">{contact.map(([h, l]) => <li key={h}><a href={h} className="inline-block py-1 underline decoration-orange underline-offset-4">{l}</a></li>)}</ul>}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {cols.map(([t, links]) => (
            <nav key={t} aria-label={t}><h2 className="mb-3 font-texte text-sm font-bold tracking-normal text-orange">{t}</h2>
              <ul>{links.map(([h, l]) => <li key={h}><Link href={h} className="inline-block py-1.5 text-creme/85 transition hover:translate-x-1 hover:text-creme">{l}</Link></li>)}</ul></nav>
          ))}
        </div>
      </div>
      <div className="page relative mt-12 flex flex-wrap justify-between gap-3 text-sm text-creme/70">
        <span>Market Home, Côte d’Ivoire. Prix en francs CFA.</span>
        {(sandbox || s.demo_visible === 'oui') && <span className="etiquette bg-orange text-vert-nuit">{[s.demo_visible === 'oui' && 'Catalogue de démonstration', sandbox && 'Paiements de test'].filter(Boolean).join(' · ')}</span>}
      </div>
    </footer>
  )
}
