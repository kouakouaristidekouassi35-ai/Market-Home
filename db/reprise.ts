import { randomBytes } from 'node:crypto'
import postgres from 'postgres'
import sharp from 'sharp'
import { phoneCI, slugify } from '../lib/format.ts'
import { hash } from './seed-reference.ts'

/** Reprend les vendeurs et les articles publiés par l'ancien site, depuis son catalogue public.
 *  Rejouable : un vendeur déjà repris n'est jamais retouché, même s'il a été modifié ou supprimé depuis.
 *  Rien n'est en vente après la reprise : chaque vendeur ouvre son accès puis règle son abonnement. */
type Article = { id: string; name: string; price: number; desc?: string; photos?: string[]; cat: string; status: string; stock?: number; sizes?: string; brand?: string; condition?: string; available?: boolean; opts?: [string, string, number][] | null }
export type Vendeur = { id: string; type: 'shop' | 'resto'; slug?: string; name: string; commune: string; quartier?: string; about?: string; cuisine?: string; phone?: string; logo?: string; cover?: string; zones?: string[]; pickup?: boolean; prep?: number; open?: string; close?: string; items: Article[] }
export type Photo = (url: string) => Promise<Buffer>

const RAYONS: Record<string, [string, string]> = {
  homme: ['Mode homme', 'Tenues et essentiels pour lui.'], femme: ['Mode femme', 'Robes, ensembles et sacs.'], chaussures: ['Chaussures', 'De la sandale à la chaussure de ville.'],
  montres: ['Montres et bijoux', 'Au poignet, chaque jour.'], informatique: ['Informatique', 'Ordinateurs et matériel.'], telephones: ['Téléphones et accessoires', 'Pour rester joignable.'],
  electromenager: ['Électroménager', 'Pour équiper la maison.'], parfum: ['Parfums', 'Une senteur pour chacun.'], parfums: ['Parfums', 'Une senteur pour chacun.'], accessoires: ['Accessoires', 'Le détail qui change tout.'],
  instruments: ['Instruments de musique', 'Pour jouer et faire danser.'], autres: ['Divers', 'Tout le reste, chez nos vendeurs.'], beaute: ['Beauté', 'Prendre soin de soi.'], epicerie: ['Condiments', ''],
}
const PLATS: Record<string, [string, string]> = {
  garba: ['Garba', ''], braise: ['Grillades', ''], alloco: ['Alloco', ''], ivoirien: ['Cuisine ivoirienne', ''], burger: ['Burgers', ''], dessert: ['Desserts', ''], autre: ['Cuisine du monde', 'Des recettes venues d’ailleurs.'],
}
/** Grandes marques vendues à un prix qui ne correspond pas : gardées hors vente jusqu'à vérification de l'authenticité. */
const MARQUES = /\b(rolex|tissot|hugo boss)\b/i
const propre = (s?: string) => (s ?? '').normalize('NFKC').replace(/\s+\n/g, '\n').trim()

