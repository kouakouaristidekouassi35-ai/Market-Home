import 'server-only'
import qrcode from 'qrcode-generator'
/** Vrai code à scanner, rendu en un seul tracé SVG. */
export function qr(texte: string) {
  const q = qrcode(0, 'M')
  q.addData(texte); q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return { n, d }
}
