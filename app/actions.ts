'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { allow, checkPassword, clientIp, cookieOpts, endSession, getUser, hashPassword, requireUser, safeNext, sha, startSession } from '@/lib/auth'
import { cartId, cartOwner, currentCart, mergeGuestCart, readCart, type Cart } from '@/lib/cart'
import { audit, forUser, system } from '@/lib/db'
import { phoneCI, type Method } from '@/lib/format'
import { addressSchema, moveOrder, placeOrder } from '@/lib/orders'
import { openPayment, providers } from '@/lib/payments'
import { sandboxEvent } from '@/lib/payments/sandbox'
import { POST as webhook } from './api/paiements/[provider]/route'

export type State = { error?: string; ok?: string; fields?: Record<string, string>; values?: Record<string, string> } | null
const text = (f: FormData) => Object.fromEntries([...f.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$')).map(([k, v]) => [k, v as string]))
function invalid(e: z.ZodError, f: FormData): State {
  const { password: _p, current: _c, ...values } = text(f)
  return { error: 'Vérifiez les champs signalés.', fields: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])), values }
}

// Lieu --------------------------------------------------------------------
export async function setPlace(city: number | null, commune: number | null) {
  const jar = await cookies()
  if (!city) jar.delete('mh_lieu')
  else jar.set('mh_lieu', `${Number(city)}.${Number(commune) || ''}`, { ...cookieOpts, maxAge: 365 * 86400 })
}

// Panier ------------------------------------------------------------------
export type CartReply = { cart: Cart; error?: string }
export async function getCart(): Promise<Cart> { return currentCart() }
export async function addToCart(input: { variantId?: string; mealId?: string; options?: string[]; note?: string; qty: number }): Promise<CartReply> {
  const p = z.object({ variantId: z.uuid().optional(), mealId: z.uuid().optional(), options: z.array(z.uuid()).max(30).default([]), note: z.string().trim().max(200).optional(), qty: z.number().int().min(1).max(99) }).safeParse(input)
  if (!p.success) return { cart: await currentCart(), error: 'Article invalide.' }
  const { variantId, mealId, options, note, qty } = p.data
  const owner = await cartOwner()
  const error = await system(async (tx) => {
    if (variantId) {
      const [v] = await tx`select v.stock from v_variants v join v_products p on p.id = v.product_id where v.id = ${variantId}`
      if (!v) return 'Ce produit n’est plus en vente.'
      const id = await cartId(tx, owner, true)
      const [cur] = await tx`select qty from cart_items where cart_id = ${id} and variant_id = ${variantId}`
      const want = (cur?.qty ?? 0) + qty
      if (want > v.stock) return v.stock ? `Stock limité à ${v.stock}${cur ? `, vous en avez déjà ${cur.qty}` : ''}.` : 'Rupture de stock.'
      await tx`insert into cart_items(cart_id, variant_id, qty) values (${id}, ${variantId}, ${qty}) on conflict (cart_id, variant_id) where variant_id is not null do update set qty = least(99, cart_items.qty + ${qty})`
    } else if (mealId) {
      const [m] = await tx`select is_available, is_open from v_meals where id = ${mealId}`
      if (!m?.is_available) return 'Ce plat est indisponible.'
      if (!m.is_open) return 'Le restaurant est fermé en ce moment.'
      const groups = await tx`select o.name, o.min_select, o.max_select, (select count(*)::int from meal_option_values v where v.option_id = o.id and v.is_available and v.id = any(${options}::uuid[])) as n from meal_options o where o.meal_id = ${mealId}`
      for (const g of groups) if (g.n < g.min_select || g.n > g.max_select) return `${g.name} : ${g.n < g.min_select ? 'faites un choix' : `${g.max_select} choix au maximum`}.`
      if (groups.reduce((n, g) => n + g.n, 0) !== new Set(options).size) return 'Une option n’est plus disponible.'
      const id = await cartId(tx, owner, true)
      const sorted = [...new Set(options)].sort()
      const [same] = await tx`update cart_items set qty = least(99, qty + ${qty}) where cart_id = ${id} and meal_id = ${mealId} and options = ${sorted}::uuid[] and note is not distinct from ${note || null} returning id`
      if (!same) await tx`insert into cart_items(cart_id, meal_id, options, note, qty) values (${id}, ${mealId}, ${sorted}::uuid[], ${note || null}, ${qty})`
    } else return 'Article invalide.'
  })
  return { cart: await currentCart(), error }
}
export async function setQty(itemId: string, qty: number): Promise<CartReply> {
  const ok = z.uuid().safeParse(itemId).success && Number.isInteger(qty) && qty >= 0 && qty <= 99
  const owner = await cartOwner()
  if (ok) await system(async (tx) => {
    const id = await cartId(tx, owner, false)
    if (!id) return
    if (qty === 0) await tx`delete from cart_items where id = ${itemId} and cart_id = ${id}`
    else await tx`update cart_items set qty = ${qty} where id = ${itemId} and cart_id = ${id}`
  })
  return { cart: await currentCart() }
}

