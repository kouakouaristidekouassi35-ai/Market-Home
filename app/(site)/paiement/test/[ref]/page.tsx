import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { FlaskConical } from 'lucide-react'
import { AuthFrame } from '@/components/auth-frame'
import { Simulate } from '@/components/order-actions'
import { requireUser } from '@/lib/auth'
import { forUser } from '@/lib/db'
import { METHODS, fcfa, type Method } from '@/lib/format'
import { providers } from '@/lib/payments'

export const metadata: Metadata = { title: 'Paiement de test', robots: { index: false } }
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params
  const u = await requireUser(`/paiement/test/${ref}`)
  if (!providers.sandbox.configured()) notFound()
  const [p] = await forUser(u.id, (tx) => tx`select reference, amount, method, status, '/commande/' || checkout_id as back from payments where reference = ${ref} and provider = 'sandbox' and user_id = ${u.id}
    union all select reference, amount, method, status, '/partenaire/abonnement' from subscriptions where reference = ${ref} and provider = 'sandbox' and user_id = ${u.id}`)
  if (!p) notFound()
  if (!['pending', 'processing'].includes(p.status)) redirect(p.back)
  return (
    <AuthFrame titre="Paiement de test." texte="Cette page remplace celle de l’opérateur tant qu’aucun compte marchand n’est relié. Aucun argent ne circule.">
      <p className="mb-5 flex gap-3 rounded-2xl bg-orange/25 p-4 text-sm"><FlaskConical size={20} className="shrink-0" />Bac à sable Market Home : le résultat choisi suit le même circuit sécurisé qu’un vrai paiement.</p>
      <dl className="mb-6 grid grid-cols-[1fr_auto] gap-y-2"><dt>Moyen choisi</dt><dd className="font-semibold">{METHODS[p.method as Method]}</dd><dt>Référence</dt><dd className="prix text-sm">{p.reference}</dd><dt>Montant</dt><dd className="prix text-xl">{fcfa(p.amount)}</dd></dl>
      <Simulate reference={p.reference} />
    </AuthFrame>
  )
}
