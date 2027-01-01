'use client'
import { useState } from 'react'

/** Carte à scanner : le code ouvre le site, le toucher ouvre le partage du téléphone. */
export function Partage({ url, code }: { url: string; code: { n: number; d: string } }) {
  const [fait, setFait] = useState(false)
  return (
    <button type="button" className="atout atout-clair" onClick={async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Market Home', url })
        else { await navigator.clipboard.writeText(url); setFait(true); setTimeout(() => setFait(false), 2200) }
      } catch { /* partage refermé par la personne */ }
    }}>
      <span className="min-w-0"><b>Partager</b><span aria-live="polite">{fait ? 'Lien copié' : 'Scannez ou touchez'}</span></span>
      <svg viewBox={`0 0 ${code.n} ${code.n}`} shapeRendering="crispEdges" role="img" aria-label="Code à scanner pour ouvrir Market Home" className="qr"><path d={code.d} fill="#15211b" /></svg>
    </button>
  )
}
