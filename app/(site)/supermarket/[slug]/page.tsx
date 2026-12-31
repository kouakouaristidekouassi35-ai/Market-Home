import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { BuyProduct } from '@/components/buy'
import { Fav, ProductCard } from '@/components/cards'
import { Gallery } from '@/components/product-bits'
import { Reviews } from '@/components/reviews'
import { Demo } from '@/components/ui/bits'
import { getProduct, listProducts } from '@/lib/catalog'
import { favorites } from '@/lib/customer'
import { fcfa } from '@/lib/format'
import { jsonLd } from '@/lib/seo'

type P = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await getProduct((await params).slug)
  if (!p) return { title: 'Produit introuvable' }
  return { title: p.name, description: `${p.name}, dès ${fcfa(p.price)}. ${p.description ?? ''}`.slice(0, 160), alternates: { canonical: `/supermarket/${p.slug}` }, openGraph: p.image_id ? { images: [`/media/${p.image_id}`] } : undefined }
}
export default async function Page({ params }: P) {
  const p = await getProduct((await params).slug)
  if (!p) notFound()
  const [same, favs] = await Promise.all([listProducts({ cat: p.category_slug, exclude: p.id, limit: 5 }), favorites()])
  const more = same.items.length >= 3 ? same.items : [...same.items, ...(await listProducts({ featured: true, exclude: p.id, limit: 8 })).items.filter((x) => !same.items.some((y) => y.id === x.id))].slice(0, 5)
  return (
    <div className="page pt-22 sm:pt-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@type': 'Product', name: p.name, description: p.description, category: p.category_name, image: p.images.map((i) => `${process.env.SITE_URL}/media/${i.id}`),
        offers: p.variantList.map((v) => ({ '@type': 'Offer', name: v.label, price: v.price, priceCurrency: 'XOF', availability: `https://schema.org/${v.stock ? 'InStock' : 'OutOfStock'}`, seller: { '@type': 'Organization', name: p.partner_name } })) }) }} />
      <Link href={`/supermarket?cat=${p.category_slug}`} className="mb-3 inline-flex min-h-11 items-center gap-1 font-semibold"><ChevronLeft size={18} />{p.category_name}</Link>
      <div data-envol className="grid gap-7 md:grid-cols-2 lg:gap-16">
        <Gallery id={p.id} images={p.images} name={p.name} />
        <div className="flex flex-col gap-5 md:sticky md:top-28 md:self-start">
          <div className="flex items-start justify-between gap-4"><div><div className="mb-2 flex gap-2">{p.is_demo && <Demo />}{p.is_local && <span className="etiquette bg-vert/10 text-vert">Produit en Côte d’Ivoire{p.origin && ` · ${p.origin}`}</span>}</div><h1 className="text-[clamp(2rem,4.5vw,3.4rem)] text-vert">{p.name}</h1></div><Fav kind="product" id={p.id} on={favs.has(p.id)} className="shadow-pose" /></div>
          {p.description && <p className="text-lg text-gris">{p.description}</p>}
          <BuyProduct variants={p.variantList} />
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-sable pt-5 text-[0.95rem]">
            <dt className="text-gris">Vendu par</dt><dd className="font-semibold">{p.partner_name}</dd><dt className="text-gris">Rayon</dt><dd><Link className="font-semibold underline underline-offset-4" href={`/supermarket?cat=${p.category_slug}`}>{p.category_name}</Link></dd>
          </dl>
        </div>
      </div>
      <Reviews list={p.reviews} />
      {more.length > 0 && <section className="pt-16"><h2 className="mb-7 text-3xl text-vert">Dans le même panier</h2><ul className="defile pb-3">{more.map((x) => <li key={x.id} className="w-[44vw] max-w-56"><ProductCard p={x} fav={favs.has(x.id)} /></li>)}</ul></section>}
    </div>
  )
}
