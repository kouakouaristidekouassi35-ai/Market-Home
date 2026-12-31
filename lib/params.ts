import type { Filters } from './catalog'
export type SP = Promise<Record<string, string | string[] | undefined>>
export async function readFilters(sp: SP): Promise<Filters & { ouvert?: boolean; page: number }> {
  const p = await sp
  const s = (k: string) => (typeof p[k] === 'string' ? (p[k] as string).slice(0, 80) : undefined)
  const n = (k: string) => { const v = parseInt(s(k) ?? '', 10); return v > 0 && v < 1e8 ? v : undefined }
  return { q: s('q'), cat: s('cat'), min: n('min'), max: n('max'), promo: !!s('promo'), local: !!s('local'), stock: !!s('stock'), ouvert: !!s('ouvert'), tri: s('tri'), page: Math.min(n('page') ?? 1, 500) }
}
