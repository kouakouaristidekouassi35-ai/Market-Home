import 'server-only'
import { randomBytes } from 'node:crypto'
import { can, requirePartner, requireUser, type User } from './auth'
import { audit, forUser, sql, staff, type Tx } from './db'
import { slugify } from './format'
import { UploadError, saveImage } from './media'
import { getResource, type Field, type Resource } from './resources'

export type Space = 'admin' | 'partenaire'
export type Actor = { user: User; partnerId: string | null; run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> }
/** Droit d'agir sur une ressource. Renvoie null si l'accès est refusé. */
export async function actor(space: Space, r: Resource): Promise<Actor | null> {
  if (space === 'partenaire') {
    const u = await requirePartner()
    return r.partner ? { user: u, partnerId: u.partnerId, run: (fn) => forUser(u.id, fn) } : null
  }
  const u = await requireUser('/admin')
  return can(u, r.perm) ? { user: u, partnerId: null, run: (fn) => staff(u.id, fn) } : null
}
const raw = (s: string) => sql.unsafe(s)
/** Un tableau vide serait lu comme une valeur : on le remplace par un fragment vide. */
const frag = (a: ReturnType<typeof sql>[]) => (a.length ? a : sql``)
const pk = (r: Resource) => r.pk ?? 'id'
export const fieldsFor = (r: Resource, a: Actor) => r.fields.filter((f) => !(f.admin && a.partnerId))
const own = (r: Resource, a: Actor) => (a.partnerId && r.partner !== 'child' ? sql`and t.${sql(r.partner === 'self' ? 'id' : 'partner_id')} = ${a.partnerId}` : sql``)

export async function listRows(tx: Tx, r: Resource, a: Actor, o: { parent?: string; q?: string; page?: number; filters?: Record<string, string> } = {}) {
  const size = r.parent ? 200 : 30
  const rows = await tx`select t.${sql(pk(r))}::text as _id ${frag(r.cols.map((c, i) => sql`, ${raw(c.sql)} as ${sql(`c${i}`)}`))}, count(*) over()::int as _total
    from ${sql(r.table)} t ${raw(r.from ?? '')} where true ${own(r, a)}
    ${o.parent && r.parent ? sql`and t.${sql(r.parent.fk)}::text = ${o.parent}` : sql``}
    ${o.q && r.search ? sql`and norm(concat_ws(' ', ${raw(r.search.join(', '))})) like '%' || norm(${o.q}) || '%'` : sql``}
    ${frag((r.filters ?? []).map((f) => (o.filters?.[f.name] ? sql`and ${raw(f.field)} = ${o.filters[f.name]}` : sql``)))}
    order by ${raw(r.order)} limit ${size} offset ${((o.page ?? 1) - 1) * size}`
  const total = (rows[0]?._total as number) ?? 0
  return { rows: rows as unknown as Record<string, unknown>[], total, pages: Math.ceil(total / size) }
}
export async function getRow(tx: Tx, r: Resource, a: Actor, id: string) {
  const [row] = await tx`select t.*, t.${sql(pk(r))}::text as _id ${frag(r.fields.filter((f) => f.virtual).map((f) => sql`, ${raw(f.virtual!)} as ${sql(f.name)}`))} from ${sql(r.table)} t where t.${sql(pk(r))}::text = ${id} ${own(r, a)}`
  return row as Record<string, unknown> | undefined
}
export async function refOptions(tx: Tx, f: Field, a: Actor, only?: string) {
  const x = f.ref!, id = x.id ?? 'id'
  return (await tx`select ${sql(id)}::text as value, ${raw(x.label)} as label from ${sql(x.from)} where true ${x.where ? sql`and (${raw(x.where)})` : sql``}
    ${x.own && a.partnerId ? sql`and ${sql(x.own)} = ${a.partnerId}` : sql``} ${only !== undefined ? sql`and ${sql(id)}::text = ${only}` : sql``} order by ${raw(x.order ?? '2')} limit 2000`) as unknown as { value: string; label: string }[]
}

