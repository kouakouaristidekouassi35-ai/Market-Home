import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ArticleSimple } from '@/components/cards'

import { Etal } from '@/components/etal'
import { Fete, Voeux } from '@/components/fete'
import { Loupe } from '@/components/shell'
import { Photo } from '@/components/ui/photo'
import { Vitrine } from '@/components/vitrine'
import { getUser } from '@/lib/auth'
import { getBanners, getCategories, getPlace, getSaison, listMeals, listProducts, listServices } from '@/lib/catalog'
import { forUser } from '@/lib/db'
import { FAMILIES, fcfa, minutes } from '@/lib/format'
import { jsonLd } from '@/lib/seo'

/** Accueil : une affiche par univers, et une feuille blanche posée dessus avec les atouts, les catégories et les articles. */
export default async function Home() {
  const [products, meals, banners, place, user, rayons, plats, services, saison] = await Promise.all([listProducts({ limit: 60 }), listMeals({ limit: 60 }), getBanners('accueil'), getPlace(), getUser(), getCategories('supermarket'), getCategories('food'), listServices(), getSaison()])
  const suivies = user ? (await forUser(user.id, (tx) => tx`select count(*)::int as n from orders where user_id = ${user.id} and status not in ('delivered', 'cancelled')`))[0].n as number : 0
  // Les vrais vendeurs passent devant la démonstration, puis les articles sans photo
  const ranger = <T extends { slug: string; is_demo: boolean; image_id: string | null }>(l: T[], off: (x: T) => boolean) => {
    const rang = (x: T) => (off(x) ? 8 : 0) + (x.image_id ? 0 : 2) + (x.is_demo ? 1 : 0)
    return l.map((x) => ({ x, r: rang(x) })).sort((a, b) => a.r - b.r).map((y) => y.x)
  }
  const produits = ranger(products.items, (p) => p.total_stock === 0), repas = ranger(meals.items, (p) => !p.is_available || !p.is_open)
  // Une catégorie n'apparaît que si elle a des articles à montrer ici
  const pleines = (cats: { slug: string; name: string }[], l: { category_slug: string }[]) => cats.filter((c) => l.some((x) => x.category_slug === c.slug)).map(({ slug, name }) => ({ slug, name }))
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <Vitrine lumiere={saison && <Fete s={saison} place="lumiere" />} objet={saison && <Fete s={saison} place="objet" />} voeux={saison && <Voeux s={saison} />}
        market={<Feuille suivies={suivies}>
          {produits.length > 0 ? <Etal titre="Au marché" href="/supermarket" base="/supermarket" cats={pleines(rayons, produits)} articles={produits.map((p, i) => ({ cle: p.id, cat: p.category_slug, el: <ArticleSimple i={i % 8} href={`/supermarket/${p.slug}`} nom={p.name} photo={p.image_id} demo={p.is_demo} detail={p.variants > 1 ? `${p.variants} formats` : p.variant_label} prix={p} des={p.variants > 1} choix={p.variants > 1} variantId={p.variant_id} off={p.total_stock === 0} /> }))} />
            : <Depart ville={place?.city.name} cartes={[['/devenir-partenaire', 'vendeuse', 'Ouvrir ma boutique', 'Compte gratuit'], ['/food', 'braises', 'Mark Food', 'Plats et restaurants'], ['/services', 'designer', 'Service', 'Sites, logos, vidéos'], ['/infos/aide', 'sac', 'Comment ça marche', 'Centre d’aide']]} />}
        </Feuille>}
        food={<Feuille suivies={suivies}>
          {repas.length > 0 ? <Etal titre="À table" href="/food" base="/food" cats={pleines(plats, repas)} articles={repas.map((p, i) => ({ cle: p.id, cat: p.category_slug, el: <ArticleSimple i={i % 8} href={`/food/plats/${p.slug}`} nom={p.name} photo={p.image_id} demo={p.is_demo} detail={p.is_open ? minutes(p.prep_min) : 'Restaurant fermé'} prix={p} choix={p.has_options} mealId={p.id} off={!p.is_available || !p.is_open} /> }))} />
            : <Depart ville={place?.city.name} cartes={[['/devenir-partenaire', 'grill', 'Inscrire mon restaurant', 'Compte gratuit'], ['/supermarket', 'etal', 'Market Place', 'Boutiques et produits'], ['/services', 'designer', 'Service', 'Sites, logos, vidéos'], ['/infos/aide', 'sac', 'Comment ça marche', 'Centre d’aide']]} />}
        </Feuille>}
        service={<Feuille suivies={suivies}>
          {services.length > 0 ? <Etal titre="Nos prestations" href="/services" cats={Object.entries(FAMILIES).filter(([k]) => services.some((s) => s.family === k)).map(([slug, name]) => ({ slug, name }))} articles={services.map((s, i) => ({ cle: s.id, cat: s.family, el: <Tuile i={i % 8} href={`/services/${s.slug}`} photo={`s-${s.shape}`} nom={s.name} detail={s.price_from ? `Dès ${fcfa(s.price_from)}` : 'Sur devis'} /> }))} />
            : <Depart cartes={[['/services/devis', 'designer', 'Demander un devis', 'Décrivez votre projet'], ['/supermarket', 'etal', 'Market Place', 'Boutiques et produits'], ['/food', 'braises', 'Mark Food', 'Plats et restaurants'], ['/devenir-partenaire', 'vendeuse', 'Ouvrir ma boutique', 'Compte gratuit']]} />}
        </Feuille>}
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
const Feuille = ({ suivies, children }: { suivies: number; children: React.ReactNode }) => (
  <div className="page pt-7 lg:pt-14">
    {suivies > 0 && <Link href="/compte/commandes" className="surface mb-5 flex min-h-14 items-center justify-between gap-3 px-5 font-bold text-vert"><span>{suivies > 1 ? `${suivies} commandes en cours` : 'Une commande en cours'}</span><ArrowRight size={19} /></Link>}
    {children}
  </div>
)
/** Une photo plein cadre et son nom : destinations et prestations. */
const Tuile = ({ href, photo, nom, detail, i }: { href: string; photo: string; nom: string; detail: string; i: number }) => (
  <article className="tuile-photo surgir" style={{ '--i': i } as React.CSSProperties}>
    <Image src={`/photos/${photo}.webp`} alt="" fill sizes="(min-width: 768px) 24vw, 46vw" />
    <h3><Link href={href} className="after:absolute after:inset-0 after:content-['']">{nom}</Link></h3><p>{detail}</p>
  </article>
)
/** Tant qu'un univers n'a pas d'article, la grille propose de vraies destinations. */
const Depart = ({ ville, cartes }: { ville?: string; cartes: [string, string, string, string][] }) => (
  <section>
    <div className="flex items-center gap-3"><Loupe /><p className="font-semibold text-gris">{ville ? `Aucun vendeur ne dessert encore ${ville}.` : 'Pas encore d’article en vente.'}</p></div>
    <h2 className="mb-4 mt-6 text-[2rem] lg:mb-6 lg:mt-10 lg:text-5xl">Par où commencer</h2>
    <div className="grille">{cartes.map(([href, photo, nom, detail], i) => <Tuile key={href} i={i} href={href} photo={photo} nom={nom} detail={detail} />)}</div>
  </section>
)
