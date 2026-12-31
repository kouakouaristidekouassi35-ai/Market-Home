'use client'
import { useState } from 'react'
import { fcfa } from '@/lib/format'

export type Day = { day: string; market: number; food: number }
const S = [['market', 'Market Place', '#2a7d55'], ['food', 'Mark Food', '#d2862a']] as const
const short = (d: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d))
const nice = (n: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(n, 1))); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= n)! }
const k = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M` : n >= 1000 ? `${(n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k` : String(n))

/** Ventes quotidiennes empilées par univers, avec lecture au survol, au clavier et en tableau. */
export function Sales({ days, single }: { days: Day[]; single?: 'market' | 'food' }) {
  const [on, setOn] = useState<number | null>(null)
  const W = 720, H = 240, L = 48, B = 26, T = 10
  const series = S.filter(([key]) => !single || key === single)
  const max = nice(Math.max(...days.map((d) => series.reduce((n, [key]) => n + d[key], 0)), 1000))
  const step = (W - L) / days.length, bw = Math.min(24, step * 0.7), y = (v: number) => T + (H - T - B) * (1 - v / max)
  const every = Math.ceil(days.length / 6), cur = on == null ? null : days[on]
  return (
    <figure>
      {series.length > 1 && <figcaption className="mb-3 flex gap-5 text-sm">{series.map(([key, l, c]) => <span key={key} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: c }} />{l}</span>)}</figcaption>}
      <div className="relative" onMouseLeave={() => setOn(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ventes par jour, détail dans le tableau ci-dessous">
          {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="#e4d8c3" /><text x={L - 8} y={y(max * f) + 4} textAnchor="end" fontSize="12" fill="#5f5c55">{k(max * f)}</text></g>)}
          {days.map((d, i) => {
            const x = L + step * i + (step - bw) / 2, stack = series.map(([key, , c], n) => ({ c, v: d[key], from: series.slice(0, n).reduce((a, [p]) => a + d[p], 0) })).filter((s) => s.v)
            return (
              <g key={d.day} opacity={on == null || on === i ? 1 : 0.45}>
                {stack.map((s, n) => { const top = y(s.from + s.v), h = Math.max(1, y(s.from) - top - (n ? 2 : 0)), r = n === stack.length - 1 ? Math.min(4, h, bw / 2) : 0; return <path key={n} fill={s.c} d={`M${x} ${top + h}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bw - r}Q${x + bw} ${top} ${x + bw} ${top + r}V${top + h}Z`} /> })}
                {i % every === 0 && <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="12" fill="#5f5c55">{short(d.day)}</text>}
                <rect x={L + step * i} y={0} width={step} height={H - B} fill="transparent" onMouseEnter={() => setOn(i)} onClick={() => setOn(i)} />
              </g>
            )
          })}
        </svg>
        {cur && <div className="verre pointer-events-none absolute top-0 z-10 w-max -translate-x-1/2 rounded-xl p-3 text-sm shadow-pose" style={{ left: `clamp(5.5rem, ${((L + step * (on! + 0.5)) / W) * 100}%, calc(100% - 5.5rem))` }}><b>{short(cur.day)}</b>{series.map(([key, l, c]) => <p key={key} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l} <span className="prix ml-auto pl-3">{fcfa(cur[key])}</span></p>)}</div>}
      </div>
      <details className="mt-2 text-sm"><summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Voir en tableau</summary><table className="w-full"><thead><tr className="text-left text-gris"><th>Jour</th>{series.map(([key, l]) => <th key={key} className="text-right">{l}</th>)}</tr></thead><tbody>{days.filter((d) => series.some(([key]) => d[key])).map((d) => <tr key={d.day} className="border-t border-sable/60"><td className="py-1.5">{short(d.day)}</td>{series.map(([key]) => <td key={key} className="prix text-right">{fcfa(d[key])}</td>)}</tr>)}</tbody></table></details>
    </figure>
  )
}
