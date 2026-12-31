import { changePassword, deleteAccount, updateProfile } from '@/app/actions'
import { Field, Form } from '@/components/form'
import { requireUser } from '@/lib/auth'
export default async function Page() {
  const u = await requireUser()
  return (
    <div className="grid gap-6"><h1 className="text-3xl text-vert">Mon profil</h1>
      <section className="surface p-5 sm:p-7"><Form action={updateProfile} submit="Enregistrer"><Field name="name" label="Nom complet" value={u.name} autoComplete="name" /><Field name="phone" label="Téléphone" type="tel" value={u.phone?.replace('+225', '')} /><Field name="email" label="Email" type="email" optional value={u.email} /></Form></section>
      <section className="surface p-5 sm:p-7"><h2 className="mb-4 text-xl text-vert">Mot de passe</h2><Form action={changePassword} submit="Changer"><Field name="current" label="Mot de passe actuel" type="password" autoComplete="current-password" /><Field name="password" label="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={8} /></Form></section>
      <section className="surface p-5 sm:p-7"><h2 className="mb-2 text-xl text-vert">Mes données</h2><p className="mb-4 text-gris">Téléchargez tout ce que Market Home conserve à votre sujet, ou supprimez votre compte.</p><a href="/compte/donnees" download className="btn btn-trait">Télécharger mes données</a>
        <details className="mt-6"><summary className="inline-flex min-h-11 items-center font-semibold text-rouge underline underline-offset-4">Supprimer mon compte</summary><p className="my-3">Vos adresses, favoris et avis seront effacés. Vos commandes passées seront conservées sans votre identité, pour la comptabilité. C’est définitif.</p><Form action={deleteAccount} submit="Supprimer définitivement" tone="btn-rouge"><Field name="current" label="Votre mot de passe" type="password" autoComplete="current-password" /></Form></details></section>
    </div>
  )
}
