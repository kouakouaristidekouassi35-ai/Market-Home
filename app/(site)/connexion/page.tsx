import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { login } from '@/app/actions'
import { AuthFrame } from '@/components/auth-frame'
import { Field, Form } from '@/components/form'
import { getUser, safeNext } from '@/lib/auth'

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams, suite = sp.suite ? safeNext(sp.suite) : ''
  if (await getUser()) redirect(suite || '/compte')
  return (
    <AuthFrame titre="Content de vous revoir." texte="Retrouvez vos commandes, vos adresses et vos favoris.">
      {sp.reinitialise && <p className="mb-4 rounded-xl bg-vert/10 px-4 py-3 font-semibold text-vert">Mot de passe modifié. Connectez-vous.</p>}
      <Form action={login} submit="Se connecter">
        <input type="hidden" name="suite" value={suite} />
        <Field name="id" label="Téléphone ou email" autoComplete="username" autoCapitalize="none" />
        <Field name="password" label="Mot de passe" type="password" autoComplete="current-password" />
      </Form>
      <p className="mt-6">Pas encore de compte ? <Link className="font-bold underline underline-offset-4" href={`/inscription${suite ? `?suite=${encodeURIComponent(suite)}` : ''}`}>Créer un compte</Link></p>
      <p className="mt-2 text-sm text-gris">Mot de passe oublié ? <Link className="underline underline-offset-4" href="/infos/aide">Voir le centre d’aide</Link></p>
    </AuthFrame>
  )
}
