import { saveAddress } from '@/app/actions'
import { AddressFields, Form, type Address } from '@/components/form'
import { RemoveAddress } from '@/components/order-actions'
import { requireUser } from '@/lib/auth'
import { getCities, getPlace } from '@/lib/catalog'
import { forUser } from '@/lib/db'
export default async function Page() {
  const u = await requireUser()
  const [rows, cities, place] = await Promise.all([forUser(u.id, (tx) => tx`select a.*, c.name as city, co.name as commune from addresses a join cities c on c.id = a.city_id left join communes co on co.id = a.commune_id where a.user_id = ${u.id} order by is_default desc, created_at desc`), getCities(), getPlace()])
  const list = [...rows] as unknown as Address[], me = { name: u.name, phone: u.phone, cityId: place?.city.id, communeId: place?.commune?.id }
  const def = (on?: boolean) => <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="is_default" defaultChecked={on} className="h-5 w-5 accent-vert" />Adresse par défaut</label>
  return (
    <><h1 className="mb-5 text-3xl text-vert">Mes adresses</h1>
      <ul className="mb-6 grid gap-3">{list.map((a) => <li key={a.id} className="surface p-5"><p><b>{a.label}</b>{a.is_default && <span className="etiquette ml-2 bg-vert/10 text-vert">Par défaut</span>}</p><p>{a.full_name}, <span className="prix font-normal">{a.phone}</span></p><p className="text-gris">{[a.street, a.district, a.commune, a.city].filter(Boolean).join(', ')}{a.landmark && `. ${a.landmark}`}</p>
        <details className="mt-3"><summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Modifier</summary><div className="pt-4"><Form action={saveAddress} submit="Enregistrer"><AddressFields cities={cities} a={a} me={me} />{def(a.is_default)}</Form><div className="mt-3"><RemoveAddress id={a.id} /></div></div></details></li>)}</ul>
      <details className="surface p-5 sm:p-7" open={!list.length}><summary className="min-h-8 font-titre text-xl font-extrabold text-vert">Ajouter une adresse</summary><div className="pt-5"><Form key={list.length} action={saveAddress} submit="Ajouter"><AddressFields cities={cities} me={me} />{def()}</Form></div></details></>
  )
}
