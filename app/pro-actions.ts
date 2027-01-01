'use server'
import { randomBytes } from 'node:crypto'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { allow, can, requireAgent, requirePartner, requireStaff, requireUser, sha, token } from '@/lib/auth'
import { audit, forUser, notify, staff, system } from '@/lib/db'
import { getMarche } from '@/lib/catalog'
import { METHODS, PARTNER_TYPES, isRestaurantType, phoneCI, slugify, type Method, type OrderStatus } from '@/lib/format'
import { removeRow, saveRow, type Space } from '@/lib/manage'
import { UploadError, saveDocument, saveImage } from '@/lib/media'
import { moveOrder } from '@/lib/orders'
import { settleRefund } from '@/lib/payments'
import { openTrial, trialReady } from '@/lib/payments/saspay'
import { openSubscription } from '@/lib/payments/subscriptions'
import type { State } from './actions'

const uuid = (v: unknown) => z.uuid().safeParse(v).data ?? null
const space = (v: string): Space => (v === 'admin' ? 'admin' : 'partenaire')
type R = Promise<{ error?: string }>

export async function saveResource(sp: string, key: string, id: string | null, parent: string | null, _: State, f: FormData): Promise<State> {
  const r = await saveRow(space(sp), key, id, parent, f)
  if (r.error) return { error: r.error, fields: r.fields, values: Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === 'string') as [string, string][]) }
  if (!id && !parent) redirect(`/${space(sp)}/gerer/${key}/${r.id}?cree=1`)
  return { ok: 'Enregistré.' }
}
export async function removeResource(sp: string, key: string, id: string): R { return removeRow(space(sp), key, id) }

// Candidature partenaire --------------------------------------------------
export async function applyPartner(_: State, f: FormData): Promise<State> {
  const u = await requireUser('/devenir-partenaire')
  if (u.partnerId) return { error: 'Votre compte est déjà rattaché à un commerce.' }
  const text = Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>
  const p = z.object({
    name: z.string().trim().min(2, 'Indiquez le nom de l’entreprise.').max(80), manager_name: z.string().trim().min(2, 'Indiquez le responsable.').max(80),
    phone: z.string().transform((v, c) => phoneCI(v) ?? (c.addIssue({ code: 'custom', message: 'Numéro ivoirien à 10 chiffres attendu.' }), z.NEVER)), email: z.email('Adresse email invalide.'),
    city_id: z.coerce.number().int().positive('Choisissez une ville.'), address: z.string().trim().min(4, 'Indiquez l’adresse.').max(200),
    type: z.enum(Object.keys(PARTNER_TYPES) as [keyof typeof PARTNER_TYPES], 'Choisissez un type.'), description: z.string().trim().min(20, 'Décrivez votre activité en quelques mots (20 caractères minimum).').max(2000), accept: z.literal('on', 'Acceptez les conditions partenaires.'),
  }).safeParse(text)
  if (!p.success) return { error: 'Vérifiez les champs signalés.', fields: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])), values: text }
  if (!isRestaurantType(p.data.type) && !(await getMarche())) return { error: 'Seuls les restaurants peuvent s’inscrire pour le moment.', fields: { type: 'Choisissez un type.' }, values: text }
  const docs = f.getAll('documents').filter((d): d is File => d instanceof File && d.size > 0).slice(0, 5), logo = f.get('logo')
  if (!docs.length) return { error: 'Joignez au moins un justificatif.', values: text }
  if (!(await allow(`partner:${u.id}`, 5, 3600))) return { error: 'Trop de tentatives. Réessayez dans une heure.', values: text }
  try {
    await system(async (tx) => {
      const { accept: _a, ...d } = p.data
      const [x] = await tx`insert into partners ${tx({ ...d, slug: `${slugify(d.name)}-${randomBytes(2).toString('hex')}`, supports_delivery: true, supports_pickup: true })} returning id`
      await tx`insert into partner_members values (${x.id}, ${u.id})`
      await tx`insert into user_roles values (${u.id}, 'partenaire') on conflict do nothing`
      if (logo instanceof File && logo.size) await tx`update partners set logo_id = ${await saveImage(tx, logo, { alt: d.name, partnerId: x.id, ownerId: u.id })} where id = ${x.id}`
      for (const doc of docs) await tx`insert into partner_documents(partner_id, media_id, label) values (${x.id}, ${await saveDocument(tx, doc, { partnerId: x.id, ownerId: u.id })}, ${doc.name.slice(0, 120)})`
      if (isRestaurantType(d.type)) await tx`insert into restaurants(partner_id, slug, name, address) select id, slug, name, address from partners where id = ${x.id}`
      for (const s of await tx`select distinct ur.user_id from user_roles ur join roles r on r.key = ur.role where r.permissions && array['*','partners']`) await notify(tx, s.user_id, 'Nouvelle candidature', `${d.name} souhaite devenir partenaire.`, `/admin/gerer/partenaires/${x.id}`)
      await audit(tx, u.id, 'candidature', 'partners', x.id)
    })
  } catch (e) { if (e instanceof UploadError) return { error: e.message, values: text }; throw e }
  redirect('/partenaire?bienvenue=1')
}

