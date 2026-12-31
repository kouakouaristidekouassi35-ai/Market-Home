import type { Metadata } from 'next'
import Image from 'next/image'
import { Photo } from '@/components/ui/photo'
import { sql } from '@/lib/db'
export const metadata: Metadata = { title: 'Crédits photos', description: 'Auteurs et licences des photographies utilisées sur Market Home.' }
const ACCUEIL = [
  ['marche', 'Vendeuse sur un marché', 'Chukwuka Prosper', '40045541'], ['market', 'Sac de légumes frais', 'Sarah Chai', '7262872'],
  ['food', 'Riz et poulet grillé', 'Mohammad Fahim', '40262791'], ['service', 'Homme à son bureau', 'RDNE Stock project', '10376017'],
]
export default async function Page() {
  const list = await sql`select id, alt, credit, license, source_url from media where credit is not null and not is_private order by alt`
  return (
    <div className="page pt-28 sm:pt-36"><h1 className="text-[clamp(2rem,5.5vw,3.6rem)] text-vert">Crédits photos</h1>
      <p className="mt-3 max-w-xl text-gris">Merci aux photographes qui partagent leur travail. Les images ont été recadrées, optimisées et parfois détourées.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ACCUEIL.map(([f, alt, auteur, id]) => <li key={id} className="surface flex gap-4 p-3"><Image src={`/accueil/${f}.webp`} alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-xl object-cover" /><span className="min-w-0 text-sm"><b className="block">{alt}</b>{auteur}<br /><a className="underline underline-offset-4" href={`https://www.pexels.com/photo/${id}/`} rel="noreferrer" target="_blank">Licence Pexels</a></span></li>)}</ul>
      {list.length ? <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((m) => <li key={m.id} className="surface flex gap-4 p-3"><span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl"><Photo id={m.id} alt="" sizes="80px" /></span><span className="min-w-0 text-sm"><b className="block">{m.alt}</b>{m.credit}<br /><a className="underline underline-offset-4" href={/^https:\/\//.test(m.source_url) ? m.source_url : undefined} rel="noreferrer" target="_blank">{m.license}</a></span></li>)}</ul>
        : null}</div>
  )
}
