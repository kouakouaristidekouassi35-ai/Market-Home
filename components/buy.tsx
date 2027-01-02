'use client'
import { useState } from 'react'
import { ShoppingBag, Check, LoaderCircle } from 'lucide-react'
import type { Option } from '@/lib/catalog'
import { fcfa } from '@/lib/format'
import { Stepper, useCart } from './cart'
import { Prix, Promo } from './ui/bits'

type Variant = { id: string; label: string; base_price: number; price: number; percent: number | null; stock: number; low_threshold: number }
function Submit({ state, total, disabled, text }: { state: string; total: number; disabled?: boolean; text: string }) {
  return (
    <button className="btn btn-vif min-w-0 flex-1 !px-4 text-[1.05rem]" disabled={disabled} aria-busy={state === 'busy'} data-ok={state === 'ok'}>
      {state === 'busy' ? <LoaderCircle size={19} className="animate-spin" /> : state === 'ok' ? <Check size={19} className="bat" /> : <ShoppingBag size={19} className="sur-place" />}
      {state === 'ok' ? 'Ajouté' : text}{!disabled && state !== 'ok' && <span className="prix">{fcfa(total)}</span>}
    </button>
  )
}
function useAdd() {
  const { add } = useCart()
  const [state, setState] = useState('idle')
  return { state, run: async (input: Parameters<typeof add>[0], el: HTMLElement) => {
    setState('busy')
    const ok = await add(input, el)
    setState(ok ? 'ok' : 'idle')
    if (ok) setTimeout(() => setState('idle'), 1500)
  } }
}
const DOCK = 'verre sticky bottom-[calc(max(0.6rem,env(safe-area-inset-bottom))+4.6rem)] z-30 -mx-1 flex items-center gap-2 rounded-[1.6rem] p-2 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none'

export function BuyProduct({ variants }: { variants: Variant[] }) {
  const [v, setV] = useState(variants.find((x) => x.stock > 0) ?? variants[0])
  const [qty, setQty] = useState(1)
  const { state, run } = useAdd()
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); run({ variantId: v.id, qty }, e.currentTarget) }}>
      <div className="flex items-center gap-3" key={v.id}><Prix price={v.price} base={v.base_price} percent={v.percent} size="text-3xl" />{v.percent != null && <Promo percent={v.percent} />}</div>
      {variants.length > 1 && (
        <fieldset><legend className="mb-2 font-semibold">Format</legend><div className="flex flex-wrap gap-2">
          {variants.map((x) => <label key={x.id} className={`puce cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange ${x.stock ? '' : 'opacity-50'}`}><input type="radio" name="format" className="sr-only" checked={v.id === x.id} onChange={() => { setV(x); setQty(1) }} />{x.label}</label>)}
        </div></fieldset>
      )}
      <p role="status" className="flex items-center gap-2 text-sm font-semibold">
        <span className={`h-2.5 w-2.5 rounded-full ${v.stock === 0 ? 'bg-rouge' : v.stock <= v.low_threshold ? 'bg-orange' : 'bg-jade'}`} />
        {v.stock === 0 ? 'Rupture de stock' : v.stock <= v.low_threshold ? `Plus que ${v.stock} en stock` : 'En stock'}{variants.length === 1 && <span className="font-normal text-gris">· {v.label}</span>}
      </p>
      <div className={DOCK}><Stepper qty={qty} max={v.stock} onChange={setQty} label="produit" /><Submit state={state} total={v.price * qty} disabled={!v.stock} text={v.stock ? 'Ajouter' : 'Indisponible'} /></div>
    </form>
  )
}

export function BuyMeal({ id, price, base, percent, options, blocked }: { id: string; price: number; base: number; percent: number | null; options: Option[]; blocked: string | null }) {
  const [sel, setSel] = useState<Record<string, string[]>>(() => Object.fromEntries(options.map((o) => [o.id, o.min_select === 1 && o.max_select === 1 ? [o.values.find((v) => v.is_available)?.id ?? ''].filter(Boolean) : []])))
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const { state, run } = useAdd()
  const extra = options.reduce((n, o) => n + o.values.filter((v) => sel[o.id].includes(v.id)).reduce((a, v) => a + v.price_delta, 0), 0)
  const missing = options.find((o) => sel[o.id].length < o.min_select)
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); run({ mealId: id, options: Object.values(sel).flat(), note, qty }, e.currentTarget) }}>
      <div className="flex items-center gap-3"><Prix price={price} base={base} percent={percent} size="text-3xl" />{percent != null && <Promo percent={percent} />}</div>
      {options.map((o) => {
        const one = o.max_select === 1, full = sel[o.id].length >= o.max_select
        return (
          <fieldset key={o.id} className="surface p-4">
            <legend className="float-left mb-2 w-full font-semibold">{o.name} <span className="text-sm font-normal text-gris">{o.min_select ? (one ? 'un choix' : `${o.min_select} à ${o.max_select} choix`) : `facultatif${o.max_select > 1 ? `, ${o.max_select} au maximum` : ''}`}</span></legend>
            <div className="clear-both grid gap-1">
              {o.values.map((v) => {
                const on = sel[o.id].includes(v.id), off = !v.is_available || (!one && full && !on)
                return (
                  <label key={v.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-3 transition has-[:checked]:bg-creme has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange ${off ? 'cursor-not-allowed opacity-45' : 'hover:bg-creme/60'}`}>
                    <input type={one && o.min_select ? 'radio' : 'checkbox'} name={o.id} className="peer sr-only" checked={on} disabled={off} onChange={() => setSel((s) => ({ ...s, [o.id]: one ? (on && !o.min_select ? [] : [v.id]) : on ? s[o.id].filter((x) => x !== v.id) : [...s[o.id], v.id] }))} />
                    <span className={`grid h-6 w-6 place-items-center border-2 transition ${one ? 'rounded-full' : 'rounded-md'} ${on ? 'border-vert bg-vert text-creme' : 'border-sable'}`}>{on && <Check size={14} strokeWidth={3} className="bat" />}</span>
                    <span className="flex-1">{v.name}{!v.is_available && ' (indisponible)'}</span>{v.price_delta > 0 && <span className="prix text-sm">+ {fcfa(v.price_delta)}</span>}
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
      <label className="block"><span className="mb-1.5 block font-semibold">Une précision pour la cuisine ? <span className="text-sm font-normal text-gris">facultatif</span></span><input className="champ" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sans oignon, par exemple" /></label>
      <div className={DOCK}><Stepper qty={qty} max={20} onChange={setQty} label="plat" /><Submit state={state} total={(price + extra) * qty} disabled={!!blocked || !!missing} text={blocked ?? (missing ? `Choisir : ${missing.name.toLowerCase()}` : 'Ajouter')} /></div>
    </form>
  )
}
