'use client'
import { useState } from 'react'
import { useFormState_ } from '../form'
import type { Field } from '@/lib/resources'
import { Photo } from '../ui/photo'

export function FieldInput({ f, value, fresh, options }: { f: Field; value: string | boolean | null; fresh: boolean; options: { value: string; label: string }[] }) {
  const s = useFormState_(), err = s?.fields?.[f.name], [preview, setPreview] = useState<string | null>(null)
  const init = s?.values?.[f.name] ?? (value ?? (fresh ? f.def : undefined))
  const v = f.type === 'datetime' ? (init === 'now' ? new Date().toISOString().slice(0, 16) : String(init ?? '').slice(0, 16)) : f.type === 'time' ? String(init ?? '').slice(0, 5) : String(init ?? '')
  const p = { name: f.name, id: undefined, required: f.required, 'aria-invalid': !!err, className: 'champ' }
  const label = <span className="mb-1.5 block font-semibold">{f.label}{!f.required && f.type !== 'bool' && <span className="text-sm font-normal text-gris"> facultatif</span>}</span>
  const help = (err || f.help) && <span className={`mt-1 block text-sm ${err ? 'font-semibold text-rouge' : 'text-gris'}`}>{err ?? f.help}</span>
  if (f.type === 'bool') return <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name={f.name} defaultChecked={s?.values ? s.values[f.name] === 'on' : value == null ? !!(fresh && f.def) : !!value} className="h-5 w-5 accent-vert" />{f.label}{help}</label>
  if (f.type === 'image') return (
    <div>{label}<div className="flex flex-wrap items-center gap-4">
      {(preview || value) && <span className="relative block h-28 w-28 overflow-hidden rounded-2xl bg-sable">{preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Aperçu" className="h-full w-full object-cover" /> : <Photo id={String(value)} alt="Image actuelle" sizes="112px" />}</span>}
      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" name={f.name} required={f.required && fresh} aria-label={f.label} onChange={(e) => { const x = e.target.files?.[0]; setPreview(x ? URL.createObjectURL(x) : null) }} className="max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-vert file:px-5 file:font-semibold file:text-creme" />
      {!!value && !f.required && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={`${f.name}__retirer`} className="h-5 w-5 accent-vert" />Retirer l’image</label>}</div>{help}</div>
  )
  const opts = f.type === 'select' ? f.options!.map(([a, b]) => ({ value: a, label: b })) : options
  return (
    <label className="block">{label}
      {f.type === 'textarea' ? <textarea {...p} rows={f.lines ?? 4} defaultValue={v} key={v} />
        : f.type === 'select' || f.type === 'ref' ? <select {...p} defaultValue={v} key={v}><option value="">{f.required ? 'Choisir' : 'Aucun'}</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          : <input {...p} key={v} defaultValue={v} type={f.type === 'number' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type === 'time' ? 'time' : 'text'} {...(f.type === 'number' ? { min: f.min, max: f.max, step: f.step ?? 1, inputMode: f.step?.match(/any|\./) ? 'decimal' as const : 'numeric' as const } : {})} />}
      {help}</label>
  )
}
