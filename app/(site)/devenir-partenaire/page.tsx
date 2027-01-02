import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { applyPartner } from '@/app/pro-actions'
import { Field, Form } from '@/components/form'
import { SelectField, TextField } from '@/components/form-more'
import { Titre } from '@/components/ui/bits'
import { getUser } from '@/lib/auth'
import { getCities, getMarche, getSettings } from '@/lib/catalog'
import { fcfa, partnerTypes } from '@/lib/format'
import { readPrice } from '@/lib/payments/subscriptions'

export const generateMetadata = async (): Promise<Metadata> => ({ title: 'Devenir partenaire', description: `${(await getMarche()) ? 'Supermarchés, épiceries, maquis' : 'Maquis'}, restaurants et pâtisseries : vendez en ligne en Côte d’Ivoire avec Market Home.`, alternates: { canonical: '/devenir-partenaire' } })
export default async function Page() {
  const [u, cities, settings, marche] = await Promise.all([getUser(), getCities(), getSettings(), getMarche()])
  return (
    <>
      <section data-ton="nuit" data-ciel="market" className="ciel"><div className="page relative flex min-h-[27rem] flex-col items-start pb-8 pt-24 md:min-h-[32rem] md:justify-center"><span aria-hidden className="objet-tete objet-haut"><Image src="/objets/vendeuse.webp" alt="" fill preload sizes="(min-width: 768px) 26rem, 50vw" /></span><Titre className="titre-tete">Ouvert partout</Titre><p className="entrer mt-4 max-w-[54%] text-white/92 md:max-w-md md:text-lg" style={{ '--d': '450ms' } as React.CSSProperties}>{marche ? 'Vendez vos produits ou vos plats en ligne. Vous gardez la main sur vos prix, vos stocks et vos horaires.' : 'Vendez vos plats en ligne. Vous gardez la main sur vos prix, votre carte et vos horaires.'}</p><a href="#candidature" className="btn btn-creme relative z-2 mt-auto md:mt-8">Déposer ma candidature <ArrowRight size={18} /></a></div></section>
      <section className="page grid gap-10 py-16 md:grid-cols-3">{[marche ? ['Votre catalogue', 'Produits, formats, promotions, menus et options : tout se gère depuis un téléphone.'] : ['Votre carte', 'Plats, accompagnements, promotions et horaires : tout se gère depuis un téléphone.'], ['Vos commandes', marche ? 'Acceptez, préparez, remettez. Le stock se met à jour tout seul à chaque vente.' : 'Acceptez, préparez, remettez. Le client suit chaque étape.'], ['Vos revenus', 'Ventes, commissions et reversements sont détaillés commande par commande.']].map(([t, d]) => <div key={t} className="lever carte-market relief p-6 sm:p-8"><h2 className="text-2xl text-vert">{t}</h2><p className="mt-2 text-gris">{d}</p></div>)}</section>
      <section id="tarif" className="page pb-16 sm:pb-20"><h2 className="text-[clamp(1.9rem,4vw,3rem)] text-vert">Un tarif simple</h2>
        <dl className="mt-6 grid gap-4 md:grid-cols-3">{[['Gratuit', 'Inscription et compte', 'Déposez votre dossier et préparez votre catalogue sans rien payer.'], [fcfa(readPrice(settings.abonnement_vendeur)), 'Par mois, pour vendre', 'À régler une fois votre dossier validé. Aucun prélèvement automatique.'], ['1 %', 'Sur chaque vente', 'Calculé sur le prix des articles livrés, hors frais de livraison.']].map(([v, t, d]) => <div key={t} className="surface flex flex-col p-6 sm:p-8"><dt className="order-2 mt-1 font-semibold">{t}</dt><dd className="prix order-1 text-4xl text-vert">{v}</dd><dd className="order-3 mt-2 text-gris">{d}</dd></div>)}</dl></section>
      <section id="candidature" className="bg-creme py-16 sm:py-20"><div className="page grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div><h2 className="text-[clamp(1.9rem,4vw,3rem)] text-vert">Candidature</h2><p className="mt-3 text-gris">Chaque dossier est examiné par l’équipe Market Home. Préparez un justificatif : registre du commerce, pièce d’identité ou autorisation sanitaire.</p></div>
        <div className="surface p-5 sm:p-8">
          {!u ? <div className="grid justify-items-start gap-4"><p>Créez d’abord votre compte personnel. Il vous servira à suivre votre dossier, puis à gérer votre commerce.</p><Link className="btn" href="/inscription?suite=/devenir-partenaire%23candidature">Créer mon compte</Link><Link className="btn btn-trait" href="/connexion?suite=/devenir-partenaire%23candidature">J’ai déjà un compte</Link></div>
            : u.partnerId ? <div className="grid justify-items-start gap-4"><p>Votre compte est déjà rattaché à un commerce.</p><Link className="btn" href="/partenaire">Ouvrir mon espace partenaire <ArrowRight size={18} /></Link></div>
              : <Form action={applyPartner} submit="Envoyer ma candidature">
                <div className="grid gap-4 sm:grid-cols-2"><Field name="name" label="Nom de l’entreprise" autoComplete="organization" /><SelectField name="type" label="Type d’activité" options={partnerTypes(marche)} /><Field name="manager_name" label="Responsable" value={u.name} /><Field name="phone" label="Téléphone" type="tel" value={u.phone?.replace('+225', '')} /><Field name="email" label="Email" type="email" value={u.email} /><SelectField name="city_id" label="Ville" options={cities.map((c) => [String(c.id), c.name])} /></div>
                <Field name="address" label="Adresse" /><TextField name="description" label="Description de l’activité" />
                <label className="block"><span className="mb-1.5 block font-semibold">Logo <span className="text-sm font-normal text-gris">facultatif</span></span><input type="file" name="logo" accept="image/jpeg,image/png,image/webp" className="max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-vert file:px-5 file:font-semibold file:text-creme" /></label>
                <label className="block"><span className="mb-1.5 block font-semibold">Justificatifs</span><input type="file" name="documents" multiple required accept="application/pdf,image/jpeg,image/png" className="max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-vert file:px-5 file:font-semibold file:text-creme" /><span className="mt-1 block text-sm text-gris">PDF, JPEG ou PNG, 8 Mo au total. Visibles par l’administration uniquement.</span></label>
                <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="accept" required className="mt-0.5 h-5 w-5 accent-vert" /><span>J’accepte les <Link className="underline" href="/infos/conditions-partenaires">conditions partenaires</Link>.</span></label>
              </Form>}
        </div></div></section>
    </>
  )
}