// Devis -------------------------------------------------------------------
const quoteSchema = z.object({
  service: z.union([z.literal(''), z.uuid()]).optional(),
  name: z.string().trim().min(2, 'Indiquez votre nom.').max(80),
  phone: z.string().transform((v, c) => phoneCI(v) ?? (c.addIssue({ code: 'custom', message: 'Numéro ivoirien à 10 chiffres attendu.' }), z.NEVER)),
  email: z.union([z.literal('').transform(() => null), z.email('Adresse email invalide.')]).optional().transform((v) => v ?? null),
  budget: z.string().trim().max(80).optional(), deadline: z.string().trim().max(80).optional(),
  message: z.string().trim().min(20, 'Décrivez votre projet en une ou deux phrases.').max(3000),
})
/** Enregistre une demande de devis. Aucun paiement : l'équipe répond, le client suit la réponse dans son compte. */
export async function requestQuote(_: State, f: FormData): Promise<State> {
  const p = quoteSchema.safeParse(text(f))
  if (!p.success) return invalid(p.error, f)
  if (!(await allow(`devis:${await clientIp()}`, 6, 3600))) return { error: 'Trop de demandes envoyées. Réessayez dans une heure.', values: text(f) }
  const d = p.data, u = await getUser()
  return system(async (tx) => {
    const [s] = d.service ? await tx`select id, name from services where id = ${d.service} and is_active` : []
    if (d.service && !s) return { error: 'Cette prestation n’est plus proposée.', values: text(f) }
    const [r] = await tx`insert into service_requests ${tx({ service_id: s?.id ?? null, service_name: s?.name ?? null, user_id: u?.id ?? null, name: d.name, phone: d.phone, email: d.email, budget: d.budget || null, deadline: d.deadline || null, message: d.message })} returning number`
    return { ok: `Demande n° ${r.number} enregistrée. ${u ? 'Suivez la réponse dans votre compte, rubrique Devis.' : 'Notre équipe vous répondra au numéro indiqué.'}` }
  })
}

