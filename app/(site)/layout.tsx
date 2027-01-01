import { CartProvider } from '@/components/cart'
import { Guirlande } from '@/components/decor'
import { Footer } from '@/components/footer'
import { Intro } from '@/components/intro'
import { Header } from '@/components/shell'
import { getUser } from '@/lib/auth'
import { currentCart } from '@/lib/cart'
import { getCities, getPlace, getSaison, getSettings } from '@/lib/catalog'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [cities, place, user, cart, settings, saison] = await Promise.all([getCities(), getPlace(), getUser(), currentCart(), getSettings(), getSaison()])
  return (
    <CartProvider initial={cart}>
      <a href="#contenu" className="btn fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">Aller au contenu</a>
      <Intro />
      <Header cities={cities} place={place && { cityId: place.city.id, communeId: place.commune?.id ?? null, label: place.commune?.name ?? place.city.name }}
        user={user && { name: user.name, href: '/compte' }} decor={saison && <Guirlande s={saison} />} />
      <main id="contenu" className="min-h-[70dvh]">{children}</main>
      <Footer settings={settings} sandbox={process.env.PAYMENT_MODE !== 'live'} />
    </CartProvider>
  )
}
