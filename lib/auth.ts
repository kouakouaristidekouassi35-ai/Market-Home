import 'server-only'
import { cache } from 'react'
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { system, type Tx } from './db'

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, l: number, o: object) => Promise<Buffer>
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
export const token = () => randomBytes(32).toString('base64url')

export async function hashPassword(pw: string) {
  const salt = randomBytes(16)
  return `scrypt$${salt.toString('base64')}$${(await scrypt(pw.normalize(), salt, 64, COST)).toString('base64')}`
}
const DUMMY = `scrypt$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(64).toString('base64')}`
export async function checkPassword(pw: string, stored?: string) {
  // Compte inconnu : on calcule quand même, pour ne pas révéler son absence par le temps de réponse
  const [, s, h] = (stored ?? DUMMY).split('$')
  const ok = timingSafeEqual(await scrypt(pw.normalize(), Buffer.from(s, 'base64'), 64, COST), Buffer.from(h, 'base64'))
  return ok && !!stored
}

/** Limitation de tentatives partagée entre instances. Renvoie false si le quota est dépassé. */
export async function allow(key: string, max: number, seconds: number) {
  return system(async (tx) => {
    const [r] = await tx`insert into rate_limits(key, hits, window_ends) values (${key}, 1, now() + ${seconds} * interval '1 second')
      on conflict (key) do update set
        hits = case when rate_limits.window_ends < now() then 1 else rate_limits.hits + 1 end,
        window_ends = case when rate_limits.window_ends < now() then excluded.window_ends else rate_limits.window_ends end
      returning hits`
    return r.hits <= max
  })
}
export const clientIp = async () => {
  const h = await headers()
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'
}

export type User = {
  id: string; name: string; email: string | null; phone: string | null; cityId: number | null
  roles: string[]; permissions: string[]; partnerId: string | null; agentId: string | null
}
const COOKIE = 'mh_session'
export const cookieOpts = { httpOnly: true, sameSite: 'lax' as const, path: '/', secure: (process.env.SITE_URL ?? '').startsWith('https') }

export async function startSession(tx: Tx, userId: string) {
  const t = token()
  const ua = (await headers()).get('user-agent')?.slice(0, 200) ?? null
  await tx`delete from sessions where user_id = ${userId} and expires_at < now()`
  await tx`insert into sessions(token_hash, user_id, user_agent, expires_at) values (${sha(t)}, ${userId}, ${ua}, now() + interval '30 days')`
  await tx`update users set last_login_at = now() where id = ${userId}`
  ;(await cookies()).set(COOKIE, t, { ...cookieOpts, maxAge: 30 * 86400 })
}
export async function endSession() {
  const c = await cookies()
  const t = c.get(COOKIE)?.value
  if (t) await system((tx) => tx`delete from sessions where token_hash = ${sha(t)}`)
  c.delete(COOKIE)
}

export const getUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value
  if (!t) return null
  return system(async (tx) => {
    const [u] = await tx`
      select u.id, p.full_name as name, u.email, u.phone, p.city_id as "cityId",
        coalesce((select array_agg(role) from user_roles where user_id = u.id), '{}') as roles,
        coalesce((select array_agg(distinct x) from user_roles ur join roles r on r.key = ur.role, unnest(r.permissions) x where ur.user_id = u.id), '{}') as permissions,
        (select partner_id from partner_members where user_id = u.id limit 1) as "partnerId",
        (select id from delivery_agents where user_id = u.id and is_active) as "agentId"
      from sessions s join users u on u.id = s.user_id and u.status = 'active' join profiles p on p.user_id = u.id
      where s.token_hash = ${sha(t)} and s.expires_at > now()`
    return (u as User) ?? null
  })
})
export async function requireUser(next = '/compte') {
  return (await getUser()) ?? redirect(`/connexion?suite=${encodeURIComponent(next)}`)
}
export const can = (u: User | null, perm: string) => !!u && (u.permissions.includes('*') || u.permissions.includes(perm))
export async function requireStaff(perm?: string) {
  const u = await requireUser('/admin')
  if (!u.permissions.length || (perm && !can(u, perm))) redirect(u.permissions.length ? '/admin' : '/compte')
  return u
}
export async function requirePartner() {
  const u = await requireUser('/partenaire')
  return u.partnerId ? { ...u, partnerId: u.partnerId } : redirect('/devenir-partenaire')
}
export async function requireAgent() {
  const u = await requireUser('/livreur')
  return u.agentId ? { ...u, agentId: u.agentId } : redirect('/compte')
}
export function safeNext(v: unknown, fallback = '/compte') {
  return typeof v === 'string' && /^\/(?![/\\])/.test(v) ? v : fallback
}