// Compte ------------------------------------------------------------------
const password = z.string().min(8, 'Au moins 8 caractères.').max(200)
const signupSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom.').max(80),
  phone: z.string().transform((v, c) => phoneCI(v) ?? (c.addIssue({ code: 'custom', message: 'Numéro ivoirien à 10 chiffres attendu.' }), z.NEVER)),
  email: z.union([z.literal('').transform(() => null), z.email('Adresse email invalide.')]).optional().transform((v) => v ?? null),
  password, cgv: z.literal('on', 'Acceptez les conditions pour continuer.'),
})
export async function signup(_: State, f: FormData): Promise<State> {
  const p = signupSchema.safeParse(text(f))
  if (!p.success) return invalid(p.error, f)
  if (!(await allow(`signup:${await clientIp()}`, 10, 3600))) return { error: 'Trop de tentatives. Réessayez dans une heure.' }
  const d = p.data, hash = await hashPassword(d.password)
  const res = await system(async (tx) => {
    const [dup] = await tx`select 1 from users where phone = ${d.phone} or (${d.email}::citext is not null and email = ${d.email})`
    if (dup) return 'Un compte existe déjà avec ce téléphone ou cet email.'
    const [u] = await tx`insert into users(email, phone, password_hash) values (${d.email}, ${d.phone}, ${hash}) returning id`
    await tx`insert into profiles(user_id, full_name) values (${u.id}, ${d.name})`
    await tx`insert into user_roles values (${u.id}, 'client')`
    await mergeGuestCart(tx, u.id)
    await startSession(tx, u.id)
  })
  if (res) return { error: res, values: { name: d.name, phone: String(f.get('phone')), email: d.email ?? '' } }
  redirect(safeNext(f.get('suite')))
}
export async function login(_: State, f: FormData): Promise<State> {
  const id = String(f.get('id') ?? '').trim().toLowerCase(), pw = String(f.get('password') ?? '')
  const values = { id }
  if (!id || !pw) return { error: 'Indiquez votre identifiant et votre mot de passe.', values }
  const blocked = { error: 'Trop de tentatives. Réessayez dans 15 minutes.', values }
  if (!(await allow(`login-ip:${await clientIp()}`, 30, 900))) return blocked
  const phone = phoneCI(id)
  const [u] = await system((tx) => tx`select id, password_hash, status from users where ${phone ? tx`phone = ${phone}` : tx`email = ${id}`}`)
  // Une seule limite par compte, quelle que soit l'écriture du numéro ou l'usage de l'email
  const quota = `login:${sha(u?.id ?? phone ?? id)}`
  if (!(await allow(quota, 8, 900))) return blocked
  if (!(await checkPassword(pw, u?.password_hash)) || u.status !== 'active') return { error: 'Identifiant ou mot de passe incorrect.', values }
  const home = await system(async (tx) => {
    await tx`delete from rate_limits where key = ${quota}`
    await mergeGuestCart(tx, u.id)
    await startSession(tx, u.id)
    const [r] = await tx`select exists (select 1 from user_roles ur join roles r on r.key = ur.role where ur.user_id = ${u.id} and cardinality(r.permissions) > 0) as staff,
      exists (select 1 from partner_members pm join partners p on p.id = pm.partner_id and not p.is_house where user_id = ${u.id}) as partner, exists (select 1 from delivery_agents where user_id = ${u.id} and is_active) as agent`
    return r.staff ? '/admin' : r.agent ? '/livreur' : r.partner ? '/partenaire' : '/compte'
  })
  redirect(safeNext(f.get('suite'), home))
}
export async function logout() { await endSession(); redirect('/') }
export async function resetPassword(_: State, f: FormData): Promise<State> {
  const p = password.safeParse(f.get('password'))
  if (!p.success) return { error: p.error.issues[0].message }
  if (!(await allow(`reset:${await clientIp()}`, 10, 3600))) return { error: 'Trop de tentatives.' }
  const hash = await hashPassword(p.data)
  const ok = await system(async (tx) => {
    const [r] = await tx`update password_resets set used_at = now() where token_hash = ${sha(String(f.get('token')))} and used_at is null and expires_at > now() returning user_id`
    if (!r) return false
    await tx`update users set password_hash = ${hash} where id = ${r.user_id}`
    await tx`delete from sessions where user_id = ${r.user_id}`
    await tx`delete from rate_limits where key = ${`login:${sha(r.user_id)}`}` // les essais ratés ne bloquent plus
    await audit(tx, r.user_id, 'mot_de_passe.reinitialise', 'users', r.user_id)
    return true
  })
  if (!ok) return { error: 'Ce lien a expiré ou a déjà servi. Demandez-en un nouveau au service client.' }
  redirect('/connexion?reinitialise=1')
}
export async function updateProfile(_: State, f: FormData): Promise<State> {
  const u = await requireUser()
  const p = signupSchema.pick({ name: true, phone: true, email: true }).safeParse(text(f))
  if (!p.success) return invalid(p.error, f)
  return system(async (tx) => {
    const [dup] = await tx`select 1 from users where id <> ${u.id} and (phone = ${p.data.phone} or (${p.data.email}::citext is not null and email = ${p.data.email}))`
    if (dup) return { error: 'Ce téléphone ou cet email est déjà utilisé.' }
    await tx`update users set phone = ${p.data.phone}, email = ${p.data.email} where id = ${u.id}`
    await tx`update profiles set full_name = ${p.data.name}, updated_at = now() where user_id = ${u.id}`
    return { ok: 'Profil enregistré.' }
  })
}
export async function changePassword(_: State, f: FormData): Promise<State> {
  const u = await requireUser()
  const p = password.safeParse(f.get('password'))
  if (!p.success) return { error: p.error.issues[0].message }
  if (!(await allow(`pw:${u.id}`, 5, 900))) return { error: 'Trop de tentatives. Réessayez dans 15 minutes.' }
  const [row] = await system((tx) => tx`select password_hash from users where id = ${u.id}`)
  if (!(await checkPassword(String(f.get('current') ?? ''), row.password_hash))) return { error: 'Mot de passe actuel incorrect.' }
  const hash = await hashPassword(p.data)
  await system(async (tx) => {
    await tx`update users set password_hash = ${hash} where id = ${u.id}`
    await tx`delete from sessions where user_id = ${u.id}`
    await startSession(tx, u.id)
    await audit(tx, u.id, 'mot_de_passe.change', 'users', u.id)
  })
  return { ok: 'Mot de passe modifié. Vos autres appareils sont déconnectés.' }
}
export async function deleteAccount(_: State, f: FormData): Promise<State> {
  const u = await requireUser()
  if (!(await allow(`del:${u.id}`, 5, 900))) return { error: 'Trop de tentatives.' }
  const [row] = await system((tx) => tx`select password_hash, exists (select 1 from orders where user_id = ${u.id} and status not in ('delivered','cancelled')) as busy from users where id = ${u.id}`)
  if (!(await checkPassword(String(f.get('current') ?? ''), row.password_hash))) return { error: 'Mot de passe incorrect.' }
  if (row.busy) return { error: 'Une commande est en cours. Vous pourrez supprimer votre compte une fois qu’elle sera terminée.' }
  if (u.permissions.length || u.partnerId || u.agentId) return { error: 'Ce compte est professionnel : contactez l’administration pour le fermer.' }
  await system(async (tx) => {
    // Les commandes sont conservées pour la comptabilité, sans donnée identifiante
    await tx`update orders set address = case when address is null then null else jsonb_build_object('city', address->'city', 'commune', address->'commune') end, note = null where user_id = ${u.id}`
    for (const t of ['addresses', 'favorites', 'notifications', 'carts', 'sessions', 'user_roles', 'reviews'] as const) await tx`delete from ${tx(t)} where user_id = ${u.id}`
    await tx`update profiles set full_name = 'Compte supprimé', city_id = null where user_id = ${u.id}`
    await tx`update users set email = null, phone = null, password_hash = '', status = 'deleted' where id = ${u.id}`
    await audit(tx, null, 'compte.supprime', 'users', u.id)
  })
  ;(await cookies()).delete('mh_session')
  redirect('/')
}

