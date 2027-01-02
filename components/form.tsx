'use client'
import { createContext, useActionState, useContext, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LocateFixed } from 'lucide-react'
import type { State } from '@/app/actions'
import type { City } from '@/lib/catalog'

type Act = (s: State, f: FormData) => Promise<State>
export function Form({ action, children, submit, tone = '', onDone, className = 'grid gap-4' }: { action: Act; children: React.ReactNode | ((s: State) => React.ReactNode); submit: string; tone?: string; onDone?: (s: NonNullable<State>) => void; className?: string }) {
  const [state, run, busy] = useActionState(action, null)
  const router = useRouter()
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })
  useEffect(() => { if (state?.ok) { router.refresh(); done.current?.(state) } }, [state, router])
  return (
    <form action={run} className={className}>
      <FormCtx state={state}>{typeof children === 'function' ? children(state) : children}</FormCtx>
      <div aria-live="polite">{state?.error && <p key={state.error} className="entrer rounded-xl bg-rouge/10 px-4 py-3 font-semibold text-rouge">{state.error}</p>}{state?.ok && <p className="entrer rounded-xl bg-vert/10 px-4 py-3 font-semibold text-vert">{state.ok}</p>}</div>
      <button className={`btn ${tone}`} aria-busy={busy} disabled={busy}>{busy ? <LoaderCircle size={18} className="animate-spin" /> : null}{submit}{!busy && <ArrowRight size={18} />}</button>
    </form>
  )
}
const Ctx = createContext<State>(null)
export const useFormState_ = () => useContext(Ctx)
const FormCtx = ({ state, children }: { state: State; children: React.ReactNode }) => <Ctx value={state}>{children}</Ctx>

export function Field({ name, label, hint, value, optional, ...p }: { name: string; label: string; hint?: string; value?: string | number | null; optional?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  const s = useContext(Ctx)
  const err = s?.fields?.[name], [show, setShow] = useState(false), pw = p.type === 'password'
  return (
    <label className="block"><span className="mb-1.5 block font-semibold">{label}{optional && <span className="text-sm font-normal text-gris"> facultatif</span>}</span>
      <span className="relative block"><input {...p} type={pw && show ? 'text' : p.type} name={name} required={!optional} defaultValue={s?.values?.[name] ?? value ?? ''} key={s?.values?.[name]} aria-invalid={!!err} aria-describedby={err || hint ? `${name}-aide` : undefined} className={`champ ${pw ? '!pr-12' : ''}`} />
        {pw && <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Masquer' : 'Afficher'} className="rond absolute right-1 top-0.5">{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>}</span>
      {(err || hint) && <span id={`${name}-aide`} className={`mt-1 block text-sm ${err ? 'font-semibold text-rouge' : 'text-gris'}`}>{err ?? hint}</span>}
    </label>
  )
}
export type Address = { id: string; label: string; full_name: string; phone: string; city_id: number; commune_id: number | null; city: string; commune: string | null; district: string | null; street: string | null; landmark: string | null; lat: number | null; lng: number | null; is_default: boolean }
export function AddressFields({ cities, a, me }: { cities: City[]; a?: Address; me: { name: string; phone: string | null; cityId?: number; communeId?: number | null } }) {
  const s = useContext(Ctx)
  const [city, setCity] = useState(String(a?.city_id ?? me.cityId ?? ''))
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(a?.lat != null ? { lat: a.lat, lng: a.lng! } : null)
  const [gps, setGps] = useState('')
  const communes = cities.find((c) => String(c.id) === city)?.communes ?? []
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid gap-4 sm:grid-cols-2"><Field name="full_name" label="Destinataire" autoComplete="name" value={a?.full_name ?? me.name} /><Field name="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" value={(a?.phone ?? me.phone)?.replace('+225', '')} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="mb-1.5 block font-semibold">Ville</span><select name="city_id" required className="champ" value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!s?.fields?.city_id}><option value="">Choisir</option>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {communes.length > 0 && <label className="block"><span className="mb-1.5 block font-semibold">Commune</span><select name="commune_id" required className="champ" key={city} defaultValue={s?.values?.commune_id ?? a?.commune_id ?? me.communeId ?? ''}><option value="">Choisir</option>{communes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2"><Field name="district" label="Quartier" value={a?.district} placeholder="Angré 8e tranche" /><Field name="street" label="Rue, immeuble, porte" optional value={a?.street} /></div>
      <Field name="landmark" label="Repère" optional value={a?.landmark} placeholder="Derrière la pharmacie, portail bleu" />
      <div>
        <input type="hidden" name="lat" value={pos?.lat ?? ''} /><input type="hidden" name="lng" value={pos?.lng ?? ''} />
        <button type="button" className="puce" onClick={() => {
          if (pos) return setPos(null)
          setGps('Recherche de votre position…')
          navigator.geolocation?.getCurrentPosition((p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setGps('') }, () => setGps('Position refusée ou indisponible. Le repère suffit.'), { enableHighAccuracy: true, timeout: 10000 })
        }}><LocateFixed size={16} />{pos ? 'Position ajoutée, retirer' : 'Ajouter ma position GPS'}</button>
        <span className="ml-3 text-sm text-gris" aria-live="polite">{gps || (pos ? '' : 'Facultatif, aide le livreur')}</span>
      </div>
      <Field name="label" label="Nom de l’adresse" value={a?.label ?? 'Domicile'} maxLength={40} />
    </>
  )
}
