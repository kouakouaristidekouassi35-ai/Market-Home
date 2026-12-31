import type { Review } from '@/lib/catalog'
import { date } from '@/lib/format'
export function Reviews({ list }: { list: Review[] }) {
  return (
    <section className="pt-16" id="avis"><h2 className="text-3xl text-vert">Avis clients</h2>
      {list.length ? <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((r, i) => (
        <li key={i} className="surface p-5"><p className="prix text-lg" aria-label={`${r.rating} sur 5`}>{'★'.repeat(r.rating)}<span className="text-sable">{'★'.repeat(5 - r.rating)}</span></p>{r.body && <p className="mt-2">{r.body}</p>}<p className="mt-3 text-sm text-gris">{r.author}, {date(r.created_at, { dateStyle: 'medium' })}</p></li>
      ))}</ul> : <p className="mt-3 text-gris">Pas encore d’avis. Seuls les clients ayant reçu leur commande peuvent en laisser un.</p>}
    </section>
  )
}
