import Link from 'next/link'
import { Vide } from '@/components/ui/bits'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { REQUEST_STATUS, date, fcfa } from '@/lib/format'

type Row = { id: string; number: string; service_name: string | null; message: string; status: keyof typeof REQUEST_STATUS; quote_amount: number | null; reply: string | null; created_at: Date }
export default async function Page() {
  const u = await requireUser('/compte/demandes')
  const list = (await forUser(u.id, (tx) => tx`select * from v_my_requests order by created_at desc limit 100`)) as unknown as Row[]
  return (
    <><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl text-vert">Mes devis</h1><Link href="/services/devis" className="btn btn-petit">Nouvelle demande</Link></div>
      {list.length ? <ul className="space-y-4">{list.map((r) => <li key={r.id} className="surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl text-vert">{r.service_name ?? 'Projet libre'}</h2><span className="etiquette bg-menthe text-vert">{REQUEST_STATUS[r.status]}</span></div>
        <p className="text-sm text-gris">Demande n° {r.number}, {date(r.created_at)}</p><p className="mt-3 whitespace-pre-line">{r.message}</p>
        {(r.reply || r.quote_amount) && <div className="mt-4 rounded-2xl bg-creme p-4"><b>Réponse de l’équipe</b>{r.quote_amount && <p className="prix mt-1 text-2xl text-vert">{fcfa(r.quote_amount)}</p>}{r.reply && <p className="mt-1 whitespace-pre-line">{r.reply}</p>}</div>}
      </li>)}</ul> : <Vide titre="Aucune demande" action={<Link href="/services" className="btn">Découvrir Service</Link>}>Vos demandes de devis et leurs réponses s’affichent ici.</Vide>}</>
  )
}
