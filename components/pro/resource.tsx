import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Plus } from 'lucide-react'
import { saveResource } from '@/app/pro-actions'
import { date, fcfa } from '@/lib/format'
import { actor, fieldsFor, getRow, listRows, refOptions, type Actor, type Space } from '@/lib/manage'
import { getResource, type Col, type Resource } from '@/lib/resources'
import type { Tx } from '@/lib/db'
import { Form } from '../form'
import { Photo } from '../ui/photo'
import { Remove } from './controls'
import { FieldInput } from './field'
import { H1, Pager, Search, Table } from './frame'

function Cell({ c, v }: { c: Col; v: unknown }) {
  if (c.kind === 'image') return <span className="relative block h-12 w-12 overflow-hidden rounded-lg"><Photo id={v as string | null} alt="" sizes="48px" /></span>
  if (c.kind === 'bool') return <span className={`etiquette ${v ? 'bg-vert text-creme' : 'bg-sable/70'}`}>{v ? 'Oui' : 'Non'}</span>
  if (v == null || v === '') return <span className="text-gris">–</span>
  if (c.kind === 'money') return <span className="prix">{fcfa(v as number)}</span>
  if (c.kind === 'date') return <>{date(v as Date)}</>
  return <span className={c.kind === 'number' ? 'prix' : ''}>{String(v)}</span>
}
export async function ResourceList({ space, name, sp }: { space: Space; name: string; sp: Record<string, string | undefined> }) {
  const r = getResource(name), a = r && !r.parent && (await actor(space, r))
  if (!r || !a) notFound()
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1), base = `/${space}/gerer/${r.key}`
  const { rows, total, pages } = await a.run((tx) => listRows(tx, r, a, { q: sp.q, page, filters: Object.fromEntries((r.filters ?? []).flatMap((f) => (sp[f.name] ? [[f.name, sp[f.name]!]] : []))) }))
  const cols = r.cols.map((c, i) => ({ ...c, i })).filter((c) => !(a.partnerId && c.label === 'Vendeur'))
  return (
    <>
      <H1 action={r.create && r.partner !== 'self' || (r.create && space === 'admin') ? <Link href={`${base}/nouveau`} className="btn btn-orange"><Plus size={18} />Ajouter</Link> : null}>{r.label}</H1>
      {r.intro && <p className="mb-5 max-w-2xl text-gris">{r.intro}</p>}
      {(r.search || r.filters) && <Search q={sp.q}>{r.filters?.map((f) => <select key={f.name} name={f.name} defaultValue={sp[f.name] ?? ''} aria-label={f.label} className="champ !w-auto"><option value="">{f.label} : tous</option>{f.options!.map(([v, l]) => <option key={v} value={v}>{f.label} : {l.toLowerCase()}</option>)}</select>)}</Search>}
      <p className="mb-2 text-sm text-gris">{total} au total</p>
      <Table head={[...cols.map((c) => c.label), '']} empty={!rows.length}>{rows.map((x) => <tr key={x._id as string}>{cols.map((c) => <td key={c.i}><Cell c={c} v={x[`c${c.i}`]} /></td>)}<td className="text-right"><Link className="font-semibold underline underline-offset-4" href={`${base}/${encodeURIComponent(x._id as string)}`}>Modifier</Link></td></tr>)}</Table>
      <Pager page={page} pages={pages} params={{ q: sp.q, ...Object.fromEntries((r.filters ?? []).map((f) => [f.name, sp[f.name]])) }} />
    </>
  )
}
async function Inputs({ tx, r, a, row }: { tx: Tx; r: Resource; a: Actor; row?: Record<string, unknown> }) {
  const fields = fieldsFor(r, a)
  const opts = await Promise.all(fields.map((f) => (f.type === 'ref' ? refOptions(tx, f, a) : [])))
  return <>{fields.map((f, i) => { const v = row ? row[f.name] : undefined; return <FieldInput key={f.name} f={{ ...f, ref: undefined, virtual: undefined }} value={v == null ? null : v instanceof Date ? v.toISOString() : typeof v === 'boolean' ? v : String(v)} fresh={!row} options={opts[i]} /> })}</>
}
async function Child({ tx, space, r, a, parent, depth = 0 }: { tx: Tx; space: Space; r: Resource; a: Actor; parent: string; depth?: number }) {
  const { rows } = await listRows(tx, r, a, { parent })
  const full = await Promise.all(rows.map((x) => getRow(tx, r, a, x._id as string)))
  const bodies = []
  for (const [i, x] of rows.entries()) {
    const kids = []
    for (const c of r.children ?? []) kids.push(<div key={c}>{await Child({ tx, space, r: getResource(c)!, a, parent: x._id as string, depth: depth + 1 })}</div>)
    bodies.push(
      <details key={x._id as string} className="group border-t border-sable/70"><summary className="flex min-h-14 flex-wrap items-center gap-x-5 gap-y-1 py-2">{r.cols.map((c, n) => <span key={n} className="text-[0.95rem]">{c.kind !== 'image' && n > 0 && <span className="mr-1.5 text-sm text-gris">{c.label}</span>}<Cell c={c} v={x[`c${n}`]} /></span>)}<span className="ml-auto text-sm font-semibold underline underline-offset-4">Modifier</span></summary>
        <div className="pb-6 pt-2"><Form action={saveResource.bind(null, space, r.key, x._id as string, parent)} submit="Enregistrer" tone="btn-petit">{await Inputs({ tx, r, a, row: full[i] })}</Form>{r.remove && <div className="mt-3"><Remove space={space} resource={r.key} id={x._id as string} /></div>}{kids}</div></details>)
  }
  return (
    <section className={depth ? 'mt-6 rounded-2xl bg-creme/60 p-4' : 'surface mt-6 p-5 sm:p-7'}><h2 className="mb-3 text-xl text-vert">{r.label}</h2>{bodies}{!rows.length && <p className="pb-3 text-gris">Aucun élément pour l’instant.</p>}
      {r.create && <details className="border-t border-sable/70 pt-1" open={!rows.length && !depth}><summary className="inline-flex min-h-12 items-center gap-2 font-semibold text-vert"><Plus size={17} />Ajouter : {r.one}</summary><div className="pt-3"><Form key={rows.length} action={saveResource.bind(null, space, r.key, null, parent)} submit="Ajouter" tone="btn-petit">{await Inputs({ tx, r, a })}</Form></div></details>}</section>
  )
}
export async function ResourceEdit({ space, name, id, created, extra }: { space: Space; name: string; id: string; created?: boolean; extra?: React.ReactNode }) {
  const r = getResource(name), a = r && !r.parent && (await actor(space, r))
  if (!r || !a) notFound()
  const fresh = id === 'nouveau'
  if (fresh && (!r.create || (a.partnerId && r.partner === 'self'))) notFound()
  const out = await a.run(async (tx) => {
    const row = fresh ? undefined : await getRow(tx, r, a, id)
    if (!fresh && !row) return null
    const kids = []
    if (!fresh) for (const c of r.children ?? []) kids.push(<div key={c}>{await Child({ tx, space, r: getResource(c)!, a, parent: id })}</div>)
    return { title: row ? String(row.name ?? row.title ?? row.label ?? r.one) : `Ajouter : ${r.one}`, inputs: await Inputs({ tx, r, a, row }), kids }
  })
  if (!out) notFound()
  const back = `/${space}/gerer/${r.key}`
  return (
    <>
      {!(a.partnerId && r.partner === 'self') && <Link href={back} className="mb-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{r.label}</Link>}<H1>{out.title}</H1>
      {created && <p className="entrer mb-5 rounded-xl bg-vert/10 px-4 py-3 font-semibold text-vert">Enregistré.{r.children ? ' Complétez les sections ci-dessous.' : ''}</p>}
      {fresh && r.intro && <p className="mb-5 text-gris">{r.intro}</p>}
      {extra}
      <section className="surface p-5 sm:p-7"><Form action={saveResource.bind(null, space, r.key, fresh ? null : id, null)} submit="Enregistrer">{out.inputs}</Form></section>
      {out.kids}
      {!fresh && r.remove && <div className="mt-8"><Remove space={space} resource={r.key} id={id} back={back} /></div>}
    </>
  )
}
