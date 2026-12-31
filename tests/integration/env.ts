import { vi } from 'vitest'
import { TEST_ENV } from '../db.ts'
Object.assign(process.env, TEST_ENV)
/** Navigateur simulé : un bocal à cookies par personne. */
export type Jar = Map<string, string>
const g = globalThis as unknown as { __jar: Jar; __ip: number }
g.__jar = new Map(); g.__ip = 1
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (k: string) => (g.__jar.has(k) ? { name: k, value: g.__jar.get(k)! } : undefined), set: (k: string, v: string) => void g.__jar.set(k, v), delete: (k: string) => void g.__jar.delete(k) }),
  headers: async () => new Headers({ 'x-real-ip': `10.0.0.${g.__ip}`, 'user-agent': 'test' }),
}))
class Redirect extends Error { constructor(public url: string) { super(`redirect:${url}`) } }
vi.mock('next/navigation', () => ({ redirect: (u: string) => { throw new Redirect(u) }, notFound: () => { throw new Error('404') } }))
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }))
