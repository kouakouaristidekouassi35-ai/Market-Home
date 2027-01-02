import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { signup } from '@/app/actions'
import { AuthFrame } from '@/components/auth-frame'
import { Field, Form } from '@/components/form'
import { getUser, safeNext } from '@/lib/auth'

export const metadata: Metadata = { title: 'Créer un compte', description: 'Créez votre compte Market Home pour commander vos courses et vos repas.' }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams, suite = sp.suite ? safeNext(sp.suite) : ''
  if (await getUser()) redirect(suite || '/compte')
  return (
    <AuthFrame titre="Une minute, et c’est prêt." texte="Un seul compte pour vos courses, vos repas et le suivi de vos livraisons.">
      <Form action={signup} submit="Créer mon compte">
        <input type="hidden" name="suite" value={suite} />
        <Field name="name" label="Nom complet" autoComplete="name" />
        <Field name="phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" />
        <Field name="email" label="Email" type="email" autoComplete="email" optional />
        <Field name="password" label="Mot de passe" type="password" autoComplete="new-password" minLength={8} hint="Au moins 8 caractères." />
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="cgv" required className="mt-0.5 h-5 w-5 accent-vert" /><span>J’accepte les <Link className="underline" href="/infos/conditions-generales">conditions générales</Link> et la <Link className="underline" href="/infos/confidentialite">politique de protection des données</Link>.</span></label>
      </Form>
      <p className="mt-6">Déjà inscrit ? <Link className="font-bold underline underline-offset-4" href={`/connexion${suite ? `?suite=${encodeURIComponent(suite)}` : ''}`}>Se connecter</Link></p>
    </AuthFrame>
  )
}
