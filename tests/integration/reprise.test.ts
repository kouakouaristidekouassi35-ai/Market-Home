import postgres from 'postgres'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { reprendre, type Vendeur } from '../../db/reprise'
import { ADMIN_URL } from '../db'

const sql = postgres(ADMIN_URL, { max: 2, onnotice: () => {} })
const image = await sharp({ create: { width: 20, height: 12, channels: 3, background: '#123b2b' } }).jpeg().toBuffer()
const photo = async (u: string) => { if (u.includes('perdue')) throw new Error('404'); return image }
const article = (o: object) => ({ id: 'iaaaaaaaa1', name: 'T-shirt', price: 6000, cat: 'homme', status: 'published', stock: 5, photos: ['https://x/1.jpg', 'https://x/perdue.jpg'], ...o })
const vendeurs: Vendeur[] = [
  { id: 's1', type: 'shop', slug: 'atelier-repris-2', name: 'Atelier Repris', commune: 'Koumassi', quartier: 'Remblais', phone: '0700000901', pickup: true, logo: 'https://x/logo.jpg', items: [
    article({ sizes: 'M, XL' }), article({ id: 'iaaaaaaaa2', name: 'Rolex', cat: 'montres', brand: 'Rolex' }), article({ id: 'iaaaaaaaa3', name: 'Brouillon', status: 'draft' })] },
  { id: 'r1', type: 'resto', name: 'Table Reprise', commune: 'Bouaké', phone: '0700000902', prep: 20, open: '19:30', close: '05:00', items: [
    article({ id: 'ibbbbbbbb1', name: 'Foutou', price: 500, cat: 'ivoirien', stock: undefined, opts: [['o0', 'Poisson', 1000], ['o1', 'Piment', 0]] })] },
]
beforeAll(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterAll(() => sql.end())

test('les vendeurs de l’ancien site sont repris une seule fois, hors vente jusqu’à leur abonnement', async () => {
  const b = await reprendre(ADMIN_URL, vendeurs, photo)
  expect(b).toMatchObject({ vendeurs: 2, articles: 3, photosPerdues: 2, aVerifier: ['Atelier Repris : Rolex'], sansCompte: [] })
  const [p] = await sql`select p.*, c.slug as ville, (select count(*)::int from partner_members m where m.partner_id = p.id) as membres from partners p join cities c on c.id = p.city_id where p.slug = 'atelier-repris-2'`
  expect(p).toMatchObject({ status: 'approved', paid_until: null, ville: 'abidjan', phone: '+2250700000901', membres: 1, address: 'Remblais, Koumassi' })
  expect(await sql`select 1 from v_products where partner_id = ${p.id}`).toHaveLength(0)
  await sql`update partners set paid_until = now() + interval '1 day' where slug in ('atelier-repris-2', 'table-reprise')`
  const vus = await sql`select slug, price, total_stock, description from v_products where partner_id = ${p.id}`
  expect(vus).toHaveLength(1) // la montre douteuse reste cachée
  expect(vus[0]).toMatchObject({ slug: 't-shirt-iaaaaaaaa1', price: 6000, total_stock: 5 })
  expect(vus[0].description).toContain('M, XL')
  const [m] = await sql`select m.price, (select count(*)::int from meal_option_values v join meal_options o on o.id = v.option_id where o.meal_id = m.id) as choix from v_meals m where m.slug = 'foutou-ibbbbbbbb1'`
  expect(m).toMatchObject({ price: 500, choix: 2 })

  // Une seconde mise en ligne ne recrée ni ne modifie rien, même après une suppression
  await sql`delete from partners where slug = 'atelier-repris-2'`
  expect(await reprendre(ADMIN_URL, vendeurs, photo)).toMatchObject({ vendeurs: 0, articles: 0 })
  expect(await sql`select 1 from partners where slug = 'atelier-repris-2'`).toHaveLength(0)
  await sql`delete from partners where slug = 'table-reprise'`
})
