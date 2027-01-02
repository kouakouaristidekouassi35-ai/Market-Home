import type { Metadata } from 'next'
import { Checkout } from '@/components/checkout'
import type { Address } from '@/components/form'
import { requireUser } from '@/lib/auth'
import { getCities, getPlace } from '@/lib/catalog'
import { forUser } from '@/lib/db'
import { availableMethods, isLive } from '@/lib/payments'
import { quoteFor } from '@/app/actions'

export const metadata: Metadata = { title: 'Commander', robots: { index: false } }
export default async function Page() {
  const u = await requireUser('/commander')
  const [addresses, cities, place] = await Promise.all([forUser(u.id, (tx) => tx`select a.*, c.name as city, co.name as commune from addresses a join cities c on c.id = a.city_id left join communes co on co.id = a.commune_id where a.user_id = ${u.id} order by is_default desc, created_at desc`), getCities(), getPlace()])
  const list = [...addresses] as unknown as Address[]
  const first = list[0]?.id ?? null
  return <Checkout initial={await quoteFor(first)} addresses={list} cities={cities} me={{ name: u.name, phone: u.phone, cityId: place?.city.id, communeId: place?.commune?.id }} methods={availableMethods()} sandbox={!isLive()} />
}