class Bad extends Error { constructor(public field: string, m: string) { super(m) } }
async function parse(tx: Tx, r: Resource, a: Actor, f: FormData, creating: boolean) {
  const out: Record<string, unknown> = {}, virt: Record<string, number> = {}
  for (const x of fieldsFor(r, a)) {
    const v = f.get(x.name), s = typeof v === 'string' ? v.trim() : ''
    if (x.type === 'image') {
      if (v instanceof File && v.size) out[x.name] = await saveImage(tx, v, { alt: String(f.get('name') ?? f.get('title') ?? '').slice(0, 120) || undefined, partnerId: a.partnerId, ownerId: a.user.id })
      else if (f.get(`${x.name}__retirer`) && !x.required) out[x.name] = null
      else if (x.required && creating) throw new Bad(x.name, 'Choisissez une image.')
      continue
    }
    if (x.type === 'bool') { out[x.name] = v === 'on'; continue }
    if (!s) { if (x.required) throw new Bad(x.name, `${x.label} : champ obligatoire.`); if (x.virtual) virt[x.name] = Number(x.def ?? 0); else out[x.name] = null; continue }
    if (x.type === 'number') {
      const n = Number(s.replace(',', '.'))
      if (!Number.isFinite(n) || (x.min != null && n < x.min) || (x.max != null && n > x.max) || (!x.step?.match(/any|\./) && !Number.isInteger(n)) || n > 2e9) throw new Bad(x.name, `${x.label} : valeur invalide.`)
      if (x.virtual) virt[x.name] = n; else out[x.name] = n
    } else if (x.type === 'select') { if (!x.options!.some(([k]) => k === s)) throw new Bad(x.name, `${x.label} : choix invalide.`); out[x.name] = s }
    else if (x.type === 'ref') { if (!(await refOptions(tx, x, a, s)).length) throw new Bad(x.name, `${x.label} : choix invalide.`); out[x.name] = s }
    else if (x.type === 'datetime') { const d = new Date(`${s}Z`); if (isNaN(+d)) throw new Bad(x.name, `${x.label} : date invalide.`); out[x.name] = d } // Abidjan est à l'heure UTC
    else if (x.type === 'time') { if (!/^\d\d:\d\d$/.test(s)) throw new Bad(x.name, `${x.label} : heure invalide.`); out[x.name] = s }
    else { if (s.length > (x.type === 'textarea' ? 30000 : 300)) throw new Bad(x.name, `${x.label} : texte trop long.`); out[x.name] = s }
  }
  if (typeof out.cta_href === 'string' && !/^(\/(?!\/)|https:\/\/)/.test(out.cta_href)) throw new Bad('cta_href', 'Le lien doit commencer par / ou https://')
  return { out, virt }
}
export type SaveResult = { error?: string; fields?: Record<string, string>; id?: string }
export async function saveRow(space: Space, key: string, id: string | null, parent: string | null, f: FormData): Promise<SaveResult> {
  const r = getResource(key), a = r && (await actor(space, r))
  if (!r || !a) return { error: 'Accès refusé.' }
  if (!id && (!r.create || (a.partnerId && r.partner === 'self'))) return { error: 'Création impossible.' }
  if (!id && r.parent && !parent) return { error: 'Élément parent manquant.' }
  try {
    return await a.run(async (tx) => {
      const { out, virt } = await parse(tx, r, a, f, !id)
      if (key === 'promotions' && [out.product_id, out.meal_id, out.category_id].filter(Boolean).length !== 1) throw new Bad('product_id', 'Choisissez un produit, un repas ou une catégorie, un seul des trois.')
      if (key === 'plats') { const [p] = await tx`select partner_id from restaurants where id = ${out.restaurant_id as string}`; out.partner_id = p.partner_id }
      else if (a.partnerId && r.partner === 'direct') out.partner_id = a.partnerId
      if (key === 'contenus') out.updated_at = new Date()
      if (key === 'produits' && id) out.updated_at = new Date()
      let rowId = id
      if (id) {
        const res = Object.keys(out).length ? await tx`update ${sql(r.table)} t set ${sql(out as never)} where t.${sql(pk(r))}::text = ${id} ${own(r, a)} returning 1` : [1]
        if (!res.length) return { error: 'Élément introuvable.' }
      } else {
        if (r.parent) { const p = getResource(r.parent.key)!; if (!(await getRow(tx, p, a, parent!))) return { error: 'Élément parent introuvable.' }; out[r.parent.fk] = parent }
        const base = slugify(String(out[r.slugFrom ?? 'title'] ?? out.label ?? ''))
        if (r.slugFrom) out.slug = (await tx`select 1 from ${sql(r.table)} where slug = ${base}`).length ? `${base}-${randomBytes(2).toString('hex')}` : base
        if (r.keyField) out[pk(r)] = base
        const [n] = await tx`insert into ${sql(r.table)} ${sql(out as never)} returning ${sql(pk(r))}::text as id`
        rowId = n.id
      }
      if (key === 'formats') {
        const [old] = await tx`select on_hand, reserved from inventory where variant_id = ${rowId} for update`
        if (virt.stock < old.reserved) throw new Bad('stock', `${old.reserved} articles sont réservés par des commandes : le stock ne peut pas descendre en dessous.`)
        await tx`update inventory set on_hand = ${virt.stock}, low_threshold = ${virt.low}, updated_at = now() where variant_id = ${rowId}`
        if (virt.stock !== old.on_hand) await tx`insert into stock_movements(variant_id, delta, reason, actor_id) values (${rowId}, ${virt.stock - old.on_hand}, 'ajustement', ${a.user.id})`
      }
      if (!a.partnerId) await audit(tx, a.user.id, id ? 'modification' : 'creation', r.table, rowId!)
      return { id: rowId! }
    })
  } catch (e) { return explain(e) }
}
export async function removeRow(space: Space, key: string, id: string): Promise<SaveResult> {
  const r = getResource(key), a = r && (await actor(space, r))
  if (!r?.remove || !a) return { error: 'Accès refusé.' }
  try {
    return await a.run(async (tx) => {
      if (key === 'formats' && (await tx`select 1 from inventory where variant_id::text = ${id} and reserved > 0`).length) return { error: 'Des commandes en cours réservent ce format. Désactivez-le plutôt.' }
      const res = await tx`delete from ${sql(r.table)} t where t.${sql(pk(r))}::text = ${id} ${own(r, a)} returning 1`
      if (!res.length) return { error: 'Élément introuvable.' }
      if (!a.partnerId) await audit(tx, a.user.id, 'suppression', r.table, id)
      return {}
    })
  } catch (e) { return explain(e) }
}
function explain(e: unknown): SaveResult {
  if (e instanceof Bad) return { error: e.message, fields: { [e.field]: e.message } }
  if (e instanceof UploadError) return { error: e.message }
  const c = (e as { code?: string }).code
  if (c === '23505') return { error: 'Cet élément existe déjà.' }
  if (c === '23503') return { error: 'Impossible : cet élément est utilisé ailleurs, ou un choix ne correspond pas. Désactivez-le plutôt que de le supprimer.' }
  if (c === '23514') return { error: 'Valeurs incohérentes : vérifiez les minimums, maximums et dates.' }
  if (c === '42501') return { error: 'Accès refusé.' }
  throw e
}
