import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ServiceCard } from '@/components/cards'
import { Tete } from '@/components/tete'
import { listServices } from '@/lib/catalog'
import { FAMILIES } from '@/lib/format'

export const metadata: Metadata = { title: 'Service : sites, design, vidéo et visibilité', description: 'Services numériques en Côte d’Ivoire : site, boutique en ligne, application, identité visuelle, vidéo et visibilité. Demandez un devis.', alternates: { canonical: '/services' } }
const ETAPES = [['Vous décrivez', 'Quelques lignes suffisent : votre activité, ce que vous voulez obtenir, vos délais.'], ['Nous répondons', 'L’équipe étudie la demande et vous contacte au numéro indiqué, avec un devis détaillé.'], ['Vous décidez', 'Rien n’est facturé avant votre accord. Vous suivez la réponse dans votre compte.']]
export default async function Page({ searchParams }: { searchParams: Promise<{ famille?: string }> }) {
  const all = await listServices(), q = (await searchParams).famille, fam = q && Object.hasOwn(FAMILIES, q) ? q : null
  const list = fam ? all.filter((s) => s.family === fam) : all, present = (Object.entries(FAMILIES)).filter(([k]) => all.some((s) => s.family === k))
  return (
    <>
      <Tete u="service" objet="objets/entrepreneure" titre="Votre vitrine en ligne" texte="Sites, applications, image de marque, vidéo et visibilité, pensés pour les commerces d’ici."><Link href="/services/devis" className="btn btn-vif">Demander un devis <ArrowRight size={19} /></Link></Tete>
      <div className="page pt-8">
        {present.length > 1 && <nav aria-label="Familles de services" className="defile mb-7 !gap-2 py-1">{[['', 'Tout'], ...present].map(([k, l]) => <Link key={k} href={k ? `/services?famille=${k}` : '/services'} scroll={false} replace aria-current={(fam ?? '') === k} className="inline-flex min-h-11 items-center rounded-2xl bg-white/8 px-4 font-semibold shadow-[inset_0_1px_0_rgb(170_255_216/.25)] transition duration-300 hover:bg-white/16 active:scale-95 aria-[current=true]:bg-[#7dffc4] aria-[current=true]:text-[#03150e]">{l}</Link>)}</nav>}
        {list.length ? <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">{list.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
          : <div className="carte-service p-8 sm:p-12"><h2 className="text-3xl">Le catalogue se prépare.</h2><p className="mt-3 max-w-md text-[#c2ddd0]">Vous avez déjà un projet en tête ? Décrivez-le, l’équipe vous répond.</p><Link href="/services/devis" className="btn btn-vif mt-6">Décrire mon projet</Link></div>}
        <section id="methode" className="scroll-mt-28 pt-20 lg:pt-28">
          <h2 className="max-w-[14ch] text-[clamp(2.2rem,5.5vw,4.4rem)]">Du projet au devis, sans détour.</h2>
          <ol className="relative mt-10 grid gap-8 md:grid-cols-3">
            <span aria-hidden className="absolute left-0 right-0 top-[0.55rem] hidden h-0.5 bg-linear-to-r from-[#7dffc4] via-[#29d796] to-transparent md:block" />
            {ETAPES.map(([t, d]) => <li key={t} className="lever relative border-l-2 border-[#29d796]/50 pl-6 md:border-0 md:pl-0"><span aria-hidden className="absolute -left-[0.62rem] top-1 h-4.5 w-4.5 rounded-full bg-[#7dffc4] shadow-[0_0_24px_#29d796] md:static md:block" /><h3 className="text-2xl md:mt-6">{t}</h3><p className="mt-2 max-w-sm text-[#c2ddd0]">{d}</p></li>)}
          </ol>
        </section>
      </div>
    </>
  )
}
