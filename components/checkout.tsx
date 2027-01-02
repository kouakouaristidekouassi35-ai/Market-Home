'use client'
import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FlaskConical, LoaderCircle, Lock, MapPin, Plus, Store, Truck } from 'lucide-react'
import { checkout, quoteFor, saveAddress } from '@/app/actions'
import type { Cart, CartGroup } from '@/lib/cart'
import type { City } from '@/lib/catalog'
import { fcfa, minutes, type Method } from '@/lib/format'
import { FeeNote, type MethodList } from './order-actions'
import { AddressFields, Form, type Address } from './form'
import { Titre, Vide } from './ui/bits'

const place = (a: Address) => [a.street, a.district, a.commune, a.city].filter(Boolean).join(', ')
export function Checkout({ initial, addresses, cities, me, methods, sandbox }: { initial: Cart; addresses: Address[]; cities: City[]; me: { name: string; phone: string | null; cityId?: number; communeId?: number | null }; methods: MethodList; sandbox: boolean }) {
  const [cart, setCart] = useState(initial)
  const [addr, setAddr] = useState(addresses[0]?.id ?? null)
  const [adding, setAdding] = useState(!addresses.length)
  const [modes, setModes] = useState<Record<string, 'delivery' | 'pickup'>>({})
  const [method, setMethod] = useState<Method | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, start] = useTransition()
  const [quoting, quote] = useTransition()
  const [key, setKey] = useState(() => crypto.randomUUID())
  const router = useRouter()
  const pick = (id: string) => { setAddr(id); setError(''); quote(async () => setCart(await quoteFor(id))) }
  const lines = useMemo(() => cart.groups.map((g) => {
    const ok = { delivery: g.canDeliver && !!g.quote, pickup: g.canPickup }
    const want = modes[g.key], mode = want && ok[want] ? want : ok.delivery ? 'delivery' as const : ok.pickup ? 'pickup' as const : null
    return { g, ok, mode, fee: mode === 'delivery' ? g.quote!.fee : 0 }
  }), [cart, modes])
  const total = cart.subtotal + lines.reduce((n, l) => n + l.fee, 0)
  const blocked = lines.find((l) => l.g.problem || !l.mode)
  const why = !cart.count ? '' : blocked ? (blocked.g.problem ? `${blocked.g.vendor} : ${blocked.g.problem.toLowerCase()}` : addr ? `${blocked.g.vendor} ne dessert pas cette adresse` : 'Ajoutez une adresse') : !method ? 'Choisissez un moyen de paiement' : ''
  if (!cart.count) return <div className="page pt-34"><Vide titre="Votre panier est vide" action={<Link href="/" className="btn">Continuer mes achats</Link>} /></div>
  const pay = () => start(async () => {
    setError('')
    const r = await checkout({ key, addressId: addr, modes: Object.fromEntries(lines.map((l) => [l.g.key, l.mode])), method, note, expected: total })
    if ('url' in r) { if (r.url.startsWith('/')) { router.push(r.url); router.refresh() } else location.assign(r.url); return }
    setError(r.error)
    if ('refresh' in r && r.refresh) { setKey(crypto.randomUUID()); setCart(await quoteFor(addr)) }
  })
  return (
    <div className="page pt-26 sm:pt-34">
      <Titre className="mb-8 text-[clamp(2.2rem,6vw,4.2rem)] text-vert">Dernière étape</Titre>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem] lg:gap-10">
        <div className="space-y-6">
          <section className="surface p-5 sm:p-7">
            <h2 className="mb-4 flex items-center gap-2.5 text-xl text-vert"><MapPin size={20} />Où livrer ?</h2>
            <div className="grid gap-2.5" role="radiogroup" aria-label="Adresse">
              {addresses.map((a) => <label key={a.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-sable p-4 transition has-[:checked]:border-vert has-[:checked]:bg-creme/60"><input type="radio" name="adresse" className="mt-1 h-5 w-5 accent-vert" checked={addr === a.id} onChange={() => { setAdding(false); pick(a.id) }} /><span><b>{a.label}</b> · {a.full_name}<span className="block text-sm text-gris">{place(a)}{a.landmark && `. ${a.landmark}`}</span></span></label>)}
            </div>
            {adding ? <div className={addresses.length ? 'mt-5 border-t border-sable pt-5' : ''}><Form action={saveAddress} submit="Utiliser cette adresse" onDone={(s) => { setAdding(false); const id = (s as { id?: string }).id; if (id) pick(id) }}><AddressFields cities={cities} me={me} /></Form></div>
              : <button className="puce mt-3" onClick={() => setAdding(true)}><Plus size={16} />Nouvelle adresse</button>}
          </section>
          {lines.map(({ g, ok, mode }, i) => (
            <section key={g.key} className={`surface p-5 transition-opacity sm:p-7 ${quoting ? 'opacity-50' : ''}`} aria-busy={quoting}>
              {lines.length > 1 && <p className="text-sm font-bold text-braise">Commande {i + 1} sur {lines.length}</p>}
              <h2 className="text-xl text-vert">{g.vendor}</h2>
              <ul className="my-4 space-y-1.5">{g.items.map((x) => <li key={x.id} className="flex justify-between gap-4"><span><b className="prix">{x.qty} ×</b> {x.name}{x.detail && <span className="text-sm text-gris"> · {x.detail}</span>}{x.problem && <span className="block text-sm font-semibold text-rouge">{x.problem}</span>}</span><span className="prix">{fcfa(x.price * x.qty)}</span></li>)}</ul>
              <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={`Réception, ${g.vendor}`}>
                <Mode g={g} on={mode === 'delivery'} off={!ok.delivery} pick={() => setModes({ ...modes, [g.key]: 'delivery' })} Icon={Truck} title="Livraison à domicile" text={!g.canDeliver ? 'Non proposée' : g.quote ? `${g.quote.fee ? fcfa(g.quote.fee) : 'Offerte'} · ${minutes(g.quote.etaMin, g.quote.etaMax)}` : addr ? 'Adresse non desservie' : 'Selon votre adresse'} />
                <Mode g={g} on={mode === 'pickup'} off={!ok.pickup} pick={() => setModes({ ...modes, [g.key]: 'pickup' })} Icon={Store} title="Retrait sur place" text={ok.pickup ? `${g.pickupAddress} · prêt en ${minutes(g.prepMin, g.prepMax)}` : 'Non proposé'} />
              </div>
            </section>
          ))}
          <section className="surface p-5 sm:p-7">
            <h2 className="mb-4 text-xl text-vert">Comment payer ?</h2>
            {sandbox && <p className="mb-4 flex gap-3 rounded-2xl bg-orange/25 p-4 text-sm"><FlaskConical size={20} className="shrink-0" /><span><b>Paiement de test.</b> Aucun argent ne sera débité et aucune commande réelle ne sera préparée.</span></p>}
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Moyen de paiement">{methods.map((m) => <label key={m.key} className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 border-sable px-4 font-semibold transition has-[:checked]:border-vert has-[:checked]:bg-creme/60 ${m.available ? 'cursor-pointer active:scale-[0.98]' : 'opacity-50'}`}><input type="radio" name="moyen" className="h-5 w-5 accent-vert" disabled={!m.available} checked={method === m.key} onChange={() => setMethod(m.key)} /><span>{m.label}{!m.available && <span className="block text-xs font-normal">Bientôt disponible</span>}</span></label>)}</div>
            <FeeNote methods={methods} />
            <label className="mt-5 block"><span className="mb-1.5 block font-semibold">Instructions <span className="text-sm font-normal text-gris">facultatif</span></span><textarea className="champ" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Appeler en arrivant" /></label>
          </section>
        </div>
        <aside className="surface p-6 lg:sticky lg:top-28">
          <h2 className="mb-4 text-xl text-vert">À payer</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-y-2.5"><dt>Articles</dt><dd className="prix text-right">{fcfa(cart.subtotal)}</dd>
            {lines.map(({ g, mode, fee }) => <div key={g.key} className="contents text-gris"><dt>{mode === 'pickup' ? 'Retrait' : 'Livraison'} {g.vendor}</dt><dd className="prix text-right">{mode ? (fee ? fcfa(fee) : mode === 'pickup' ? 'Gratuit' : 'Offerte') : '–'}</dd></div>)}
            <dt className="mt-2 border-t border-sable pt-4 font-bold">Total</dt><dd className="prix mt-2 border-t border-sable pt-3 text-right text-2xl"><span key={total} className="bat inline-block">{fcfa(total)}</span></dd></dl>
          <div aria-live="assertive">{error && <p className="entrer mt-4 rounded-xl bg-rouge/10 p-3 font-semibold text-rouge">{error}</p>}</div>
          <button className="btn btn-vif mt-5 w-full" disabled={!!why || busy || quoting} aria-busy={busy} onClick={pay}>{busy ? <LoaderCircle size={18} className="animate-spin" /> : <Lock size={17} className="sur-place" />}{sandbox ? 'Payer en mode test' : `Payer ${fcfa(total)}`}</button>
          {why && <p className="mt-3 text-center text-sm font-semibold text-gris">{why}</p>}
          <p className="mt-3 text-center text-sm text-gris">En payant, vous acceptez les <Link href="/infos/conditions-generales" className="underline">conditions de vente</Link>.</p>
        </aside>
      </div>
    </div>
  )
}
function Mode({ g, on, off, pick, Icon, title, text }: { g: CartGroup; on: boolean; off: boolean; pick: () => void; Icon: typeof Truck; title: string; text: string }) {
  return <label className={`flex items-start gap-3 rounded-2xl border-2 border-sable p-4 transition has-[:checked]:border-vert has-[:checked]:bg-creme/60 ${off ? 'opacity-50' : 'cursor-pointer active:scale-[0.98]'}`}><input type="radio" name={`mode-${g.key}`} className="mt-0.5 h-5 w-5 accent-vert" checked={on} disabled={off} onChange={pick} /><span><b className="flex items-center gap-2"><Icon size={17} />{title}</b><span className="text-sm text-gris">{text}</span></span></label>
}
