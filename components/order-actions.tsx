'use client'
import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle } from 'lucide-react'
import { cancelOrder, deleteAddress, payAgain, readNotifications, sendReview, simulatePayment } from '@/app/actions'
import type { Method } from '@/lib/format'
import { Form } from './form'
import { Modal } from './shell'

/** Bouton d'action serveur avec confirmation, état d'attente et message d'erreur. */
export function Act({ run, children, tone = 'btn-petit', ask, className = '' }: { run: () => Promise<{ error?: string } | void | undefined>; children: React.ReactNode; tone?: string; ask?: string; className?: string }) {
  const [busy, start] = useTransition(), [err, setErr] = useState(''), [open, setOpen] = useState(false)
  const router = useRouter()
  const go = () => start(async () => { setErr(''); const r = await run(); setOpen(false); if (r?.error) setErr(r.error); else router.refresh() })
  return (
    <span className={className}>
      <button type="button" className={`btn ${tone} w-full`} aria-busy={busy} disabled={busy} onClick={() => (ask ? setOpen(true) : go())}>{busy && <LoaderCircle size={16} className="animate-spin" />}{children}</button>
      {err && <span role="alert" className="mt-2 block text-sm font-semibold text-rouge">{err}</span>}
      {open && <Modal label="Confirmer" close={() => setOpen(false)}><p className="mb-6">{ask}</p><div className="flex flex-wrap gap-3"><button className="btn" onClick={go} aria-busy={busy}>Oui, continuer</button><button className="btn btn-trait" onClick={() => setOpen(false)}>Non, revenir</button></div></Modal>}
    </span>
  )
}
export const Cancel = ({ id }: { id: string }) => <Act run={() => cancelOrder(id)} tone="btn-petit btn-rouge" ask="Annuler cette commande ? Si elle est payée, le remboursement est lancé aussitôt.">Annuler cette commande</Act>
export const RemoveAddress = ({ id }: { id: string }) => <Act run={() => deleteAddress(id)} tone="btn-petit btn-rouge" ask="Supprimer cette adresse ?">Supprimer</Act>
export function PayAgain({ id, methods }: { id: string; methods: MethodList }) { return <PayWith methods={methods} pay={(m) => payAgain(id, m)} /> }
export type MethodList = { key: Method; label: string; available: boolean; saspay?: boolean }[]
export function PayWith({ methods, pay }: { methods: MethodList; pay: (m: Method) => Promise<{ url: string } | { error: string }> }) {
  const [busy, start] = useTransition(), [err, setErr] = useState('')
  const router = useRouter()
  return <div><div className="flex flex-wrap gap-2.5">{methods.filter((m) => m.available).map((m) => <button key={m.key} className="btn btn-vif btn-petit" disabled={busy} onClick={() => start(async () => { const r = await pay(m.key); if ('url' in r) { if (r.url.startsWith('/')) router.push(r.url); else location.assign(r.url) } else setErr(r.error) })}>{m.label}</button>)}</div>{err && <p role="alert" className="mt-3 font-semibold">{err}</p>}<FeeNote methods={methods} /></div>
}
export const FeeNote = ({ methods }: { methods: MethodList }) => (methods.some((m) => m.saspay) ? <p className="mt-3 text-sm">Le paiement se termine sur la page sécurisée de SasPay, qui peut ajouter ses frais. Le total exact y est affiché avant de valider.</p> : null)
export function Simulate({ reference }: { reference: string }) {
  return <div className="grid gap-3"><Act tone="" run={() => simulatePayment(reference, 'succeeded')}>Simuler un paiement réussi</Act><Act tone="btn-trait" run={() => simulatePayment(reference, 'failed')}>Simuler un échec</Act></div>
}
/** Suivi : la page se relit seule tant qu'une commande est en cours et que l'onglet est visible. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) router.refresh() }, seconds * 1000); return () => clearInterval(t) }, [router, seconds])
  return null
}
export function MarkRead() { useEffect(() => { readNotifications() }, []); return null }
export function ReviewForm({ item }: { item: string }) {
  const [n, setN] = useState(0)
  return (
    <Form action={sendReview} submit="Envoyer mon avis" tone="btn-petit" className="grid gap-3"><input type="hidden" name="item" value={item} />
      <fieldset className="flex" aria-label="Note">{[1, 2, 3, 4, 5].map((v) => <label key={v} className={`grid h-11 w-11 cursor-pointer place-items-center rounded-full text-3xl leading-none transition active:scale-75 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange ${v <= n ? 'text-orange' : 'text-sable'}`}><input type="radio" name="rating" value={v} className="sr-only" onChange={() => setN(v)} aria-label={`${v} sur 5`} />★</label>)}</fieldset>
      <textarea name="body" className="champ" rows={2} maxLength={1000} placeholder="Votre expérience, en quelques mots" aria-label="Commentaire" /></Form>
  )
}
