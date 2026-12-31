import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { MealCard, ProductCard, RestaurantCard, ServiceCard, ShopCard } from '@/components/cards'
import { Hero } from '@/components/hero'
import { Photo } from '@/components/ui/photo'
import { getBanners, getCategories, getPlace, listMeals, listProducts, listRestaurants, listServices, listShops } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { jsonLd } from '@/lib/seo'
import { UNIVERS } from '@/lib/univers'

export default async function Home() {
  const [products, meals, local, promoP, promoM, restaurants, cats, shops, banners, services, favs, place] = await Promise.all([
    listProducts({ featured: true, limit: 8 }), listMeals({ featured: true, limit: 8 }), listProducts({ local: true, limit: 6 }),
    listProducts({ promo: true, limit: 6 }), listMeals({ promo: true, limit: 6 }), listRestaurants({ limit: 4 }), getCategories(), listShops(), getBanners('accueil'), listServices(), favorites(), getPlace(),
  ])
  const popular = cats.filter((c) => c.count > 0 && c.image_id).sort((a, b) => b.count - a.count)
  const rayons = popular.filter((c) => c.universe === 'supermarket').slice(0, 10), tables = popular.filter((c) => c.universe === 'food').slice(0, 10)
  const star = services.filter((s) => s.is_featured).slice(0, 6)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <Hero shots={{
        market: products.items.slice(0, 2).map((p) => ({ id: p.image_id, name: p.name, price: p.price, href: `/supermarket/${p.slug}` })),
        food: meals.items.filter((p) => p.image_id).slice(0, 2).map((p) => ({ id: p.image_id, name: p.name, price: p.price, href: `/food/plats/${p.slug}` })),
        service: star.slice(0, 2).map((s) => ({ id: null, name: s.name, price: s.price_from, href: `/services/${s.slug}` })),
      }} />

      {/* La suite glisse par-dessus la scène, comme une feuille posée */}
      <div className="relative z-10 -mt-9 overflow-x-clip rounded-t-[2.5rem] bg-(--sol) pt-1 sm:rounded-t-[3.5rem]">
      {!products.total && !meals.total && (
        <section className="page py-20 text-center"><h2 className="text-[clamp(2rem,5vw,3.4rem)] text-vert">{place ? `Nous préparons notre arrivée à ${place.city.name}.` : 'Les rayons se remplissent.'}</h2>
          <p className="mx-auto mt-4 max-w-lg text-lg text-gris">Aucun vendeur ne dessert encore {place ? 'cette ville' : 'le site'}. Vous tenez un commerce ou un restaurant ? Soyez parmi les premiers.</p>
          <Link href="/devenir-partenaire" className="btn mt-6">Devenir partenaire <ArrowRight size={18} /></Link></section>
      )}

      {banners.map((b) => (
        <section key={b.id} className="page pt-14"><div className="relative isolate overflow-hidden rounded-[2.25rem] bg-vert px-6 py-14 text-white shadow-haut sm:px-12 sm:py-20">
          {b.image_id && <><Photo id={b.image_id} alt="" sizes="90vw" className="-z-20" /><span className="absolute inset-0 -z-10 bg-gradient-to-r from-vert-nuit/92 to-vert-nuit/25" aria-hidden /></>}
          <h2 className="max-w-xl text-4xl sm:text-5xl">{b.title}</h2>{b.subtitle && <p className="mt-3 max-w-md text-lg text-white/85">{b.subtitle}</p>}
          {b.cta_href && b.cta_label && <Link href={b.cta_href} className="btn btn-vif mt-6">{b.cta_label} <ArrowRight size={18} /></Link>}
        </div></section>
      ))}

      {/* Market Place : plein jour */}
      {products.items.length > 0 && (
        <section data-u="market" className="page pb-16 pt-16 lg:pb-28 lg:pt-28">
          <Entete titre="Le rayon du moment" href="/supermarket" lien="Tout Market Place" />
          {rayons.length > 0 && <ul className="defile mb-9 !gap-3 py-2">{rayons.map((c) => (
            <li key={c.id}><Link href={`/supermarket?cat=${c.slug}`} className="puce group !min-h-14 !rounded-[1.25rem] !pl-2 !text-base"><span className="relative h-10 w-10 overflow-hidden rounded-xl"><Photo id={c.image_id} alt="" sizes="48px" className="transition duration-500 group-hover:scale-120" /></span>{c.name}</Link></li>
          ))}</ul>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{products.items.map((p) => <ProductCard key={p.id} p={p} fav={favs.has(p.id)} />)}</div>
          {shops.length > 1 && <div className="mt-14"><Entete titre="Les boutiques" href="/boutiques" lien="Toutes les boutiques" petit /><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shops.slice(0, 3).map((s) => <ShopCard key={s.id} s={s} />)}</div></div>}
        </section>
      )}

      {/* Mark Food : la braise */}
      {meals.items.length > 0 && (
        <section data-u="food" className="relative isolate overflow-hidden rounded-[2.5rem] text-white sm:rounded-[3.5rem]" style={{ background: 'radial-gradient(70% 45% at 85% 0%, #b4530f 0%, #5a2407 45%, #2b1203 100%)' }}>
          <Image src="/scene/food.webp" alt="" width={1000} height={786} sizes="(min-width: 1024px) 40vw, 70vw" className="tourne-vue pointer-events-none absolute -right-16 -top-6 -z-10 h-auto w-[62%] max-w-xl opacity-95 max-sm:opacity-40" />
          <div className="page py-16 lg:py-28">
            <Entete clair titre="Ce qui mijote en ce moment" href="/food" lien="Toute la carte" />
            {tables.length > 0 && <ul className="defile mb-9 !gap-5 py-2">{tables.map((c) => (
              <li key={c.id} className="w-24 sm:w-32"><Link href={`/food?cat=${c.slug}`} className="group block text-center"><span className="relative block aspect-square overflow-hidden rounded-full shadow-[0_18px_30px_-14px_#000,0_0_0_5px_rgb(255_255_255/.1)] transition duration-700 ease-sortie group-hover:rotate-12 group-hover:scale-105"><Photo id={c.image_id} alt="" sizes="130px" className="transition duration-700 group-hover:-rotate-12 group-hover:scale-115" /></span><b className="mt-3 block text-[0.95rem] leading-tight">{c.name}</b></Link></li>
            ))}</ul>}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{meals.items.map((p) => <MealCard key={p.id} p={p} fav={favs.has(p.id)} />)}</div>
            {restaurants.length > 0 && <div className="mt-16"><Entete clair titre="Des tables à découvrir" href="/food/restaurants" lien="Tous les restaurants" petit /><div className="grid gap-4 sm:grid-cols-2 sm:gap-5">{restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}</div></div>}
          </div>
        </section>
      )}

      {/* Un seul panier */}
      <section className="page py-20 lg:py-32">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
          <div className="relative"><span className="halo -inset-8" /><Image src="/scene/ensemble.webp" alt="Un sac Market Home entouré de produits, d’un plat et d’écrans" width={1000} height={692} sizes="(min-width: 1024px) 45vw, 92vw" className="tourne-vue relative h-auto w-full" /></div>
          <div><h2 className="text-[clamp(2.3rem,5vw,4.4rem)] text-vert">Le marché et la table, dans le même sac.</h2>
            <p className="mt-5 max-w-lg text-lg text-gris">Ajoutez un kilo de tomates et un kedjenou au même panier. Vous payez une seule fois ; chaque vendeur prépare et livre sa part.</p>
            <ul className="mt-8 grid gap-3">{[['Des frais visibles', 'Livraison et délai s’affichent avant de payer, selon votre commune.'], ['Une commande suivie', 'Préparation, départ, arrivée : chaque étape apparaît dans votre compte.'], ['Une remise sécurisée', 'Un code à quatre chiffres confirme la livraison en main propre.']].map(([t, d]) => <li key={t} className="carte-market lever relief p-5"><span className="reflet" /><h3 className="text-xl text-vert">{t}</h3><p className="mt-1 text-gris">{d}</p></li>)}</ul></div>
        </div>
      </section>

      {/* Service : la nuit */}
      <section data-u="service" className="relative isolate overflow-hidden rounded-[2.5rem] text-[#eafff4] sm:rounded-[3.5rem]" style={{ background: UNIVERS.service.ciel }}>
        <span aria-hidden className="trame absolute inset-0 -z-10" />
        <div className="page py-16 lg:py-28">
          <div className="mb-10 grid items-end gap-6 lg:grid-cols-[1.3fr_1fr]"><h2 className="text-[clamp(2.4rem,6vw,5.2rem)]">Vos services numériques en un seul endroit.</h2><div><p className="max-w-md text-lg text-[#c2ddd0]">Un site, une image de marque, une vidéo : décrivez votre besoin, l’équipe vous répond avec un devis.</p><Link href="/services/devis" className="btn btn-vif mt-5">Demander un devis <ArrowRight size={19} /></Link></div></div>
          {star.length > 0 && <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">{star.map((s) => <ServiceCard key={s.id} s={s} />)}</div>}
          <Link href="/services" className="btn btn-verre mt-8">Toutes les prestations <ArrowRight size={18} /></Link>
        </div>
      </section>

      {local.items.length > 0 && (
        <section className="page grid gap-10 py-20 lg:grid-cols-[4fr_8fr] lg:py-32">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <h2 className="text-[clamp(2.4rem,5vw,4.2rem)] text-vert">Né ici, cultivé ici.</h2>
            <p className="mt-4 text-lg text-gris">Attiéké, cajou, karité, cacao : des produits ivoiriens, avec leur origine affichée quand le vendeur la communique.</p>
            <Link href="/supermarket?cat=produits-locaux" className="btn mt-6">Voir les produits ivoiriens <ArrowRight size={18} /></Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">{local.items.map((p) => <ProductCard key={p.id} vt={false} p={p} fav={favs.has(p.id)} />)}</div>
        </section>
      )}

      {promoP.items.length + promoM.items.length > 0 && (
        <section className="overflow-hidden pb-20 lg:pb-32"><div className="page">
          <Entete titre="Les prix qui baissent" href="/promotions" lien="Toutes les promotions" />
          <ul className="defile -my-6 py-6">
            {promoP.items.map((p) => <li key={p.id} className="w-[46vw] max-w-64"><ProductCard vt={false} p={p} fav={favs.has(p.id)} /></li>)}
            {promoM.items.map((p) => <li key={p.id} className="w-[52vw] max-w-72"><MealCard vt={false} p={p} fav={favs.has(p.id)} /></li>)}
          </ul>
        </div></section>
      )}

      <section className="page"><div className="devoile relative isolate overflow-hidden rounded-[2.25rem] px-6 py-16 text-white sm:px-14 lg:py-28" style={{ background: UNIVERS.market.ciel }}>
        <Image src="/scene/market.webp" alt="" width={1000} height={903} sizes="(min-width: 768px) 44vw, 1px" className="tourne-vue absolute -bottom-10 right-0 -z-10 hidden h-auto w-[44%] md:block" />
        <h2 className="max-w-[12ch] text-[clamp(2.4rem,6vw,5rem)]">Votre commerce, ouvert partout.</h2>
        <p className="mt-5 max-w-md text-lg text-white/90">Boutique, épicerie, maquis, pâtisserie : gérez votre catalogue, vos stocks et vos commandes depuis votre téléphone.</p>
        <Link href="/devenir-partenaire" className="btn btn-vif mt-8">Devenir partenaire <ArrowRight size={18} /></Link>
      </div></section>
      </div>
    </>
  )
}
function Entete({ titre, href, lien, clair, petit }: { titre: string; href: string; lien: string; clair?: boolean; petit?: boolean }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <h2 className={`${petit ? 'text-[clamp(1.7rem,3vw,2.6rem)]' : 'max-w-[13ch] text-[clamp(2.4rem,6vw,5.2rem)]'} ${clair ? '' : 'text-vert'}`}>{titre}</h2>
      <Link href={href} className={`btn btn-petit ${clair ? 'btn-verre' : 'btn-trait'}`}>{lien} <ArrowRight size={17} /></Link>
    </div>
  )
}
