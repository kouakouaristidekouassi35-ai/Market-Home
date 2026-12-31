'use client'
import { useState, ViewTransition } from 'react'
import { Photo } from './ui/photo'

export function Gallery({ id, images, name }: { id: string; images: { id: string; alt: string | null; credit: string | null; license: string | null }[]; name: string }) {
  const [i, setI] = useState(0)
  const cur = images[i]
  return (
    <div>
      <div data-photo className="relative aspect-square overflow-hidden rounded-[2.25rem] bg-creme shadow-haut">
        <ViewTransition name={`p-${id}`} share="photo" default="none"><span className="absolute inset-0"><span key={i} className={i ? 'entrer absolute inset-0' : 'absolute inset-0'}><Photo id={cur?.id ?? null} alt={cur?.alt ?? name} sizes="(min-width: 1024px) 46vw, 94vw" priority /></span></span></ViewTransition>
      </div>
      <Credit credit={cur?.credit ?? null} license={cur?.license ?? null} />
      {images.length > 1 && <div className="mt-3 flex gap-2">{images.map((m, n) => <button key={m.id} onClick={() => setI(n)} aria-label={`Photo ${n + 1}`} aria-current={n === i} className="relative h-16 w-16 overflow-hidden rounded-2xl border-2 border-transparent transition active:scale-95 aria-[current=true]:border-jade"><Photo id={m.id} alt="" sizes="64px" /></button>)}</div>}
    </div>
  )
}
export const Credit = ({ credit, license }: { credit: string | null; license: string | null }) => credit ? <p className="mt-2 text-xs text-gris">Photo : {credit}{license && `, ${license}`}</p> : null