// Adresses, favoris, avis, notifications ----------------------------------
export async function saveAddress(_: State, f: FormData): Promise<State & { id?: string }> {
  const u = await requireUser()
  const p = addressSchema.safeParse(text(f))
  if (!p.success) return invalid(p.error, f)!
  const id = z.uuid().safeParse(f.get('id')).data
  return forUser(u.id, async (tx) => {
    if (p.data.commune_id && !(await tx`select 1 from communes where id = ${p.data.commune_id} and city_id = ${p.data.city_id}`).length) return { error: 'Cette commune n’appartient pas à la ville choisie.' }
    const [n] = await tx`select count(*)::int as n from addresses where user_id = ${u.id}`
    if (!id && n.n >= 15) return { error: 'Vous avez atteint 15 adresses. Supprimez-en une.' }
    const def = f.get('is_default') === 'on' || (!id && n.n === 0)
    if (def) await tx`update addresses set is_default = false where user_id = ${u.id}`
    const [a] = id
      ? await tx`update addresses set ${tx(p.data)} ${def ? tx`, is_default = true` : tx``} where id = ${id} and user_id = ${u.id} returning id`
      : await tx`insert into addresses ${tx({ ...p.data, user_id: u.id, is_default: def })} returning id`
    return a ? { ok: 'Adresse enregistrée.', id: a.id } : { error: 'Adresse introuvable.' }
  })
}
export async function deleteAddress(id: string) {
  const u = await requireUser()
  if (z.uuid().safeParse(id).success) await forUser(u.id, (tx) => tx`delete from addresses where id = ${id} and user_id = ${u.id}`)
}
export async function toggleFavorite(kind: 'product' | 'meal' | 'restaurant', id: string): Promise<{ login?: true; on?: boolean }> {
  const u = await getUser()
  if (!u) return { login: true }
  if (!z.uuid().safeParse(id).success || !['product', 'meal', 'restaurant'].includes(kind)) return {}
  return forUser(u.id, async (tx) => {
    const col = tx(`${kind}_id`)
    const gone = await tx`delete from favorites where user_id = ${u.id} and ${col} = ${id} returning id`
    if (gone.length) return { on: false }
    await tx`insert into favorites(user_id, ${col}) values (${u.id}, ${id}) on conflict do nothing`
    return { on: true }
  })
}
export async function readNotifications() {
  const u = await requireUser()
  await forUser(u.id, (tx) => tx`update notifications set read_at = now() where user_id = ${u.id} and read_at is null`)
}
export async function sendReview(_: State, f: FormData): Promise<State> {
  const u = await requireUser()
  const p = z.object({ item: z.uuid(), rating: z.coerce.number('Choisissez une note.').int().min(1, 'Choisissez une note.').max(5), body: z.string().trim().max(1000).optional() }).safeParse(text(f))
  if (!p.success) return { error: p.error.issues[0].message }
  const n = await system((tx) => tx`insert into reviews(user_id, order_id, order_item_id, product_id, meal_id, restaurant_id, rating, body)
    select ${u.id}, o.id, i.id, i.product_id, i.meal_id, (select restaurant_id from meals where id = i.meal_id), ${p.data.rating}, ${p.data.body || null}
    from order_items i join orders o on o.id = i.order_id where i.id = ${p.data.item} and o.user_id = ${u.id} and o.status = 'delivered' on conflict do nothing returning id`)
  return n.length ? { ok: 'Merci. Votre avis sera publié après relecture.' } : { error: 'Cet avis ne peut pas être enregistré.' }
}

