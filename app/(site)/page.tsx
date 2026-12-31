import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { MealCard, ProductCard, RestaurantCard } from '@/components/cards'
import { Hero } from '@/components/hero'
import { Mark } from '@/components/ui/logo'
import { Photo } from '@/components/ui/photo'
import { getBanners, getCategories, getPartners, getPlace, listMeals, listProducts, listRestaurants } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { PARTNER_TYPES } from '@/lib/format'
import { jsonLd } from '@/lib/seo'

export default async function Home() {
  const [products, meals, local, promoP, promoM, restaurants, cats, partners, banners, favs, place] = await Promise.all([
    listProducts({ featured: true, limit: 8 }), listMeals({ featured: true, limit: 8 }), listProducts({ local: true, limit: 6 }),
    listProducts({ promo: true, limit: 6 }), listMeals({ promo: true, limit: 6 }), listRestaurants({ limit: 4 }), getCategories(), getPartners(), getBanners('accueil'), favorites(), getPlace(),
  ])
  const popular = cats.filter((c) => c.count > 0 && c.image_id !== undefined).sort((a, b) => b.count - a.count)
  const market = popular.filter((c) => c.universe === 'supermarket').slice(0, 7), food = popular.filter((c) => c.universe === 'food').slice(0, 7)
  const empty = !products.total && !meals.total
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'WebSite', name: 'Market Home', url: process.env.SITE_URL, inLanguage: 'fr-CI', potentialAction: { '@type': 'SearchAction', target: `${process.env.SITE_URL}/recherche?q={q}`, 'query-input': 'required name=q' } }) }} />
      <Hero market={products.items.slice(0, 4).map((p) => ({ id: p.image_id, name: p.name, price: p.price, href: `/supermarket/${p.slug}` }))}
        food={meals.items.slice(0, 4).map((p) => ({ id: p.image_id, name: p.name, price: p.price, href: `/food/plats/${p.slug}` }))} />

      {/* Deux univers, un seul panier */}
      <section className="bg-creme"><div className="mx-auto max-w-[90rem] px-2 sm:px-4"><div className="page grid gap-10 pb-16 lg:grid-cols-[5fr_7fr] lg:items-center lg:pb-24">
        <div className="lever">
          <h2 className="text-[clamp(2rem,4.6vw,3.6rem)] text-vert">Le marché et la table, dans le même sac.</h2>
          <p className="mt-4 max-w-lg text-lg text-gris">Ajoutez un kilo de tomates et un kedjenou au même panier. Vous payez une seule fois ; chaque vendeur prépare et livre sa part.</p>
        </div>
        <div className="grid grid-cols-[1.15fr_1fr] items-end gap-3 sm:gap-5">
          <div className="devoile relative aspect-[4/5] overflow-hidden rounded-3xl bg-vert-2"><span className="derive absolute inset-0"><Photo id={products.items[4]?.image_id ?? products.items[0]?.image_id ?? null} alt={products.items[4]?.name ?? 'Courses'} sizes="(min-width: 1024px) 32vw, 52vw" /></span></div>
          <div className="devoile relative aspect-[3/4] overflow-hidden rounded-3xl bg-vert-2"><span className="derive absolute inset-0"><Photo id={meals.items[4]?.image_id ?? meals.items[0]?.image_id ?? null} alt={meals.items[4]?.name ?? 'Repas'} sizes="(min-width: 1024px) 26vw, 44vw" /></span></div>
        </div>
      </div></div></section>
      <div className="lisiere court" aria-hidden />

      {empty && (
        <section className="page py-20 text-center"><h2 className="text-3xl text-vert">{place ? `Nous préparons notre arrivée à ${place.city.name}.` : 'Les rayons se remplissent.'}</h2>
          <p className="mx-auto mt-3 max-w-lg text-gris">Aucun vendeur ne dessert encore {place ? 'cette ville' : 'le site'}. Vous tenez un commerce ou un restaurant ? Soyez parmi les premiers.</p>
          <Link href="/devenir-partenaire" className="btn mt-6">Devenir partenaire <ArrowRight size={18} /></Link></section>
      )}

      {popular.length > 0 && (
        <section className="page py-16 lg:py-24">
          <h2 className="text-[clamp(1.8rem,3.6vw,2.8rem)] text-vert">Par où commencer ?</h2>
          {[market, food].map((list, r) => list.length > 0 && (
            <ul key={r} className="defile mt-7 pb-2">
              {list.map((c) => (
                <li key={c.id} className="w-28 sm:w-36"><Link href={`/${r ? 'food' : 'supermarket'}?cat=${c.slug}`} className="group block text-center">
                  <span className={`relative block aspect-square overflow-hidden bg-vert-2 transition-[border-radius] duration-500 ease-sortie ${r ? 'rounded-t-full rounded-b-2xl group-hover:rounded-3xl' : 'rounded-3xl group-hover:rounded-t-full'}`}><Photo id={c.image_id} alt="" sizes="150px" className="transition duration-700 ease-sortie group-hover:scale-110" /></span>
                  <b className="mt-2.5 block text-[0.95rem] leading-tight">{c.name}</b></Link></li>
              ))}
            </ul>
          ))}
        </section>
      )}

      {banners.map((b) => (
        <section key={b.id} className="page pb-8"><div className="relative isolate overflow-hidden rounded-[2rem] bg-vert px-6 py-14 text-creme sm:px-12">
          {b.image_id && <><Photo id={b.image_id} alt="" sizes="90vw" className="-z-20" /><span className="absolute inset-0 -z-10 bg-gradient-to-r from-vert-nuit/90 to-vert-nuit/20" aria-hidden /></>}
          <h2 className="max-w-xl text-3xl sm:text-4xl">{b.title}</h2>{b.subtitle && <p className="mt-3 max-w-md text-creme/85">{b.subtitle}</p>}
          {b.cta_href && b.cta_label && <Link href={b.cta_href} className="btn btn-orange mt-6">{b.cta_label} <ArrowRight size={18} /></Link>}
        </div></section>
      ))}

      {products.items.length > 0 && (
        <section className="page pb-16 lg:pb-24">
          <Tete titre="Les favoris du rayon" href="/supermarket" lien="Tout le Supermarket" />
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{products.items.map((p) => <ProductCard key={p.id} p={p} fav={favs.has(p.id)} />)}</div>
        </section>
      )}

      {meals.items.length > 0 && (
        <section className="relative overflow-hidden bg-vert-nuit text-creme">
          <div className="lisiere lisiere-claire court" aria-hidden />
          <Mark className="derive pointer-events-none absolute -right-24 top-10 h-[34rem] text-vert opacity-50" />
          <div className="page relative py-16 lg:py-24">
            <Tete dark titre="Ce qui mijote en ce moment" href="/food" lien="Toute la carte" />
            <ul className="defile pb-3 lg:grid lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10 lg:overflow-visible">{meals.items.map((p) => <li key={p.id} className="w-[62vw] max-w-72 sm:w-64 lg:w-auto lg:max-w-none"><MealCard dark p={p} fav={favs.has(p.id)} sizes="(min-width: 1024px) 22vw, 62vw" /></li>)}</ul>
          </div>
        </section>
      )}

      {restaurants.length > 0 && (
        <section className="page py-16 lg:py-24">
          <Tete titre="Des tables à découvrir" href="/food/restaurants" lien="Tous les restaurants" />
          <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2">{restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
        </section>
      )}

      {promoP.items.length + promoM.items.length > 0 && (
        <section className="bg-orange py-16 lg:py-20 [&_.text-gris]:text-vert-nuit">
          <div className="page">
            <Tete titre="Les prix qui baissent" href="/promotions" lien="Toutes les promotions" />
            <ul className="defile pb-3">
              {promoP.items.map((p) => <li key={p.id} className="w-[46vw] max-w-60"><ProductCard vt={false} p={p} fav={favs.has(p.id)} /></li>)}
              {promoM.items.map((p) => <li key={p.id} className="w-[46vw] max-w-60"><MealCard vt={false} p={p} fav={favs.has(p.id)} /></li>)}
            </ul>
          </div>
        </section>
      )}

      {local.items.length > 0 && (
        <section className="page grid gap-10 py-16 lg:grid-cols-[4fr_8fr] lg:py-24">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="text-[clamp(2rem,4vw,3.2rem)] text-vert">Né ici, cultivé ici.</h2>
            <p className="mt-4 text-lg text-gris">Attiéké, cajou, karité, cacao : des produits ivoiriens, avec leur origine affichée quand le vendeur la communique.</p>
            <Link href="/supermarket?cat=produits-locaux" className="btn mt-6">Voir les produits locaux <ArrowRight size={18} /></Link>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5">{local.items.map((p) => <ProductCard key={p.id} vt={false} p={p} fav={favs.has(p.id)} />)}</div>
        </section>
      )}

      <section className="bg-creme py-16 lg:py-24"><div className="page">
        <h2 className="max-w-2xl text-[clamp(1.8rem,3.6vw,2.8rem)] text-vert">De votre envie à votre porte, en quatre gestes.</h2>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {[['Choisissez votre ville', 'Seuls les vendeurs qui la desservent s’affichent.'], ['Remplissez votre sac', 'Courses et repas ensemble, dans un panier unique.'], ['Payez par mobile money', 'Wave, Orange Money, MTN ou Moov, selon les moyens actifs.'], ['Recevez ou retirez', 'Suivez chaque commande, puis donnez votre code de remise.']].map(([t, d], i) => (
            <li key={t} className="lever"><span className="grid h-24 w-20 place-items-center rounded-t-full rounded-b-xl bg-vert font-titre text-3xl font-semibold text-orange">{i + 1}</span><h3 className="mt-4 text-xl text-vert">{t}</h3><p className="mt-1.5 text-gris">{d}</p></li>
          ))}
        </ol>
      </div></section>

      {partners.length > 0 && (
        <section className="page py-16 lg:py-20">
          <h2 className="text-[clamp(1.8rem,3.6vw,2.8rem)] text-vert">Ceux qui remplissent le sac</h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {partners.map((p) => (
              <li key={p.id} className="surface lever flex items-center gap-4 p-4">
                <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-t-full rounded-b-lg bg-vert font-titre text-xl font-semibold text-creme">{p.logo_id ? <Photo id={p.logo_id} alt="" sizes="56px" /> : p.is_house ? <Mark className="h-6" /> : p.name[0]}</span>
                <span className="min-w-0"><b className="block truncate">{p.name}</b><span className="text-sm text-gris">{PARTNER_TYPES[p.type as keyof typeof PARTNER_TYPES]}{p.is_demo && ' · démonstration'}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="page"><div className="relative isolate overflow-hidden rounded-[2rem] bg-vert px-6 py-16 text-creme sm:px-14 lg:py-24">
        <Mark className="derive absolute -right-10 top-0 -z-10 h-[115%] text-vert-2" />
        <h2 className="max-w-2xl text-[clamp(2rem,5vw,4rem)]">Votre commerce mérite une plus grande vitrine.</h2>
        <p className="mt-5 max-w-lg text-lg text-creme/85">Supermarché, épicerie, maquis, pâtisserie : gérez votre catalogue, vos stocks, vos horaires et vos commandes depuis votre téléphone.</p>
        <Link href="/devenir-partenaire" className="btn btn-orange mt-8">Devenir partenaire <ArrowRight size={18} /></Link>
      </div></section>
    </>
  )
}
function Tete({ titre, href, lien, dark }: { titre: string; href: string; lien: string; dark?: boolean }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <h2 className={`text-[clamp(1.8rem,3.6vw,2.8rem)] ${dark ? '' : 'text-vert'}`}>{titre}</h2>
      <Link href={href} className="group inline-flex min-h-11 items-center gap-2 font-bold underline decoration-2 underline-offset-[6px]">{lien} <ArrowRight size={18} className="transition-transform duration-300 ease-ressort group-hover:translate-x-1.5" /></Link>
    </div>
  )
}
