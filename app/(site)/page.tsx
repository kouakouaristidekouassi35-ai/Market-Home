import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ArticleSimple } from '@/components/cards'
import { Objet } from '@/components/objet'
import { ChercherChamp } from '@/components/shell'
import { Photo } from '@/components/ui/photo'
import { Titre } from '@/components/ui/bits'
import { Vitrine } from '@/components/vitrine'
import { getUser } from '@/lib/auth'
import { getBanners, getCategories, getPlace, listMeals, listProducts, listServices } from '@/lib/catalog'
import { RAYONS, detoure } from '@/lib/detoures'
import { fcfa, minutes } from '@/lib/format'
import { jsonLd } from '@/lib/seo'
import { UNIVERS, type Univers } from '@/lib/univers'

/** Accueil : une salutation, la recherche, et une vitrine que l'on fait passer du marché aux plats puis aux services. */
export default async function Home() {
  const [products, meals, banners, place, user, rayons, plats, services] = await Promise.all([listProducts({ limit: 48 }), listMeals({ limit: 48 }), getBanners('accueil'), getPlace(), getUser(), getCategories('supermarket'), getCategories('food'), listServices()])
  // Les vrais vendeurs passent devant la démonstration, puis viennent les articles dont le produit est détouré
  const choisir = <T extends { slug: string; is_demo: boolean; image_id: string | null }>(l: T[], off: (x: T) => boolean) => {
    const rang = (x: T) => (off(x) ? 8 : 0) + (!x.is_demo && x.image_id ? 0 : detoure(x) ? 1 : x.image_id ? 2 : 4)
    return l.map((x) => ({ x, r: rang(x) })).sort((a, b) => a.r - b.r).slice(0, 8).map((y) => y.x)
  }
  const produits = choisir(products.items, (p) => p.total_stock === 0), repas = choisir(meals.items, (p) => !p.is_available || !p.is_open)
  const prenom = user?.name.trim().split(/\s+/)[0]
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <section className="page overflow-x-clip pt-24 sm:pt-32">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
          <div><p className="entrer text-lg font-semibold text-gris">Bonjour{prenom && ` ${prenom}`} <span className="salut" aria-hidden>👋</span></p>
            <Titre className="mt-1 text-[clamp(1.85rem,8vw,2.4rem)] text-vert lg:text-[3.2rem]">Que cherchez-vous aujourd’hui ?</Titre></div>
          <ChercherChamp className="entrer mt-5 lg:mb-1 lg:max-w-md" />
        </div>
        <div className="mt-4 lg:mt-8">
          <Vitrine
            market={<>
              <Banniere u="market" titre="Le marché, livré chez vous" texte="Frais, épicerie, boutiques." action="Faire mes courses" fruits />
              <Rayons base="/supermarket" liste={rayons} photos={RAYONS.supermarket} />
              {produits.length > 0 ? <Rangee titre="Produits du moment" href="/supermarket" lien="tous les produits">
                {produits.map((p, i) => <ArticleSimple key={p.id} i={i} href={`/supermarket/${p.slug}`} nom={p.name} photo={p.image_id} coupe={detoure(p)} demo={p.is_demo} detail={p.variants > 1 ? `${p.variants} formats` : p.variant_label} prix={p} des={p.variants > 1} choix={p.variants > 1} variantId={p.variant_id} off={p.total_stock === 0} />)}
              </Rangee> : <Rien ville={place?.city.name} />}
            </>}
            food={<>
              <Banniere u="food" titre="Vos plats, bien chauds" texte="Près de chez vous." action="Commander" />
              <Rayons base="/food" liste={plats} photos={RAYONS.food} />
              {repas.length > 0 ? <Rangee titre="Plats du moment" href="/food" lien="tous les plats">
                {repas.map((p, i) => <ArticleSimple key={p.id} i={i} href={`/food/plats/${p.slug}`} nom={p.name} photo={p.image_id} coupe={detoure(p)} demo={p.is_demo} detail={p.is_open ? minutes(p.prep_min) : 'Restaurant fermé'} prix={p} choix={p.has_options} mealId={p.id} off={!p.is_available || !p.is_open} />)}
              </Rangee> : <Rien ville={place?.city.name} />}
            </>}
            service={<>
              <Banniere u="service" titre="Votre activité, visible en ligne" texte="Site, logo, vidéo, sur devis." action="Voir les services" />
              <Rangee titre="Prestations" href="/services" lien="toutes les prestations">
                {services.map((s, i) => (
                  <article key={s.id} className="article surgir group" style={{ '--i': i } as React.CSSProperties}>
                    <span className="grid aspect-square place-items-center rounded-2xl bg-vert"><Objet shape={s.shape} className="w-[78%]" /></span>
                    <h3 className="mt-3 px-1 text-base leading-tight"><Link href={`/services/${s.slug}`} className="after:absolute after:inset-0 after:content-['']">{s.name}</Link></h3>
                    <p className="mb-3 mt-1 px-1 text-sm text-gris">{s.price_from ? `Dès ${fcfa(s.price_from)}` : 'Sur devis'}</p>
                    <Link href={`/services/devis?prestation=${s.slug}`} aria-label={`Demander un devis, ${s.name}`} className="ajout ajout-clair relative z-10 mt-auto">Devis</Link>
                  </article>
                ))}
              </Rangee>
            </>}
          />
        </div>
      </section>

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
// Cadrage de chaque photo : hauteur et débord en bas (part de la bannière), décalage à droite sur téléphone puis ordinateur (part de la photo), début et fin du fondu
const CLICHES: Record<Univers, { f: string; w: number; h: number; teinte: string; cadre: string[] }> = {
  market: { f: 'marche', w: 1258, h: 1300, teinte: '#0f4d36', cadre: ['140%', '-22%', '23%', '7%', '3%', '42%'] },
  food: { f: 'food', w: 1200, h: 960, teinte: '#4a1f08', cadre: ['126%', '-8%', '25%', '3%', '3%', '42%'] },
  service: { f: 'service', w: 1200, h: 960, teinte: '#0b2b20', cadre: ['160%', '-4%', '15%', '3%', '34%', '60%'] },
}
function Banniere({ u, titre, texte, action, fruits }: { u: Univers; titre: string; texte: string; action: string; fruits?: boolean }) {
  const c = CLICHES[u], cliche = { width: c.w, height: c.h, sizes: '(min-width: 1024px) 45vw, 80vw', className: 'cliche', preload: u === 'market' }
  return (
    <div className="banniere" style={{ '--teinte': c.teinte, '--ch': c.cadre[0], '--cb': c.cadre[1], '--cr': c.cadre[2], '--crl': c.cadre[3], '--m1': c.cadre[4], '--m2': c.cadre[5] } as React.CSSProperties}>
      <div className="fond-b"><Image src={`/accueil/${c.f}.webp`} alt="" {...cliche} /></div>
      <div className="sujet"><Image src={`/detoure/sort-${c.f}.webp`} alt="" {...cliche} />
        {fruits && [['ananas', 'right-[30%] -bottom-2 lg:right-[32%]'], ['tomate', 'right-[15%] -bottom-4 lg:right-[21%]'], ['avocat', '-right-1 -bottom-3 lg:right-[3%]']].map(([f, ou], i) => <span key={f} className={`fruit ${ou}`} style={{ '--i': i } as React.CSSProperties}><Image src={`/detoure/${f}.webp`} alt="" width={560} height={560} sizes="130px" /></span>)}
      </div>
      <div className="texte">
        <Titre as="h2" delay={180} className="text-[clamp(1.4rem,6vw,1.75rem)] sm:text-4xl lg:text-5xl">{titre}</Titre>
        <p className="entrer mt-2 text-sm text-white/90 sm:text-lg" style={{ '--d': '380ms' } as React.CSSProperties}>{texte}</p>
        <Link href={UNIVERS[u].href} data-univers={u} className="btn btn-creme btn-petit entrer mt-3.5 lg:mt-6" style={{ '--d': '480ms' } as React.CSSProperties}>{action} <ArrowRight size={17} /></Link>
      </div>
    </div>
  )
}
function Rayons({ base, liste, photos }: { base: string; liste: { slug: string; name: string; count: number }[]; photos: Record<string, string> }) {
  const l = Object.keys(photos).map((s) => liste.find((c) => c.slug === s && c.count > 0)).filter((c) => c !== undefined)
  if (!l.length) return null
  return (
    <><h2 className="mt-8 text-[1.45rem] text-vert lg:mt-14 lg:text-4xl">Rayons</h2>
      <ul className="mt-4 grid grid-cols-4 gap-2.5 lg:mt-6 lg:grid-cols-8 lg:gap-4">
        {l.map((c, i) => <li key={c.slug} className="surgir" style={{ '--i': i } as React.CSSProperties}><Link href={`${base}?cat=${c.slug}`} className="tuile"><Image src={`/detoure/${photos[c.slug]}.webp`} alt="" width={560} height={560} sizes="(min-width: 1024px) 9vw, 18vw" />{c.name}</Link></li>)}
      </ul></>
  )
}
function Rangee({ titre, href, lien, children }: { titre: string; href: string; lien: string; children: React.ReactNode }) {
  return (
    <section className="pt-8 lg:pt-14">
      <div className="mb-2 flex items-center justify-between gap-4 lg:mb-5">
        <h2 className="text-[1.45rem] text-vert lg:text-4xl">{titre}</h2>
        <Link href={href} className="group inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-vert" aria-label={`Tout voir, ${lien}`}>Tout voir <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" /></Link>
      </div>
      <div className="rayon">{children}</div>
    </section>
  )
}
const Rien = ({ ville }: { ville?: string }) => <p className="mt-10 max-w-lg text-lg text-gris">{ville ? `Aucun vendeur ne dessert encore ${ville}.` : 'Les rayons se remplissent : aucun article pour le moment.'}</p>
