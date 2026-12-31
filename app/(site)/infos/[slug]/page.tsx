import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Prose } from '@/components/ui/prose'
import { sql } from '@/lib/db'
import { date } from '@/lib/format'

type P = { params: Promise<{ slug: string }> }
const get = async (p: P['params']) => (await sql`select * from contents where slug = ${(await p).slug}`)[0]
export async function generateMetadata({ params }: P): Promise<Metadata> { const c = await get(params); return c ? { title: c.title, description: c.description, alternates: { canonical: `/infos/${c.slug}` } } : {} }
export default async function Page({ params }: P) {
  const c = await get(params)
  if (!c) notFound()
  return <article className="mx-auto max-w-3xl px-5 pt-28 sm:pt-36"><h1 className="mb-3 text-[clamp(2rem,5.5vw,3.6rem)] text-vert">{c.title}</h1><p className="mb-10 text-sm text-gris">Mis à jour le {date(c.updated_at, { dateStyle: 'long' })}</p><Prose text={c.body} /></article>
}
