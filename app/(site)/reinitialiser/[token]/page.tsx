import type { Metadata } from 'next'
import { resetPassword } from '@/app/actions'
import { AuthFrame } from '@/components/auth-frame'
import { Field, Form } from '@/components/form'
export const metadata: Metadata = { title: 'Nouveau mot de passe', robots: { index: false }, referrer: 'no-referrer' }
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <AuthFrame titre="Un nouveau départ." texte="Choisissez un nouveau mot de passe. Vos appareils connectés seront déconnectés."><Form action={resetPassword} submit="Enregistrer"><input type="hidden" name="token" value={(await params).token} /><Field name="password" label="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={8} hint="Au moins 8 caractères." /></Form></AuthFrame>
}