// Abonnement --------------------------------------------------------------
export async function paySubscription(method: Method) {
  const u = await requirePartner()
  if (!Object.hasOwn(METHODS, method)) return { error: 'Demande invalide.' }
  if (!(await allow(`pay:${u.id}`, 20, 3600))) return { error: 'Trop de tentatives. Réessayez dans une heure.' }
  return openSubscription(u.partnerId, u.id, method)
}

// Commandes ---------------------------------------------------------------
async function badCode(orderId: string, code: string) {
  if (!(await allow(`code:${orderId}`, 8, 900))) return 'Trop d’essais. Réessayez dans 15 minutes.'
  const [o] = await system((tx) => tx`select handover_code from orders where id = ${orderId}`)
  return o?.handover_code === code.trim() ? null : 'Code de remise incorrect.'
}
export async function partnerMove(id: string, to: OrderStatus, extra?: string): R {
  const u = await requirePartner()
  if (!uuid(id)) return { error: 'Commande introuvable.' }
  const [o] = await forUser(u.id, (tx) => tx`select status, mode from orders where id = ${id} and partner_id = ${u.partnerId}`)
  if (!o || o.status === 'pending') return { error: 'Commande introuvable.' }
  if (to === 'delivering' || (to === 'delivered' && o.mode !== 'pickup')) return { error: 'C’est au livreur de confirmer cette étape.' }
  if (to === 'cancelled') { if (!extra?.trim()) return { error: 'Indiquez le motif : le client le verra.' }; if (o.status === 'delivering') return { error: 'La commande est déjà en route.' } }
  if (to === 'delivered') { const bad = await badCode(id, extra ?? ''); if (bad) return { error: bad } }
  return moveOrder(id, to, u.id, to === 'cancelled' ? extra!.trim().slice(0, 200) : undefined, { only: [o.status], otherwise: 'La commande vient de changer d’état. Rechargez la page.' })
}
export async function agentMove(id: string, to: OrderStatus, code?: string): R {
  const u = await requireAgent()
  if (!uuid(id) || !['delivering', 'delivered'].includes(to)) return { error: 'Action impossible.' }
  const [o] = await forUser(u.id, (tx) => tx`select o.status from orders o join deliveries d on d.order_id = o.id where o.id = ${id} and d.agent_id = ${u.agentId}`)
  if (!o) return { error: 'Cette commande ne vous est pas affectée.' }
  if (to === 'delivered') { if (o.status !== 'delivering') return { error: 'Prenez d’abord la commande en charge.' }; const bad = await badCode(id, code ?? ''); if (bad) return { error: bad } }
  return moveOrder(id, to, u.id, undefined, { only: [o.status], otherwise: 'La commande vient de changer d’état. Rechargez la page.' })
}
export async function adminMove(id: string, to: OrderStatus, note?: string): R {
  const u = await requireStaff('orders')
  if (!uuid(id)) return { error: 'Commande introuvable.' }
  if (to === 'paid') return { error: 'Seul le prestataire de paiement peut confirmer un paiement.' }
  if (to === 'cancelled' && !note?.trim()) return { error: 'Indiquez le motif : le client le verra.' }
  return moveOrder(id, to, u.id, note?.trim().slice(0, 200))
}
export async function assignAgent(orderId: string, agentId: string | null): R {
  const u = await requireStaff('delivery')
  if (!uuid(orderId) || (agentId && !uuid(agentId))) return { error: 'Choix invalide.' }
  return staff(u.id, async (tx) => {
    const [o] = await tx`select number, mode, status from orders where id = ${orderId} for update`
    if (!o || o.mode !== 'delivery' || !['accepted', 'preparing', 'ready'].includes(o.status)) return { error: 'L’affectation est possible entre l’acceptation et le départ de la commande.' }
    if (agentId) { const [a] = await tx`select user_id from delivery_agents where id = ${agentId} and is_active`; if (!a) return { error: 'Livreur indisponible.' }; await notify(tx, a.user_id, 'Nouvelle livraison', `La commande ${o.number} vous est affectée.`, '/livreur') }
    await tx`insert into deliveries(order_id, agent_id, assigned_at) values (${orderId}, ${agentId}, now()) on conflict (order_id) do update set agent_id = excluded.agent_id, assigned_at = now()`
    await audit(tx, u.id, 'livreur.affecte', 'orders', orderId, { agentId })
    return {}
  })
}

