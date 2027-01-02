import Image from 'next/image'
import Form from 'next/form'
import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import { ArticleSimple } from '@/components/cards'
import { Etal } from '@/components/etal'
import { Fete, Voeux } from '@/components/fete'
import { Sac } from '@/components/sac'
import { PlaceChip } from '@/components/shell'
import { Titre } from '@/components/ui/bits'
import { Photo } from '@/components/ui/photo'
import { getUser } from '@/lib/auth'
import { getBanners, getCategories, getMarche, getPlace, getSaison, listMeals, listProducts, listServices } from '@/lib/catalog'
import { forUser } from '@/lib/db'
import { FAMILIES, fcfa, minutes } from '@/lib/format'
import { MOSAIQUE, MOSAIQUE_REPAS, TAILLES } from '@/lib/objets'
import { jsonLd } from '@/lib/seo'
import { UNIVERS } from '@/lib/univers'

/** Accueil : le sac de la marque et la recherche, la mosaïque des rayons, les deux autres univers, puis les articles en vente. */
export default async function Home() {
  const [products, meals, banners, place, user, rayons, plats, services, saison, marche] = await Promise.all([listProducts({ limit: 60 }), listMeals({ limit: 60 }), getBanners('accueil'), getPlace(), getUser(), getCategories('supermarket'), getCategories('food'), listServices(), getSaison(), getMarche()])
  const suivies = user ? (await forUser(user.id, (tx) => tx`select count(*)::int as n from orders where user_id = ${user.id} and status not in ('delivered', 'cancelled')`))[0].n as number : 0
  // Les vrais vendeurs passent devant la démonstration, puis les articles sans photo
  const ranger = <T extends { slug: string; is_demo: boolean; image_id: string | null }>(l: T[], off: (x: T) => boolean) => {
    const rang = (x: T) => (off(x) ? 8 : 0) + (x.image_id ? 0 : 2) + (x.is_demo ? 1 : 0)
    return l.map((x) => ({ x, r: rang(x) })).sort((a, b) => a.r - b.r).map((y) => y.x)
  }
  const produits = ranger(products.items, (p) => p.total_stock === 0), repas = ranger(meals.items, (p) => !p.is_available || !p.is_open)
  // Une catégorie n'apparaît que si elle a des articles à montrer ici
  const pleines = (cats: { slug: string; name: string }[], l: { category_slug: string }[]) => cats.filter((c) => l.some((x) => x.category_slug === c.slug)).map(({ slug, name }) => ({ slug, name }))
  const cats = marche ? rayons : plats, racine = marche ? '/supermarket' : '/food'
  const tuiles = (marche ? MOSAIQUE : MOSAIQUE_REPAS).flatMap(([slug, fond, photos]) => { const cat = cats.find((c) => c.slug === slug); return cat ? [{ cat, fond, photos }] : [] }).slice(0, 5)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <section data-ton="nuit" data-ciel="market" className="ciel ciel-accueil">
        {saison && <Fete s={saison} place="lumiere" />}
        <div className="page relative flex h-full flex-col pb-5 pt-22 lg:justify-center lg:pb-0 lg:pt-20">
          <div className="entrer sm:hidden"><PlaceChip label={place && (place.commune?.name ?? place.city.name)} dark /></div>
          <Titre className="titre-accueil">{marche ? 'On cuisine quoi aujourd’hui ?' : 'On mange quoi aujourd’hui ?'}</Titre>
          {saison && <Voeux s={saison} />}
          <Sac className="sac-accueil">{saison && <Fete s={saison} place="objet" />}</Sac>
          <Form action="/recherche" role="search" className="recherche entrer" style={{ '--d': '450ms' } as React.CSSProperties}>
            <Search size={21} aria-hidden /><input name="q" type="search" required enterKeyHint="search" placeholder={marche ? 'Chercher un produit' : 'Chercher un plat'} aria-label={marche ? 'Rechercher un produit, un plat ou un service' : 'Rechercher un plat, un restaurant ou un service'} /><button aria-label="Lancer la recherche"><ArrowRight size={21} /></button>
          </Form>
        </div>
      </section>

      <section className="page pt-7 lg:pt-14">
        {suivies > 0 && <Link href="/compte/commandes" className="surface mb-5 flex min-h-14 items-center justify-between gap-3 px-5 font-bold text-vert"><span>{suivies > 1 ? `${suivies} commandes en cours` : 'Une commande en cours'}</span><ArrowRight size={19} /></Link>}
        <div className="mb-2.5 flex items-center justify-between gap-4 lg:mb-6"><h2 className="titre-rayon">{marche ? 'Rayons' : 'Envies'}</h2><Link href={racine} className="inline-flex min-h-11 items-center font-bold text-emeraude">Tout voir</Link></div>
        <div className="mosaique">
          {tuiles.map(({ cat, fond, photos }, i) => (
            <article key={cat.slug} className={`rayon fond-${fond} surgir`} style={{ '--i': i } as React.CSSProperties}>
              {photos.map(([p, style]) => <Image key={p} src={`/objets/${p}.webp`} alt="" width={TAILLES[p][0]} height={TAILLES[p][1]} sizes="(min-width: 1024px) 20rem, 40vw" style={style} />)}
              <h3><Link href={`${racine}?cat=${cat.slug}`} className="after:absolute after:inset-0 after:content-['']">{cat.name}</Link></h3>
              {cat.count > 0 && <p>{cat.count} {marche ? 'produit' : 'plat'}{cat.count > 1 ? 's' : ''}</p>}
            </article>
          ))}
          <article className="rayon rayon-tous surgir" style={{ '--i': tuiles.length } as React.CSSProperties}><h3><Link href={racine} data-univers={marche ? 'market' : 'food'} className="after:absolute after:inset-0 after:content-['']">{marche ? `${rayons.length} rayons` : 'Toute la carte'}</Link></h3><ArrowRight size={26} aria-hidden /></article>
          {(['food', 'service'] as const).map((k, i) => (
            <article key={k} className="rayon rayon-univers surgir" style={{ '--i': tuiles.length + 1 + i } as React.CSSProperties}><Image src={`/photos/${k === 'food' ? 'braises' : 'v-service'}.webp`} alt="" fill sizes="(min-width: 1024px) 40rem, 46vw" style={{ '--oy': k === 'food' ? '60%' : '22%' } as React.CSSProperties} /><h3><Link href={k === 'food' && !marche ? '/food/restaurants' : UNIVERS[k].href} data-univers={k} className="after:absolute after:inset-0 after:content-['']">{k === 'food' && !marche ? 'Restaurants' : UNIVERS[k].name}</Link></h3></article>
          ))}
        </div>
      </section>

      {produits.length > 0 && <div className="page pt-10 lg:pt-20"><Etal titre="Au marché" href="/supermarket" base="/supermarket" cats={pleines(rayons, produits)} articles={produits.map((p, i) => ({ cle: p.id, cat: p.category_slug, el: <ArticleSimple i={i % 8} href={`/supermarket/${p.slug}`} nom={p.name} photo={p.image_id} demo={p.is_demo} detail={p.variants > 1 ? `${p.variants} formats` : p.variant_label} prix={p} des={p.variants > 1} choix={p.variants > 1} variantId={p.variant_id} off={p.total_stock === 0} /> }))} /></div>}
      {repas.length > 0 && <div className="page pt-10 lg:pt-20"><Etal titre="À table" href="/food" base="/food" cats={pleines(plats, repas)} articles={repas.map((p, i) => ({ cle: p.id, cat: p.category_slug, el: <ArticleSimple i={i % 8} href={`/food/plats/${p.slug}`} nom={p.name} photo={p.image_id} demo={p.is_demo} detail={p.is_open ? minutes(p.prep_min) : 'Restaurant fermé'} prix={p} choix={p.has_options} mealId={p.id} off={!p.is_available || !p.is_open} /> }))} /></div>}
      {services.length > 0 && <div className="page pt-10 lg:pt-20"><Etal titre="Nos prestations" href="/services" cats={Object.entries(FAMILIES).filter(([k]) => services.some((s) => s.family === k)).map(([slug, name]) => ({ slug, name }))} articles={services.map((s, i) => ({ cle: s.id, cat: s.family, el: <Tuile i={i % 8} href={`/services/${s.slug}`} photo={`s-${s.shape}`} nom={s.name} detail={s.price_from ? `Dès ${fcfa(s.price_from)}` : 'Sur devis'} /> }))} /></div>}

      {banners.map((b) => (
        <section key={b.id} className="page pt-14"><div className="relative isolate overflow-hidden rounded-[1.75rem] bg-vert px-6 py-12 text-white sm:px-12 sm:py-16">
          {b.image_id && <><Photo id={b.image_id} alt="" sizes="90vw" className="-z-20" /><span className="absolute inset-0 -z-10 bg-vert-nuit/70" aria-hidden /></>}
          <h2 className="max-w-xl text-3xl sm:text-5xl">{b.title}</h2>{b.subtitle && <p className="mt-3 max-w-md text-lg">{b.subtitle}</p>}
          {b.cta_href && b.cta_label && <Link href={b.cta_href} className="btn btn-creme mt-6">{b.cta_label} <ArrowRight size={18} /></Link>}
        </div></section>
      ))}

      <section className="page pt-10 lg:pt-20">
        <div className="lever flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-vert/15 pt-10">
          <div><h2 className="text-2xl text-vert sm:text-3xl">{marche ? 'Vous tenez un commerce ou un restaurant ?' : 'Vous tenez un restaurant ?'}</h2><p className="mt-2 text-gris">{produits.length + repas.length ? 'Vendez sur Market Home depuis votre téléphone.' : `Pas encore ${marche ? 'd’article' : 'de plat'} en vente${place ? ` à ${place.city.name}` : ''}. Ouvrez ${marche ? 'la première boutique' : 'le premier restaurant'}.`}</p></div>
          <Link href="/devenir-partenaire" className="btn btn-trait">Devenir partenaire <ArrowRight size={18} /></Link>
        </div>
      </section>
    </>
  )
}
/** Une photo plein cadre et son nom : destinations et prestations. */
const Tuile = ({ href, photo, nom, detail, i }: { href: string; photo: string; nom: string; detail: string; i: number }) => (
  <article className="tuile-photo surgir" style={{ '--i': i } as React.CSSProperties}>
    <Image src={`/photos/${photo}.webp`} alt="" fill sizes="(min-width: 768px) 24vw, 46vw" />
    <h3><Link href={href} className="after:absolute after:inset-0 after:content-['']">{nom}</Link></h3><p>{detail}</p>
  </article>
)