// Commande ----------------------------------------------------------------
export async function checkout(input: unknown) {
  const u = await requireUser('/commander')
  if (!(await allow(`order:${u.id}`, 20, 3600))) return { error: 'Trop de tentatives. Réessayez dans une heure.' }
  return placeOrder(u.id, input)
}
export async function payAgain(checkoutId: string, method: Method) {
  const u = await requireUser(`/commande/${checkoutId}`)
  if (!z.uuid().safeParse(checkoutId).success || !['wave', 'orange_money', 'mtn_money', 'moov_money'].includes(method)) return { error: 'Demande invalide.' }
  if (!(await allow(`pay:${u.id}`, 20, 3600))) return { error: 'Trop de tentatives. Réessayez dans une heure.' }
  return openPayment(checkoutId, u.id, method)
}
export async function cancelOrder(orderId: string) {
  const u = await requireUser()
  if (!z.uuid().safeParse(orderId).success) return { error: 'Commande introuvable.' }
  const [o] = await forUser(u.id, (tx) => tx`select 1 from orders where id = ${orderId} and user_id = ${u.id}`)
  if (!o) return { error: 'Commande introuvable.' }
  return moveOrder(orderId, 'cancelled', u.id, 'Annulée par le client', { only: ['pending', 'paid'], otherwise: 'Cette commande ne peut plus être annulée ici : contactez le service client.' })
}
export async function quoteFor(addressId: string | null): Promise<Cart> {
  const u = await requireUser('/commander')
  return system(async (tx) => {
    const [a] = addressId && z.uuid().safeParse(addressId).success ? await tx`select city_id, commune_id from addresses where id = ${addressId} and user_id = ${u.id}` : []
    return readCart(tx, await cartId(tx, u.id, false), a ? { cityId: a.city_id, communeId: a.commune_id } : null)
  })
}
/** Bac à sable uniquement : émet le webhook signé que le prestataire enverrait en production. */
export async function simulatePayment(reference: string, outcome: 'succeeded' | 'failed') {
  const u = await requireUser()
  if (!providers.sandbox.configured() || !['succeeded', 'failed'].includes(outcome)) return { error: 'Bac à sable désactivé.' }
  const [p] = await forUser(u.id, (tx) => tx`select reference, amount, '/commande/' || checkout_id as back from payments where reference = ${String(reference)} and provider = 'sandbox' and user_id = ${u.id}
    union all select reference, amount, '/partenaire/abonnement' from subscriptions where reference = ${String(reference)} and provider = 'sandbox' and user_id = ${u.id}`)
  if (!p) return { error: 'Paiement introuvable.' }
  const e = sandboxEvent({ reference: p.reference, amount: p.amount }, outcome)
  const res = await webhook(new Request('http://interne/api/paiements/sandbox', { method: 'POST', ...e }), { params: Promise.resolve({ provider: 'sandbox' }) })
  if (!res.ok) return { error: 'Le webhook de test a échoué.' }
  redirect(`${p.back}${outcome === 'failed' ? '?paiement=echec' : ''}`)
}