// Administration ----------------------------------------------------------
export async function setPartnerStatus(id: string, status: 'approved' | 'rejected' | 'suspended', note?: string): R {
  const u = await requireStaff('partners')
  if (!uuid(id) || !['approved', 'rejected', 'suspended'].includes(status)) return { error: 'Demande invalide.' }
  if (status !== 'approved' && !note?.trim()) return { error: 'Indiquez le motif : le partenaire le verra.' }
  return staff(u.id, async (tx) => {
    const [p] = await tx`update partners set status = ${status}, status_note = ${note?.trim() || null}, approved_at = case when ${status} = 'approved' then coalesce(approved_at, now()) else approved_at end where id = ${id} and not is_house returning is_demo or coalesce(paid_until > now(), false) as active`
    if (!p) return { error: 'Partenaire introuvable.' }
    const title = { approved: 'Votre commerce est validé', rejected: 'Candidature refusée', suspended: 'Commerce suspendu' }[status]
    for (const m of await tx`select user_id from partner_members where partner_id = ${id}`) await notify(tx, m.user_id, title, note?.trim() || (p.active ? 'Vos articles sont de nouveau en vente.' : 'Dernière étape : payez votre abonnement mensuel pour commencer à vendre.'), status === 'approved' && !p.active ? '/partenaire/abonnement' : '/partenaire')
    await audit(tx, u.id, `partenaire.${status}`, 'partners', id, { note })
    return {}
  })
}
export async function setUserStatus(id: string, status: 'active' | 'suspended'): R {
  const u = await requireStaff('users')
  if (!uuid(id) || id === u.id || !['active', 'suspended'].includes(status)) return { error: 'Action impossible sur ce compte.' }
  return staff(u.id, async (tx) => {
    if (!can(u, '*') && (await tx`select 1 from user_roles ur join roles r on r.key = ur.role where ur.user_id = ${id} and cardinality(r.permissions) > 0`).length) return { error: 'Seul un administrateur peut suspendre un membre de l’équipe.' }
    await tx`update users set status = ${status} where id = ${id} and status <> 'deleted'`
    if (status === 'suspended') await tx`delete from sessions where user_id = ${id}`
    await audit(tx, u.id, `compte.${status}`, 'users', id)
    return {}
  })
}
export async function setRoles(id: string, _: State, f: FormData): Promise<State> {
  const u = await requireStaff('*')
  if (!uuid(id)) return { error: 'Compte introuvable.' }
  const roles = f.getAll('roles').map(String)
  if (id === u.id && !roles.includes('admin')) return { error: 'Vous ne pouvez pas retirer votre propre accès administrateur.' }
  return staff(u.id, async (tx) => {
    await tx`delete from user_roles where user_id = ${id} and role in (select key from roles where cardinality(permissions) > 0)`
    await tx`insert into user_roles select ${id}, key from roles where cardinality(permissions) > 0 and key = any(${roles}) on conflict do nothing`
    await audit(tx, u.id, 'roles', 'users', id, { roles })
    return { ok: 'Rôles enregistrés.' }
  })
}
export async function makeAgent(id: string, _: State, f: FormData): Promise<State> {
  const u = await requireStaff('delivery')
  const city = Number(f.get('city_id'))
  if (!uuid(id) || !city) return { error: 'Choisissez une ville.' }
  return staff(u.id, async (tx) => {
    await tx`insert into delivery_agents(user_id, city_id, vehicle) values (${id}, ${city}, ${String(f.get('vehicle') ?? '').slice(0, 60) || null}) on conflict (user_id) do update set city_id = excluded.city_id, vehicle = excluded.vehicle, is_active = true`
    await tx`insert into user_roles values (${id}, 'livreur') on conflict do nothing`
    await audit(tx, u.id, 'livreur.nomme', 'users', id)
    return { ok: 'Ce compte a maintenant accès à l’espace livreur.' }
  })
}
export async function resetLink(id: string): Promise<{ error?: string; url?: string; neuf?: boolean }> {
  const u = await requireStaff('users')
  if (!uuid(id)) return { error: 'Compte introuvable.' }
  const t = token()
  return staff(u.id, async (tx) => {
    if (!can(u, '*') && (await tx`select 1 from user_roles ur join roles r on r.key = ur.role where ur.user_id = ${id} and cardinality(r.permissions) > 0`).length) return { error: 'Seul un administrateur peut le faire pour un membre de l’équipe.' }
    await tx`delete from password_resets where user_id = ${id}`
    // Un compte jamais ouvert (vendeur repris) reçoit un lien d'activation, à envoyer sans se presser
    const [c] = await tx`select last_login_at is null as neuf from users where id = ${id} and status = 'active'`
    if (!c) return { error: 'Ce compte n’est pas actif.' }
    await tx`insert into password_resets(token_hash, user_id, expires_at) values (${sha(t)}, ${id}, now() + ${c.neuf ? '7 days' : '2 hours'}::interval)`
    await audit(tx, u.id, 'mot_de_passe.lien', 'users', id)
    return { url: `${process.env.SITE_URL ?? ''}/reinitialiser/${t}`, neuf: c.neuf }
  })
}
export async function moderate(id: string, status: 'published' | 'hidden'): R {
  const u = await requireStaff('content')
  if (!uuid(id) || !['published', 'hidden'].includes(status)) return { error: 'Avis introuvable.' }
  await staff(u.id, async (tx) => { await tx`update reviews set status = ${status} where id = ${id}`; await audit(tx, u.id, `avis.${status}`, 'reviews', id) })
  return {}
}
export async function markRefunded(id: string): R {
  const u = await requireStaff('finance')
  if (!uuid(id)) return { error: 'Remboursement introuvable.' }
  await staff(u.id, async (tx) => { await settleRefund(tx, id, 'succeeded', null); await audit(tx, u.id, 'remboursement.manuel', 'refunds', id) })
  return {}
}
export async function createPayout(partnerId: string): R {
  const u = await requireStaff('finance')
  if (!uuid(partnerId)) return { error: 'Partenaire introuvable.' }
  return staff(u.id, async (tx) => {
    const rows = await tx`select order_id, base, amount from commissions where partner_id = ${partnerId} and payout_id is null for update`
    if (!rows.length) return { error: 'Rien à reverser.' }
    const gross = rows.reduce((n, r) => n + r.base, 0), commission = rows.reduce((n, r) => n + r.amount, 0)
    const [p] = await tx`insert into payouts(partner_id, gross, commission, net) values (${partnerId}, ${gross}, ${commission}, ${gross - commission}) returning id`
    await tx`update commissions set payout_id = ${p.id} where order_id in ${tx(rows.map((r) => r.order_id))}`
    await audit(tx, u.id, 'reversement.cree', 'payouts', p.id, { net: gross - commission })
    return {}
  })
}
export async function payPayout(id: string, reference: string): R {
  const u = await requireStaff('finance')
  if (!uuid(id) || !reference.trim()) return { error: 'Indiquez la référence du virement ou du transfert.' }
  return staff(u.id, async (tx) => {
    const [p] = await tx`update payouts set status = 'paid', paid_at = now(), reference = ${reference.trim().slice(0, 120)} where id = ${id} and status = 'pending' returning partner_id`
    if (!p) return { error: 'Reversement déjà réglé.' }
    for (const m of await tx`select user_id from partner_members where partner_id = ${p.partner_id}`) await notify(tx, m.user_id, 'Reversement effectué', `Référence ${reference.trim()}.`, '/partenaire/finances')
    await audit(tx, u.id, 'reversement.paye', 'payouts', id, { reference })
    return {}
  })
}
/** Essai avec du vrai argent, lancé par l'administrateur pour lui-même. */
export async function trySaspay(_: State, f: FormData): Promise<State> {
  const u = await requireStaff('*'), email = z.email().safeParse(f.get('email')).data
  if (!email) return { error: 'Indiquez une adresse email valide.' }
  if (!trialReady()) return { error: 'La clé SasPay n’est pas renseignée.' }
  if (!(await allow(`essai:${u.id}`, 5, 3600))) return { error: 'Trop d’essais. Réessayez dans une heure.' }
  let s: { id: string; url: string }
  try { s = await openTrial(email, `${process.env.SITE_URL}/admin/paiements`) } catch (e) {
    console.error('Essai SasPay', e)
    return { error: `SasPay a refusé l’ouverture : ${String((e as Error).message).slice(0, 300)}`, values: { email } }
  }
  await staff(u.id, (tx) => audit(tx, u.id, 'saspay.essai', 'payments', s.id))
  redirect(s.url)
}
/** Supprime tout le catalogue de démonstration et les commandes de test qui s'y rapportent. */
export async function purgeDemo(): R {
  const u = await requireStaff('*')
  await staff(u.id, async (tx) => {
    const ids = (await tx`select id from checkouts c where is_sandbox and exists (select 1 from orders o join partners p on p.id = o.partner_id where o.checkout_id = c.id and (p.is_demo or exists (select 1 from order_items i left join products x on x.id = i.product_id left join meals m on m.id = i.meal_id where i.order_id = o.id and (x.is_demo or m.is_demo))))`).map((r) => r.id as string)
    if (ids.length) {
      await tx`update orders set status = 'cancelled' where checkout_id in ${tx(ids)} and status not in ('delivered','cancelled')`
      await tx`delete from refunds where payment_id in (select id from payments where checkout_id in ${tx(ids)})`
      await tx`delete from orders where checkout_id in ${tx(ids)}`
      await tx`delete from payments where checkout_id in ${tx(ids)}`
      await tx`delete from checkouts where id in ${tx(ids)}`
    }
    // Un abonnement réglé en mode test ne donne pas le droit de vendre pour de vrai
    await tx`delete from subscriptions where is_sandbox`
    await tx`update partners p set paid_until = greatest(free_until, (select max(period_end) from subscriptions s where s.partner_id = p.id and s.status = 'succeeded')) where paid_until is not null`
    await tx`delete from payouts where partner_id in (select id from partners where is_demo)`
    for (const t of ['promotions', 'meals', 'products', 'partners', 'delivery_zones', 'services'] as const) await tx`delete from ${tx(t)} where is_demo`
    await tx`delete from media where credit is not null and not exists (select 1 from product_images p where p.media_id = media.id) and not exists (select 1 from meals m where m.image_id = media.id) and not exists (select 1 from restaurants r where r.cover_id = media.id) and not exists (select 1 from categories c where c.image_id = media.id) and not exists (select 1 from banners b where b.image_id = media.id)`
    await tx`update settings set value = 'non' where key = 'demo_visible'`
    await audit(tx, u.id, 'demonstration.purge', 'settings', undefined, { commandes: ids.length })
  })
  return {}
}
