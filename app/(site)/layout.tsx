import type { Metadata } from 'next'
import { CartProvider } from '@/components/cart'
import { Footer } from '@/components/footer'
import { Intro } from '@/components/intro'
import { Header } from '@/components/shell'
import { getUser } from '@/lib/auth'
import { currentCart } from '@/lib/cart'
import { getCities, getMarche, getPlace, getSettings } from '@/lib/catalog'

export async function generateMetadata(): Promise<Metadata> {
  if (!(await getMarche())) return {}
  return { title: { default: 'Market Home : boutiques, repas et services en Côte d’Ivoire', template: '%s · Market Home' }, description: 'Boutiques, repas et services numériques réunis au même endroit, partout en Côte d’Ivoire.' }
}
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [cities, place, user, cart, settings, marche] = await Promise.all([getCities(), getPlace(), getUser(), currentCart(), getSettings(), getMarche()])
  return (
    <CartProvider initial={cart} marche={marche}>
      <a href="#contenu" className="btn fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">Aller au contenu</a>
      <Intro />
      <Header marche={marche} cities={cities} place={place && { cityId: place.city.id, communeId: place.commune?.id ?? null, label: place.commune?.name ?? place.city.name }}
        user={user && { name: user.name, href: '/compte' }} />
      <main id="contenu" className="min-h-[70dvh]">{children}</main>
      <Footer marche={marche} settings={settings} sandbox={process.env.PAYMENT_MODE !== 'live'} />
    </CartProvider>
  )
}
