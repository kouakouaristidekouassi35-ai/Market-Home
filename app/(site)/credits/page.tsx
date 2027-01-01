import type { Metadata } from 'next'
import Image from 'next/image'
import { Photo } from '@/components/ui/photo'
import { sql } from '@/lib/db'
export const metadata: Metadata = { title: 'Crédits photos', description: 'Auteurs et licences des photographies utilisées sur Market Home.' }
const ACCUEIL = [
  ['photos/market', 'Vendeuse au marché', '40045562'],
  ['photos/food', 'Grillades au marché', '15826461'],
  ['photos/service', 'Entrepreneure et son ordinateur', '5999848'],
  ['photos/v-service', 'Entrepreneur à son bureau', '5792871'],
  ['photos/etal', 'Jeune femme à son étal', '33490137'],
  ['photos/vendeuse', 'Vendeuse de fruits', '40045541'],
  ['photos/grill', 'Grilleurs de nuit', '3561181'],
  ['photos/braises', 'Poulet et plantain grillés', '40376129'],
  ['photos/s-recherche', 'Homme et son ordinateur', '5647201'],
  ['photos/designer', 'Homme à son bureau', '10376017'],
  ['photos/sac', 'Sac de légumes frais', '7262872'],
  ['photos/s-boutique', 'Préparation de commandes', '7857553'],
  ['photos/s-mobile', 'Commerçante et son téléphone', '7289734'],
  ['photos/s-identite', 'Planche graphique', '7598073'],
  ['photos/s-visuels', 'Nuancier de couleurs', '37663439'],
  ['photos/s-video', 'Vidéaste', '40680178'],
  ['photos/s-social', 'Réseaux sur mobile', '5081930'],
  ['fetes/feux', 'Feux d’artifice', '5267480'],
  ['fetes/feu', 'Feu d’artifice', '20093607'],
  ['fetes/guirlande', 'Rideau de lumières', '16228922'],
  ['fetes/etincelles', 'Gerbe d’étincelles', '9665342'],
  ['fetes/lanterne', 'Lanterne allumée', '2233416'],
  ['fetes/lanterne-nuit', 'Lanterne de nuit', '2233399'],
  ['fetes/lumieres', 'Guirlande de lampes', '754194'],
  ['fetes/rose', 'Rose rouge', '9951169'],
  ['fetes/tulipes', 'Tulipes', '326258'],
  ['fetes/gerbera', 'Gerbera orange', '18358648'],
  ['fetes/oeufs', 'Œufs peints', '998708'],
  ['fetes/craies', 'Craies de couleur', '226588'],
]
export default async function Page() {
  const list = await sql`select id, alt, credit, license, source_url from media where credit is not null and not is_private order by alt`
  return (
    <div className="page pt-28 sm:pt-36"><h1 className="text-[clamp(2rem,5.5vw,3.6rem)] text-vert">Crédits photos</h1>
      <p className="mt-3 max-w-xl text-gris">Merci aux photographes qui partagent leur travail. Les images ont été recadrées, optimisées et parfois détourées.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ACCUEIL.map(([f, alt, id]) => <li key={id} className="surface flex gap-4 p-3"><Image src={`/${f}.webp`} alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-xl bg-vert-nuit object-cover" /><span className="min-w-0 text-sm"><b className="block">{alt}</b>Photographe Pexels<br /><a className="underline underline-offset-4" href={`https://www.pexels.com/photo/${id}/`} rel="noreferrer" target="_blank">Licence Pexels</a></span></li>)}</ul>
      {list.length ? <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((m) => <li key={m.id} className="surface flex gap-4 p-3"><span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl"><Photo id={m.id} alt="" sizes="80px" /></span><span className="min-w-0 text-sm"><b className="block">{m.alt}</b>{m.credit}<br /><a className="underline underline-offset-4" href={/^https:\/\//.test(m.source_url) ? m.source_url : undefined} rel="noreferrer" target="_blank">{m.license}</a></span></li>)}</ul>
        : null}</div>
  )
}