async function telecharger(url: string) {
  const u = new URL(url)
  if (u.protocol !== 'https:' || !u.hostname.endsWith('.public.blob.vercel-storage.com')) throw new Error('adresse de photo inattendue')
  const r = await fetch(u, { signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`photo : ${r.status}`)
  return Buffer.from(await r.arrayBuffer())
}

export async function reprendre(adminUrl: string, vendeurs: Vendeur[], photo: Photo = telecharger) {
  const sql = postgres(adminUrl, { max: 1, onnotice: () => {} })
  const bilan = { vendeurs: 0, articles: 0, photos: 0, photosPerdues: 0, aVerifier: [] as string[], sansCompte: [] as string[] }
  const villes = new Map((await sql`select id, slug from cities`).map((c) => [c.slug as string, c.id as number]))
  const communes = new Map((await sql`select c.name, c.city_id from communes c`).map((c) => [c.name as string, c.city_id as number]))
  const ville = (v: Vendeur) => [v.commune, ...(v.zones ?? [])].map((n) => villes.get(slugify(n)) ?? communes.get(n)).find(Boolean) ?? null
  try {
    for (const v of vendeurs) {
      if ((await sql`select 1 from audit_log where action = 'reprise.vendeur' and data->>'source' = ${v.id} limit 1`).length) continue
      const resto = v.type === 'resto', articles = v.items.filter((i) => i.status === 'published' && Number.isInteger(i.price) && i.price > 0)
      // Les photos se chargent avant la transaction, huit à la fois
      const urls = [...new Set([v.logo, v.cover, ...articles.flatMap((i) => i.photos ?? [])].filter((x): x is string => !!x))], images = new Map<string, { data: Buffer; width: number; height: number }>()
      for (let i = 0; i < urls.length; i += 8) await Promise.all(urls.slice(i, i + 8).map(async (u) => {
        try {
          const { data, info } = await sharp(await photo(u), { limitInputPixels: 60_000_000 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true })
          images.set(u, { data, width: info.width, height: info.height })
        } catch (e) { bilan.photosPerdues++; console.warn('Photo non reprise', v.name, String(e).slice(0, 120)) }
      }))
      await sql.begin(async (tx) => {
        const libre = async (table: 'partners' | 'restaurants', base: string) => (await tx`select 1 from ${tx(table)} where slug = ${base}`).length ? `${base}-${v.id}` : base
        const phone = phoneCI(v.phone ?? ''), nom = propre(v.name), slug = await libre('partners', slugify(v.slug ?? '') || slugify(nom) || v.id)
        const [p] = await tx`insert into partners ${tx({ slug, name: nom, type: resto ? 'restaurant' : 'boutique_specialisee', status: 'approved', approved_at: new Date(), phone, city_id: ville(v), address: propre([v.quartier, v.commune === 'Autre ville' ? '' : v.commune].filter(Boolean).join(', ')) || null,
          description: propre(v.about) || null, supports_pickup: !!v.pickup, prep_min: v.prep ?? 30 })} returning id`
        const media = async (u: string | undefined, alt: string) => {
          const m = u && images.get(u)
          if (!m) return null
          bilan.photos++
          return (await tx`insert into media ${tx({ mime: 'image/webp', bytes: m.data, width: m.width, height: m.height, alt, partner_id: p.id })} returning id`)[0].id as string
        }
        const logo = await media(v.logo, `Logo de ${nom}`)
        if (logo) await tx`update partners set logo_id = ${logo} where id = ${p.id}`
        const categorie = async (universe: 'supermarket' | 'food', [name, description]: [string, string]) => {
          const s = slugify(name)
          await tx`insert into categories ${tx({ universe, name, slug: s, description: description || null, sort: 300 })} on conflict do nothing`
          return (await tx`select id from categories where universe = ${universe} and slug = ${s}`)[0].id as number
        }
        let r: string | null = null
        if (resto) {
          const prep = v.prep ?? 20
          r = (await tx`insert into restaurants ${tx({ partner_id: p.id, slug: await libre('restaurants', slug), name: nom, tagline: propre(v.cuisine) || null, description: propre(v.about) || null, cover_id: await media(v.cover, nom), prep_min: prep, prep_max: prep + 20 })} returning id`)[0].id
          if (v.open && v.close) await tx`insert into restaurant_hours(restaurant_id, weekday, opens, closes) select ${r}, d, ${v.open}, ${v.close} from generate_series(0, 6) d`
        }
        for (const i of articles) {
          const name = propre(i.name), lien = `${slugify(name) || 'article'}-${i.id}`, douteux = MARQUES.test(`${name} ${i.brand ?? ''}`)
          if (r) {
            const [m] = await tx`insert into meals ${tx({ partner_id: p.id, restaurant_id: r, category_id: await categorie('food', PLATS[i.cat] ?? PLATS.autre), slug: lien, name, description: propre(i.desc) || null, price: i.price, prep_min: v.prep ?? 25, image_id: await media(i.photos?.[0], name), is_available: i.available !== false })} returning id`
            const choix = (i.opts ?? []).filter(([, n, prix]) => n && prix >= 0)
            if (choix.length) {
              const [o] = await tx`insert into meal_options ${tx({ meal_id: m.id, name: 'Accompagnements', kind: 'side', min_select: 0, max_select: choix.length })} returning id`
              for (const [sort, [, n, prix]] of choix.entries()) await tx`insert into meal_option_values ${tx({ option_id: o.id, name: propre(n), price_delta: prix, sort })}`
            }
          } else {
            const tailles = propre(i.sizes), notes = [propre(i.desc), i.condition === 'used' ? 'Article d’occasion.' : '', tailles ? `Au choix : ${tailles}. Précisez votre choix dans la note de commande.` : '']
            const [a] = await tx`insert into products ${tx({ partner_id: p.id, category_id: await categorie('supermarket', RAYONS[i.cat] ?? RAYONS.autres), slug: lien, name, description: notes.filter(Boolean).join('\n\n') || null, is_active: !douteux })} returning id`
            if (douteux) bilan.aVerifier.push(`${nom} : ${name}`)
            const [x] = await tx`insert into product_variants ${tx({ product_id: a.id, label: 'À l’unité', unit: 'piece', price: i.price })} returning id`
            await tx`update inventory set on_hand = ${Math.max(0, Math.trunc(i.stock ?? 0))} where variant_id = ${x.id}`
            for (const [sort, u] of (i.photos ?? []).entries()) { const m = await media(u, name); if (m) await tx`insert into product_images ${tx({ product_id: a.id, media_id: m, sort })}` }
          }
          bilan.articles++
        }
        // L'accès du vendeur existe, mais personne ne peut s'en servir avant le lien d'activation envoyé par l'administration
        if (phone && !(await tx`select 1 from users where phone = ${phone}`).length) {
          const [u] = await tx`insert into users(phone, password_hash) values (${phone}, ${hash(randomBytes(24).toString('base64'))}) returning id`
          await tx`insert into profiles ${tx({ user_id: u.id, full_name: nom, city_id: ville(v) })}`
          await tx`insert into user_roles values (${u.id}, 'client'), (${u.id}, 'partenaire')`
          await tx`insert into partner_members(partner_id, user_id) values (${p.id}, ${u.id})`
        } else bilan.sansCompte.push(nom)
        await tx`insert into audit_log(action, entity, entity_id, data) values ('reprise.vendeur', 'partners', ${p.id}, ${tx.json({ source: v.id, articles: articles.length })})`
      })
      bilan.vendeurs++
    }
  } finally { await sql.end() }
  return bilan
}

/** Lancé à la mise en ligne quand REPRISE_URL est renseignée. Un échec n'empêche jamais le site de sortir. */
export async function repriseDepuis(adminUrl: string, source: string) {
  try {
    const r = await fetch(source, { signal: AbortSignal.timeout(30_000) })
    if (!r.ok) throw new Error(`catalogue : ${r.status}`)
    const { stores } = (await r.json()) as { stores: Vendeur[] }
    console.log('✓ reprise', JSON.stringify(await reprendre(adminUrl, stores)))
  } catch (e) { console.error('Reprise interrompue', e) }
}
