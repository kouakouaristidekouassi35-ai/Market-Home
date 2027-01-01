import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ArticleSimple } from '@/components/cards'
import { Pluie, Timbre } from '@/components/decor'
import { Etal } from '@/components/etal'
import { Objet } from '@/components/objet'
import { Partage } from '@/components/partage'
import { Loupe, PlaceChip } from '@/components/shell'
import { Photo } from '@/components/ui/photo'
import { Titre } from '@/components/ui/bits'
import { Mark } from '@/components/ui/logo'
import { Vitrine } from '@/components/vitrine'
import { getUser } from '@/lib/auth'
import { getBanners, getCategories, getPlace, getSaison, getSettings, listMeals, listProducts, listServices } from '@/lib/catalog'
import { forUser } from '@/lib/db'
import { detoure } from '@/lib/detoures'
import { FAMILIES, fcfa, minutes } from '@/lib/format'
import { qr } from '@/lib/qr'
import { jsonLd } from '@/lib/seo'
import { UNIVERS, type Univers } from '@/lib/univers'

/** Accueil : une affiche par univers, et une feuille blanche posée dessus avec les atouts, les catégories et les articles. */
export default async function Home() {
  const [products, meals, banners, place, user, rayons, plats, services, saison, reglages] = await Promise.all([listProducts({ limit: 60 }), listMeals({ limit: 60 }), getBanners('accueil'), getPlace(), getUser(), getCategories('supermarket'), getCategories('food'), listServices(), getSaison(), getSettings()])
  const suivies = user ? (await forUser(user.id, (tx) => tx`select count(*)::int as n from orders where user_id = ${user.id} and status not in ('delivered', 'cancelled')`))[0].n as number : 0
  // Les vrais vendeurs passent devant la démonstration, puis viennent les articles dont le produit est détouré
  const ranger = <T extends { slug: string; is_demo: boolean; image_id: string | null }>(l: T[], off: (x: T) => boolean) => {
    const rang = (x: T) => (off(x) ? 8 : 0) + (!x.is_demo && x.image_id ? 0 : detoure(x) ? 1 : x.image_id ? 2 : 4)
    return l.map((x) => ({ x, r: rang(x) })).sort((a, b) => a.r - b.r).map((y) => y.x)
  }
  const produits = ranger(products.items, (p) => p.total_stock === 0), repas = ranger(meals.items, (p) => !p.is_available || !p.is_open)
  // Une catégorie n'apparaît que si elle a des articles à montrer ici
  const pleines = (cats: { slug: string; name: string }[], l: { category_slug: string }[]) => cats.filter((c) => l.some((x) => x.category_slug === c.slug)).map(({ slug, name }) => ({ slug, name }))
  const promos = [...products.items, ...meals.items].filter((x) => x.percent != null).length
  const site = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, ''), code = qr(site)
  const prenom = user?.name.trim().split(/\s+/)[0]
  const atouts = (
    <div className="atouts">
      {suivies > 0 ? <Atout href="/compte/commandes" grand={String(suivies)} texte={suivies > 1 ? 'commandes en cours' : 'commande en cours'} />
        : promos > 0 ? <Atout href="/promotions" grand={String(promos)} texte={promos > 1 ? 'promotions en ce moment' : 'promotion en ce moment'} />
          : <Atout href="/devenir-partenaire" grand={fcfa(Number(reglages.abonnement_vendeur) || 5000)} texte="par mois pour vendre ici" />}
      <Partage url={site} code={code} />
    </div>
  )
  const timbre = saison && <Timbre s={saison} />
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <Vitrine
        decor={saison && <Pluie s={saison} n={24} />}
        accueil={<div className="entrer flex items-center justify-between gap-3">
          <h1 className="text-xl text-white sm:text-2xl">Bonjour{prenom && ` ${prenom}`} <span className="salut" aria-hidden>👋</span></h1>
          <PlaceChip label={place ? place.commune?.name ?? place.city.name : null} dark />
        </div>}
        market={<>
          <Scene u="market" titre="Le marché livré" action="Faire mes courses" timbre={timbre} />
          <Feuille atouts={atouts}>
            {produits.length > 0 ? <Etal titre="À la une" href="/supermarket" base="/supermarket" cats={pleines(rayons, produits)} articles={produits.map((p, i) => ({ cle: p.id, cat: p.category_slug, el: <ArticleSimple i={i % 8} href={`/supermarket/${p.slug}`} nom={p.name} photo={p.image_id} coupe={detoure(p)} demo={p.is_demo} detail={p.variants > 1 ? `${p.variants} formats` : p.variant_label} prix={p} des={p.variants > 1} choix={p.variants > 1} variantId={p.variant_id} off={p.total_stock === 0} /> }))} />
              : <Depart ville={place?.city.name} cartes={[['/devenir-partenaire', 'mangue', 'Ouvrir ma boutique', 'Compte gratuit'], ['/food', 'poulet-riz', 'Voir Mark Food', 'Plats et restaurants'], ['/services', 'site', 'Voir Service', 'Sites, logos, vidéos'], ['/infos/aide', 'legumes', 'Comment ça marche', 'Centre d’aide']]} />}
          </Feuille>
        </>}
        food={<>
          <Scene u="food" titre="Un plat bien chaud" action="Voir la carte" timbre={timbre} />
          <Feuille atouts={atouts}>
            {repas.length > 0 ? <Etal titre="À la une" href="/food" base="/food" cats={pleines(plats, repas)} articles={repas.map((p, i) => ({ cle: p.id, cat: p.category_slug, el: <ArticleSimple i={i % 8} href={`/food/plats/${p.slug}`} nom={p.name} photo={p.image_id} coupe={detoure(p)} demo={p.is_demo} detail={p.is_open ? minutes(p.prep_min) : 'Restaurant fermé'} prix={p} choix={p.has_options} mealId={p.id} off={!p.is_available || !p.is_open} /> }))} />
              : <Depart ville={place?.city.name} cartes={[['/devenir-partenaire', 'brochettes', 'Inscrire mon restaurant', 'Compte gratuit'], ['/supermarket', 'ananas', 'Voir Market Place', 'Boutiques et produits'], ['/services', 'site', 'Voir Service', 'Sites, logos, vidéos'], ['/infos/aide', 'bissap', 'Comment ça marche', 'Centre d’aide']]} />}
          </Feuille>
        </>}
        service={<>
          <Scene u="service" titre="Votre idée en ligne" action="Voir les services" timbre={timbre} />
          <Feuille atouts={atouts}>
            {services.length > 0 ? <Etal titre="Prestations" href="/services" cats={Object.entries(FAMILIES).filter(([k]) => services.some((s) => s.family === k)).map(([slug, name]) => ({ slug, name }))} articles={services.map((s, i) => ({ cle: s.id, cat: s.family, el: (
              <article className="article surgir group" style={{ '--i': i % 8 } as React.CSSProperties}>
                <span className="grid aspect-square place-items-center rounded-[1.3rem] bg-vert"><Objet shape={s.shape} className="w-[78%]" /></span>
                <h3 className="mt-3 px-1 text-base leading-tight"><Link href={`/services/${s.slug}`} className="after:absolute after:inset-0 after:content-['']">{s.name}</Link></h3>
                <p className="mb-3 mt-1 px-1 text-sm text-gris">{s.price_from ? `Dès ${fcfa(s.price_from)}` : 'Sur devis'}</p>
                <Link href={`/services/devis?prestation=${s.slug}`} aria-label={`Demander un devis, ${s.name}`} className="ajout ajout-clair relative z-10 mt-auto">Devis</Link>
              </article>) }))} />
              : <Depart cartes={[['/services/devis', 'site', 'Demander un devis', 'Décrivez votre projet'], ['/supermarket', 'ananas', 'Voir Market Place', 'Boutiques et produits'], ['/food', 'poulet-riz', 'Voir Mark Food', 'Plats et restaurants'], ['/devenir-partenaire', 'mangue', 'Ouvrir ma boutique', 'Compte gratuit']]} />}
          </Feuille>
        </>}
      />

      {banners.map((b) => (
        <section key={b.id} className="page pt-14"><div className="relative isolate overflow-hidden rounded-[1.75rem] bg-vert px-6 py-12 text-white sm:px-12 sm:py-16">
          {b.image_id && <><Photo id={b.image_id} alt="" sizes="90vw" className="-z-20" /><span className="absolute inset-0 -z-10 bg-vert-nuit/70" aria-hidden /></>}
          <h2 className="max-w-xl text-3xl sm:text-5xl">{b.title}</h2>{b.subtitle && <p className="mt-3 max-w-md text-lg">{b.subtitle}</p>}
          {b.cta_href && b.cta_label && <Link href={b.cta_href} className="btn btn-creme mt-6">{b.cta_label} <ArrowRight size={18} /></Link>}
        </div></section>
      ))}

      <section className="page pt-10 lg:pt-20">
        <div className="lever flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-vert/15 pt-10">
          <div><h2 className="text-2xl text-vert sm:text-3xl">Vous tenez un commerce ou un restaurant ?</h2><p className="mt-2 text-gris">Vendez sur Market Home depuis votre téléphone.</p></div>
          <Link href="/devenir-partenaire" className="btn btn-trait">Devenir partenaire <ArrowRight size={18} /></Link>
        </div>
      </section>
    </>
  )
}
// Chaque objet de l'affiche : photo, largeur, position gauche et bas (part de la scène), inclinaison, ordre d'arrivée
const OBJETS: Record<Univers, [string, string, string, string, number][]> = {
  market: [['ananas', '62%', '21%', '9%', -4], ['jus-orange', '46%', '59%', '7%', 7], ['mangue', '60%', '-7%', '-6%', -10], ['tomate', '33%', '50%', '-8%', 8]],
  food: [['bissap', '56%', '54%', '11%', 7], ['brochettes', '52%', '24%', '19%', -14], ['poulet-riz', '76%', '-8%', '-12%', -3], ['alloco', '50%', '54%', '-9%', 6]],
  service: [['service', '88%', '7%', '-5%', -3]],
}
function Scene({ u, titre, action, timbre }: { u: Univers; titre: string; action: string; timbre: React.ReactNode }) {
  return (
    <div className="scene page">
      <Titre as="h2" delay={120} className="choc">{titre}</Titre>
      <div className="etalage">
        {OBJETS[u].map(([f, w, x, y, r], i) => (
          <span key={f} className="objet-affiche" style={{ width: w, left: x, bottom: y, '--r': `${r}deg`, '--i': i } as React.CSSProperties}>
            <Image src={u === 'service' ? '/scene/service.webp' : `/detoure/${f}.webp`} alt="" width={u === 'service' ? 1000 : 560} height={u === 'service' ? 760 : 560} sizes="(min-width: 1024px) 26vw, 62vw" preload={u === 'market' && i > 1} />
          </span>
        ))}
        {timbre}
      </div>
      <div className="pied">
        <Link href={UNIVERS[u].href} data-univers={u} className="btn btn-verre btn-petit entrer" style={{ '--d': '480ms' } as React.CSSProperties}>{action} <ArrowRight size={17} /></Link>
        <span className="points" aria-hidden>{[0, 1, 2].map((n) => <i key={n} style={{ '--p': n } as React.CSSProperties} data-on={Object.keys(UNIVERS)[n] === u || undefined} />)}</span>
      </div>
    </div>
  )
}
const Feuille = ({ atouts, children }: { atouts: React.ReactNode; children: React.ReactNode }) => <div className="feuille"><div className="page">{atouts}{children}</div></div>
const Atout = ({ href, grand, texte }: { href: string; grand: string; texte: string }) => (
  <Link href={href} className="atout atout-feu"><span className="relative z-10 min-w-0"><b>{grand}</b><span>{texte}</span></span><span className="jetons" aria-hidden>{[0, 1].map((i) => <i key={i}><Mark className="h-1/2" /></i>)}</span></Link>
)
/** Tant qu'un univers n'a pas d'article, la grille propose de vraies destinations. */
function Depart({ ville, cartes }: { ville?: string; cartes: [string, string, string, string][] }) {
  return (
    <section>
      <div className="flex items-center gap-3"><Loupe /><p className="font-semibold text-gris">{ville ? `Aucun vendeur ne dessert encore ${ville}.` : 'Pas encore d’article en vente.'}</p></div>
      <h2 className="mb-4 mt-6 text-[1.9rem] lg:mb-6 lg:mt-10 lg:text-5xl">Par où commencer</h2>
      <div className="grille">
        {cartes.map(([href, f, nom, detail], i) => (
          <article key={href} className="article surgir group" style={{ '--i': i } as React.CSSProperties}>
            <span className="relative block aspect-square"><span className="pose">{f === 'site' ? <span className="grid h-full place-items-center rounded-[1.3rem] bg-vert"><Objet shape="site" className="w-[78%]" /></span> : <Image src={`/detoure/${f}.webp`} alt="" width={560} height={560} sizes="(min-width: 1024px) 20vw, 40vw" className="h-full w-full object-contain" />}</span></span>
            <h3 className="mt-2 px-1 text-[1.05rem] leading-tight"><Link href={href} className="after:absolute after:inset-0 after:content-['']">{nom}</Link></h3>
            <p className="mb-1 mt-1 flex items-center justify-between px-1 text-sm text-gris">{detail}<ArrowRight size={17} className="text-vert transition-transform duration-300 group-hover:translate-x-1" /></p>
          </article>
        ))}
      </div>
    </section>
  )
}
