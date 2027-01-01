import type { Metadata } from 'next'
import Image from 'next/image'
import { requestQuote } from '@/app/actions'
import { Field, Form } from '@/components/form'
import { ChoiceField, TextField } from '@/components/form-more'
import { Titre } from '@/components/ui/bits'
import { getUser } from '@/lib/auth'
import { listServices } from '@/lib/catalog'
import { UNIVERS } from '@/lib/univers'

export const metadata: Metadata = { title: 'Demander un devis', description: 'Décrivez votre projet numérique : site, identité, vidéo, visibilité. L’équipe Market Home vous répond.', alternates: { canonical: '/services/devis' } }
export default async function Page({ searchParams }: { searchParams: Promise<{ prestation?: string }> }) {
  const [u, list, { prestation }] = await Promise.all([getUser(), listServices(), searchParams])
  return (
    <section data-ton="nuit" className="relative isolate overflow-hidden pb-10 pt-24 sm:pt-32" style={{ background: UNIVERS.service.ciel }}><span aria-hidden className="trame absolute inset-0 -z-10" />
      <div className="page grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div><Titre className="max-w-[10ch] text-[clamp(2.5rem,8vw,5.4rem)]">Parlez-nous de votre projet.</Titre><p className="mt-4 max-w-md text-lg text-white/85">Vous recevez un numéro de demande tout de suite, puis une réponse de l’équipe. Aucun paiement à cette étape.</p>
          <Image src="/photos/designer.webp" alt="" width={1200} height={960} sizes="40vw" className="mt-8 hidden h-auto w-[82%] rounded-[2rem] lg:block" /></div>
        <div className="verre rounded-[2rem] p-5 text-encre sm:p-8">
          <Form action={requestQuote} submit="Envoyer ma demande" tone="btn-vif">
            <ChoiceField name="service" label="Prestation" empty="Je ne sais pas encore" value={list.find((s) => s.slug === prestation)?.id} options={list.map((s) => [s.id, s.name])} />
            <div className="grid gap-4 sm:grid-cols-2"><Field name="name" label="Nom" autoComplete="name" value={u?.name} /><Field name="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" value={u?.phone?.replace('+225', '')} /></div>
            <Field name="email" label="Email" type="email" optional autoComplete="email" value={u?.email} />
            <TextField name="message" label="Votre projet" />
            <div className="grid gap-4 sm:grid-cols-2"><Field name="budget" label="Budget envisagé" optional placeholder="150 000 FCFA" maxLength={80} /><Field name="deadline" label="Délai souhaité" optional placeholder="Avant la rentrée" maxLength={80} /></div>
          </Form>
        </div>
      </div>
    </section>
  )
}
