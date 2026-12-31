import Link from 'next/link'
import { Vide } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { METHODS, PAY_STATUS, date, fcfa, type Method } from '@/lib/format'
export default async function Page() {
  const u = await requireUser()
  const list = await forUser(u.id, (tx) => tx`select * from payments where user_id = ${u.id} order by created_at desc limit 200`)
  return <><h1 className="mb-5 text-3xl text-vert">Mes paiements</h1>{list.length ? <ul className="surface divide-y divide-sable px-5">{list.map((p) => <li key={p.id}><Link href={`/commande/${p.checkout_id}`} className="flex flex-wrap items-center justify-between gap-2 py-4"><span><b>{METHODS[p.method as Method]}</b>{p.is_sandbox && <span className="etiquette ml-2 bg-orange/30">Test</span>}<span className="prix block text-sm font-normal text-gris">{p.reference}</span><span className="text-sm text-gris">{date(p.created_at)}</span></span><span className="text-right"><span className="prix block">{fcfa(p.amount)}</span><span className="text-sm">{PAY_STATUS[p.status]}</span></span></Link></li>)}</ul> : <Vide titre="Aucun paiement" />}</>
}
