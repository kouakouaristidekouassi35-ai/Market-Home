'use client'
export default function Err({ reset }: { reset: () => void }) {
  return <div className="page grid justify-items-center gap-4 pt-40 text-center"><h1 className="text-3xl text-vert">Un incident est survenu.</h1><p className="text-gris">Votre panier est conservé. Réessayez dans un instant.</p><button className="btn" onClick={reset}>Réessayer</button></div>
}
