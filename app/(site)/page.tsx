import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ArticleSimple } from '@/components/cards'
import { ChercherChamp } from '@/components/shell'
import { Photo } from '@/components/ui/photo'
import { getBanners, getPlace, listMeals, listProducts } from '@/lib/catalog'
import { minutes } from '@/lib/format'
import { jsonLd } from '@/lib/seo'
import { UNIVERS, type Univers } from '@/lib/univers'

const ENTREES: [Univers, string, string][] = [
  ['market', 'Sac en toile rempli de légumes frais', 'Produits frais, épicerie et boutiques.'],
  ['food', 'Assiette de riz et poulet grillé', 'Les plats des restaurants près de chez vous.'],
  ['service', 'Homme travaillant sur un site à son bureau', 'Site, logo ou vidéo, sur devis.'],
]
/** Accueil volontairement court : une photo, trois portes, deux rangées d'articles. Une seule couleur d'accent, le vert. */
export default async function Home() {
  const [products, meals, banners, place] = await Promise.all([listProducts({ featured: true, limit: 12 }), listMeals({ featured: true, limit: 12 }), getBanners('accueil'), getPlace()])
  // De vraies photos d'abord, et une seule par rayon pour varier ce que l'on voit
  const avec = <T extends { image_id: string | null; category_id: number }>(l: T[]) => {
    const vus = new Set<number>(), rang = (x: T) => (x.image_id ? 0 : 2) + (vus.has(x.category_id) ? 1 : (vus.add(x.category_id), 0))
    return l.map((x) => ({ x, r: rang(x) })).sort((a, b) => a.r - b.r).slice(0, 4).map((y) => y.x)
  }
  const produits = avec(products.items), plats = avec(meals.items)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <section className="page grid items-center gap-8 pt-24 sm:pt-32 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="max-w-[13ch] text-[clamp(2.4rem,10vw,3.2rem)] text-vert lg:text-[clamp(3.4rem,5vw,5.2rem)]">Le marché, les repas et les services, chez vous.</h1>
          <p className="mt-4 max-w-md text-lg text-gris lg:mt-6 lg:text-xl">Commandez auprès de vendeurs et de restaurants de Côte d’Ivoire.</p>
          <ChercherChamp className="mt-6 max-w-lg lg:mt-9" />
        </div>
        <Image src="/accueil/marche.webp" alt="Une vendeuse souriante tend un fruit sur son étal de marché" width={1800} height={1860} preload sizes="(min-width: 1024px) 45vw, 92vw" className="aspect-[5/4] w-full rounded-[1.75rem] object-cover object-[50%_20%] lg:aspect-[1/1] lg:max-h-[74vh]" />
      </section>

      {banners.map((b) => (
        <section key={b.id} className="page pt-14"><div className="relative isolate overflow-hidden rounded-[1.75rem] bg-vert px-6 py-12 text-white sm:px-12 sm:py-16">
          {b.image_id && <><Photo id={b.image_id} alt="" sizes="90vw" className="-z-20" /><span className="absolute inset-0 -z-10 bg-vert-nuit/70" aria-hidden /></>}
          <h2 className="max-w-xl text-3xl sm:text-5xl">{b.title}</h2>{b.subtitle && <p className="mt-3 max-w-md text-lg">{b.subtitle}</p>}
          {b.cta_href && b.cta_label && <Link href={b.cta_href} className="btn btn-creme mt-6">{b.cta_label} <ArrowRight size={18} /></Link>}
        </div></section>
      ))}

      <section aria-label="Les trois univers" className="page pt-14 lg:pt-24">
        <ul className="grid gap-8 md:grid-cols-3 md:gap-6">
          {ENTREES.map(([k, alt, texte]) => (
            <li key={k}><Link href={UNIVERS[k].href} data-univers={k} className="group block rounded-[1.75rem]">
              <span className="block overflow-hidden rounded-[1.75rem]"><Image src={`/accueil/${k}.webp`} alt={alt} width={1200} height={960} sizes="(min-width: 768px) 31vw, 92vw" className="aspect-[16/10] w-full object-cover transition duration-700 ease-sortie group-hover:scale-104 md:aspect-[5/4]" /></span>
              <span className="mt-4 flex items-center justify-between gap-3"><b className="font-titre text-2xl font-semibold tracking-tight text-vert">{UNIVERS[k].name}</b><ArrowRight size={22} className="text-vert transition-transform duration-300 group-hover:translate-x-1" /></span>
              <span className="mt-1 block text-gris">{texte}</span>
            </Link></li>
          ))}
        </ul>
      </section>

      {!produits.length && !plats.length && (
        <section className="page pt-20 lg:pt-28"><h2 className="text-3xl text-vert sm:text-5xl">{place ? `Nous préparons notre arrivée à ${place.city.name}.` : 'Les rayons se remplissent.'}</h2>
          <p className="mt-4 max-w-lg text-lg text-gris">Aucun vendeur ne dessert encore {place ? 'cette ville' : 'le site'}.</p></section>
      )}
      {produits.length > 0 && (
        <Rangee titre="Les produits du moment" href="/supermarket" lien="Tous les produits">
          {produits.map((p) => <ArticleSimple key={p.id} href={`/supermarket/${p.slug}`} nom={p.name} photo={p.image_id} demo={p.is_demo} detail={p.variants > 1 ? `${p.variants} formats` : p.variant_label} prix={p} des={p.variants > 1} choix={p.variants > 1} variantId={p.variant_id} off={p.total_stock === 0} />)}
        </Rangee>
      )}
      {plats.length > 0 && (
        <Rangee titre="Les plats du moment" href="/food" lien="Tous les plats">
          {plats.map((p) => <ArticleSimple key={p.id} href={`/food/plats/${p.slug}`} nom={p.name} photo={p.image_id} demo={p.is_demo} detail={p.is_open ? minutes(p.prep_min) : 'Restaurant fermé'} prix={p} choix={p.has_options} mealId={p.id} off={!p.is_available || !p.is_open} />)}
        </Rangee>
      )}

      <section className="page pt-16 lg:pt-28">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-vert/15 pt-10">
          <div><h2 className="text-2xl text-vert sm:text-3xl">Vous tenez un commerce ou un restaurant ?</h2><p className="mt-2 text-gris">Vendez sur Market Home depuis votre téléphone.</p></div>
          <Link href="/devenir-partenaire" className="btn btn-trait">Devenir partenaire <ArrowRight size={18} /></Link>
        </div>
      </section>
    </>
  )
}
function Rangee({ titre, href, lien, children }: { titre: string; href: string; lien: string; children: React.ReactNode }) {
  return (
    <section className="page pt-16 lg:pt-28">
      <div className="mb-5 flex items-center justify-between gap-4 lg:mb-8">
        <h2 className="text-[clamp(1.6rem,4vw,2.8rem)] text-vert">{titre}</h2>
        <Link href={href} className="inline-flex min-h-11 shrink-0 items-center font-semibold text-vert underline decoration-vert/30 underline-offset-4 hover:decoration-vert" aria-label={`Tout voir : ${lien}`}>Tout voir</Link>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">{children}</div>
    </section>
  )
}
