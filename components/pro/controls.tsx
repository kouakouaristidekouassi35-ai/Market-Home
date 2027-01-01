'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle } from 'lucide-react'
import { adminMove, agentMove, assignAgent, createPayout, markRefunded, moderate, partnerMove, payPayout, purgeDemo, removeResource, resetLink, setPartnerStatus, setUserStatus } from '@/app/pro-actions'
import type { OrderStatus } from '@/lib/format'
import { Act } from '../order-actions'
import { Modal } from '../shell'

/** Action qui demande une saisie : motif, code de remise, référence. */
function Ask({ label, title, hint, submit, run, tone = 'btn-petit', code }: { label: string; title: string; hint?: string; submit: string; run: (v: string) => Promise<{ error?: string }>; tone?: string; code?: boolean }) {
  const [open, setOpen] = useState(false), [err, setErr] = useState(''), [busy, start] = useTransition()
  const router = useRouter()
  return (
    <>
      <button type="button" className={`btn ${tone}`} onClick={() => { setErr(''); setOpen(true) }}>{label}</button>
      {open && <Modal label={title} close={() => setOpen(false)}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('v')); start(async () => { const r = await run(v); if (r.error) setErr(r.error); else { setOpen(false); router.refresh() } }) }}>
        {hint && <p className="text-gris">{hint}</p>}
        <input name="v" required autoFocus aria-label={title} className={`champ ${code ? 'prix !text-center !text-3xl tracking-[0.3em]' : ''}`} {...(code ? { inputMode: 'numeric', pattern: '[0-9]{4}', maxLength: 4, autoComplete: 'off' } : { maxLength: 200 })} />
        {err && <p role="alert" className="font-semibold text-rouge">{err}</p>}
        <button className="btn" aria-busy={busy} disabled={busy}>{busy && <LoaderCircle size={17} className="animate-spin" />}{submit}</button></form></Modal>}
    </>
  )
}
const DO: Partial<Record<OrderStatus, string>> = { accepted: 'Accepter la commande', preparing: 'Commencer la préparation', ready: 'Marquer comme prête', delivering: 'Marquer en livraison', delivered: 'Marquer comme remise' }
export function PartnerOrder({ id, status, mode }: { id: string; status: OrderStatus; mode: string }) {
  const next = ({ paid: 'accepted', accepted: 'preparing', preparing: 'ready' } as Partial<Record<OrderStatus, OrderStatus>>)[status]
  return <div className="flex flex-wrap items-start gap-3">{next && <Act tone="btn-vif" run={() => partnerMove(id, next)}>{DO[next]}</Act>}{status === 'ready' && mode === 'pickup' && <Ask tone="btn-vif" label="Remettre au client" title="Code de remise" hint="Demandez au client le code à 4 chiffres affiché dans son suivi." submit="Confirmer la remise" code run={(v) => partnerMove(id, 'delivered', v)} />}
    {status === 'ready' && mode === 'delivery' && <p className="rounded-xl bg-vert/10 px-4 py-3 font-semibold text-vert">En attente du livreur.</p>}{['paid', 'accepted', 'preparing', 'ready'].includes(status) && <Ask tone="btn-rouge" label={status === 'paid' ? 'Refuser' : 'Annuler'} title="Motif" hint="Le client sera remboursé et verra ce motif." submit="Confirmer" run={(v) => partnerMove(id, 'cancelled', v)} />}</div>
}
export function AgentOrder({ id, status }: { id: string; status: OrderStatus }) {
  return status === 'ready' ? <Act tone="btn-vif" run={() => agentMove(id, 'delivering')}>J’ai récupéré la commande</Act> : status === 'delivering' ? <Ask tone="btn-vif" label="Remettre au client" title="Code de remise" hint="Le client vous donne ce code une fois la commande en main." submit="Confirmer la livraison" code run={(v) => agentMove(id, 'delivered', v)} /> : <p className="font-semibold text-gris">Le vendeur prépare la commande.</p>
}
export function AdminOrder({ id, status, mode }: { id: string; status: OrderStatus; mode: string }) {
  const next = ({ paid: 'accepted', accepted: 'preparing', preparing: 'ready', ready: mode === 'delivery' ? 'delivering' : 'delivered', delivering: 'delivered' } as Partial<Record<OrderStatus, OrderStatus>>)[status]
  return <div className="flex flex-wrap items-start gap-3">{next && <Act ask={`${DO[next]} à la place du vendeur ou du livreur ?`} run={() => adminMove(id, next)}>{DO[next]}</Act>}{!['delivered', 'cancelled'].includes(status) && <Ask tone="btn-petit btn-rouge" label="Annuler" title="Motif de l’annulation" hint="Le client verra ce motif. Une commande payée est remboursée." submit="Annuler la commande" run={(v) => adminMove(id, 'cancelled', v)} />}</div>
}
export function Assign({ order, agent, agents }: { order: string; agent: string | null; agents: { id: string; name: string }[] }) {
  const [v, setV] = useState(agent ?? '')
  return <div className="grid gap-3"><select className="champ" aria-label="Livreur" value={v} onChange={(e) => setV(e.target.value)}><option value="">Aucun livreur</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select><Act run={() => assignAgent(order, v || null)}>Affecter</Act></div>
}
export function PartnerStatus({ id, status }: { id: string; status: string }) {
  return <div className="flex flex-wrap gap-3">{status !== 'approved' && <Act tone="btn-vif" ask="Valider ce partenaire ? Ses articles actifs deviennent visibles." run={() => setPartnerStatus(id, 'approved')}>Valider</Act>}{status === 'pending' && <Ask tone="btn-rouge" label="Refuser" title="Motif du refus" submit="Refuser" run={(v) => setPartnerStatus(id, 'rejected', v)} />}{status === 'approved' && <Ask tone="btn-rouge" label="Suspendre" title="Motif de la suspension" submit="Suspendre" run={(v) => setPartnerStatus(id, 'suspended', v)} />}</div>
}
export const Moderate = ({ id, status }: { id: string; status: string }) => <span className="flex gap-2">{status !== 'published' && <Act run={() => moderate(id, 'published')}>Publier</Act>}{status !== 'hidden' && <Act tone="btn-petit btn-trait" run={() => moderate(id, 'hidden')}>Masquer</Act>}</span>
export const Refunded = ({ id }: { id: string }) => <Act ask="Confirmez-vous avoir effectué ce remboursement depuis l’espace marchand ?" run={() => markRefunded(id)}>Marquer remboursé</Act>
export const Payout = ({ partner }: { partner: string }) => <Act ask="Créer un reversement avec toutes les ventes livrées non reversées ?" run={() => createPayout(partner)}>Préparer le reversement</Act>
export const PaidOut = ({ id }: { id: string }) => <Ask label="Marquer payé" title="Référence du transfert" hint="Market Home n’envoie pas l’argent : effectuez le transfert, puis notez sa référence ici." submit="Enregistrer" run={(v) => payPayout(id, v)} />
export const Suspend = ({ id, status }: { id: string; status: string }) => status === 'suspended' ? <Act run={() => setUserStatus(id, 'active')}>Réactiver le compte</Act> : <Act tone="btn-petit btn-rouge" ask="Suspendre ce compte ? La personne sera déconnectée." run={() => setUserStatus(id, 'suspended')}>Suspendre le compte</Act>
export const Purge = () => <Act tone="btn-petit btn-rouge" ask="Supprimer définitivement tous les articles, vendeurs et zones « Démo », avec les commandes de test qui s’y rapportent ?" run={() => purgeDemo()}>Supprimer la démonstration</Act>
export function ResetLink({ id, phone }: { id: string; phone?: string | null }) {
  const [{ url, neuf }, setLink] = useState<{ url?: string; neuf?: boolean }>({})
  const message = neuf ? `Bonjour, voici votre lien personnel pour activer votre espace vendeur Market Home et choisir votre mot de passe. Il est valable 7 jours : ${url}` : `Bonjour, voici votre lien pour changer votre mot de passe Market Home. Il est valable 2 heures : ${url}`
  return <div className="grid gap-2"><Act tone="btn-petit btn-trait" run={async () => { const r = await resetLink(id); if (r.url) setLink(r); return { error: r.error } }}>Créer un lien de mot de passe</Act>{url && <label className="text-sm">Valable {neuf ? '7 jours' : '2 heures'}, une seule fois. Vérifiez l’identité de la personne avant de l’envoyer.<input readOnly className="champ mt-1" value={url} onFocus={(e) => e.target.select()} /></label>}{url && phone && <a className="btn btn-petit" target="_blank" rel="noreferrer" href={`https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`}>Envoyer par WhatsApp</a>}</div>
}
export function Remove({ space, resource, id, back }: { space: string; resource: string; id: string; back?: string }) {
  const router = useRouter()
  return <Act tone="btn-petit btn-rouge" ask="Supprimer définitivement cet élément ?" run={async () => { const r = await removeResource(space, resource, id); if (!r.error && back) router.push(back); return r }}>Supprimer</Act>
}
