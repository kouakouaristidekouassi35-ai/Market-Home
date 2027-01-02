'use client'
import { useFormState_ } from './form'
export function SelectField({ name, label, options }: { name: string; label: string; options: [string, string][] }) {
  const s = useFormState_(), v = s?.values?.[name] ?? '', err = s?.fields?.[name]
  return <label className="block"><span className="mb-1.5 block font-semibold">{label}</span><select name={name} required className="champ" defaultValue={v} key={v} aria-invalid={!!err}><option value="">Choisir</option>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>{err && <span className="mt-1 block text-sm font-semibold text-rouge">{err}</span>}</label>
}
export function TextField({ name, label }: { name: string; label: string }) {
  const s = useFormState_(), v = s?.values?.[name] ?? '', err = s?.fields?.[name]
  return <label className="block"><span className="mb-1.5 block font-semibold">{label}</span><textarea name={name} required rows={4} className="champ" defaultValue={v} key={v} aria-invalid={!!err} />{err && <span className="mt-1 block text-sm font-semibold text-rouge">{err}</span>}</label>
}
/** Choix facultatif, avec une valeur proposée d'avance. */
export function ChoiceField({ name, label, options, empty, value }: { name: string; label: string; options: [string, string][]; empty: string; value?: string }) {
  const s = useFormState_(), v = s?.values?.[name] ?? value ?? ''
  return <label className="block"><span className="mb-1.5 block font-semibold">{label}</span><select name={name} className="champ" defaultValue={v} key={v}><option value="">{empty}</option>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
}
