import { PartnerStatus } from '@/components/pro/controls'
import { ResourceEdit } from '@/components/pro/resource'
import { requireStaff } from '@/lib/auth'
import { staff } from '@/lib/db'
import { date } from '@/lib/format'

export default async function Page({ params, searchParams }: { params: Promise<{ resource: string; id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { resource, id: raw } = await params, id = decodeURIComponent(raw)
  return <ResourceEdit space="admin" name={resource} id={id} created={!!(await searchParams).cree} extra={resource === 'partenaires' && /^[0-9a-f-]{36}$/.test(id) ? <Dossier id={id} /> : null} />
}
async function Dossier({ id }: { id: string }) {
  const u = await requireStaff('partners')
  const [p, docs, members] = await staff(u.id, async (tx) => [(await tx`select * from partners where id = ${id}`)[0], await tx`select * from partner_documents where partner_id = ${id} order by created_at`, await tx`select u.id, pr.full_name, u.phone, u.email from partner_members m join users u on u.id = m.user_id join profiles pr on pr.user_id = u.id where m.partner_id = ${id}`] as const)
  if (!p || p.is_house) return null
  return (
    <section className="surface mb-6 p-5 sm:p-7"><h2 className="mb-1 text-xl text-vert">Dossier : {{ pending: 'à valider', approved: 'validé', rejected: 'refusé', suspended: 'suspendu' }[p.status as string]}</h2><p className="mb-4 text-sm text-gris">Candidature du {date(p.created_at)}{p.status_note && `. Motif : ${p.status_note}`}</p>
      <ul className="mb-4 space-y-1">{members.map((m) => <li key={m.id}><b>{m.full_name}</b>, {m.phone}{m.email && `, ${m.email}`}</li>)}</ul>
      <h3 className="mb-1 font-texte text-base font-bold tracking-normal">Justificatifs</h3>{docs.length ? <ul className="mb-5">{docs.map((d) => <li key={d.id}><a className="inline-flex min-h-10 items-center underline underline-offset-4" href={`/media/${d.media_id}`} target="_blank">{d.label}</a></li>)}</ul> : <p className="mb-5 text-gris">Aucun document transmis.</p>}<PartnerStatus id={id} status={p.status} /></section>
  )
}
