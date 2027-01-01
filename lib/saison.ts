/** Décor de saison. Tout se calcule à partir de la date d'Abidjan (UTC+0) : rien à changer d'une année à l'autre. */
export type Orn = 'etoile' | 'boule' | 'ampoule' | 'coeur' | 'fleur' | 'lanterne' | 'croissant' | 'oeuf' | 'fanion' | 'crayon' | 'avion' | 'flocon' | 'confetti' | 'petale' | 'feu'
export type Saison = { nom: string; timbre: [string, string]; teintes: [string, string, string]; guirlande: Orn[]; pluie: Orn[] }

export const SAISONS = {
  'nouvel-an': { nom: 'Nouvel An', timbre: ['Bonne année', '{annee}'], teintes: ['#ffd66b', '#ff8a3d', '#7dffc4'], guirlande: ['boule', 'etoile', 'boule'], pluie: ['confetti', 'feu', 'etoile', 'confetti'] },
  'saint-valentin': { nom: 'Saint-Valentin', timbre: ['Avec amour', '14 février'], teintes: ['#ff6b81', '#ffc2cc', '#ffd66b'], guirlande: ['coeur'], pluie: ['coeur', 'petale'] },
  femmes: { nom: 'Journée des droits des femmes', timbre: ['À vous toutes', '8 mars'], teintes: ['#c58bff', '#ffd66b', '#ff9ec4'], guirlande: ['fleur'], pluie: ['petale', 'fleur'] },
  ramadan: { nom: 'Ramadan', timbre: ['Bon', 'Ramadan'], teintes: ['#ffd66b', '#7dffc4', '#fff3cf'], guirlande: ['lanterne', 'etoile', 'croissant', 'etoile'], pluie: ['etoile'] },
  aid: { nom: 'Aïd el-Fitr', timbre: ['Bonne fête', 'de l’Aïd'], teintes: ['#ffd66b', '#7dffc4', '#ff8a3d'], guirlande: ['croissant', 'etoile', 'lanterne'], pluie: ['confetti', 'etoile'] },
  paques: { nom: 'Pâques', timbre: ['Joyeuses', 'Pâques'], teintes: ['#ffd66b', '#ff9ec4', '#8fe0ff'], guirlande: ['oeuf'], pluie: ['petale', 'oeuf', 'petale'] },
  travail: { nom: 'Fête du Travail', timbre: ['Bonne fête', 'du Travail'], teintes: ['#ff8a3d', '#ffffff', '#2fcf8a'], guirlande: ['fanion'], pluie: ['confetti', 'fleur', 'confetti'] },
  tabaski: { nom: 'Tabaski', timbre: ['Bonne fête', 'de Tabaski'], teintes: ['#ffd66b', '#2fcf8a', '#fff3cf'], guirlande: ['lanterne', 'croissant', 'etoile'], pluie: ['etoile', 'confetti'] },
  meres: { nom: 'Fête des Mères', timbre: ['Bonne fête', 'maman'], teintes: ['#ff9ec4', '#ffd66b', '#ff6b81'], guirlande: ['fleur', 'coeur'], pluie: ['petale', 'coeur', 'petale'] },
  independance: { nom: 'Fête de l’Indépendance', timbre: ['Bonne fête', '7 août'], teintes: ['#ff8a3d', '#ffffff', '#2fcf8a'], guirlande: ['fanion'], pluie: ['confetti', 'confetti', 'etoile'] },
  rentree: { nom: 'Rentrée', timbre: ['Bonne', 'rentrée'], teintes: ['#ffd66b', '#8fe0ff', '#ff8a3d'], guirlande: ['crayon', 'etoile'], pluie: ['avion', 'etoile'] },
  noel: { nom: 'Noël', timbre: ['Joyeux', 'Noël'], teintes: ['#ff5a4d', '#ffd66b', '#7dffc4'], guirlande: ['ampoule', 'ampoule', 'boule'], pluie: ['flocon'] },
} satisfies Record<string, Saison>
export type CleSaison = keyof typeof SAISONS

const JOUR = 864e5
const jour = (a: number, m: number, j: number) => Date.UTC(a, m - 1, j)
/** Dimanche de Pâques, calendrier grégorien (algorithme de Meeus). */
export function paques(a: number) {
  const c = Math.floor(a / 100), n = a % 19, k = Math.floor((c - 17) / 25)
  let i = (c - Math.floor(c / 4) - Math.floor((c - k) / 3) + 19 * n + 15) % 30
  i -= Math.floor(i / 28) * (1 - Math.floor(29 / (i + 1)) * Math.floor((21 - n) / 11))
  const l = i - ((a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7), m = 3 + Math.floor((l + 40) / 44)
  return jour(a, m, l + 28 - 31 * Math.floor(m / 4))
}
/** Dernier dimanche de mai, repoussé au premier dimanche de juin s'il tombe à la Pentecôte. */
export function fetesMeres(a: number) {
  const fin = new Date(jour(a, 5, 31)), d = fin.getTime() - fin.getUTCDay() * JOUR
  return d === paques(a) + 49 * JOUR ? d + 7 * JOUR : d
}
const HEGIRE = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' })
/** Jour et mois du calendrier musulman calculé. L'observation de la lune peut décaler la fête d'un jour : les périodes sont assez larges pour l'absorber. */
const hegire = (t: number) => { const p = HEGIRE.formatToParts(t), n = (k: string) => Number(p.find((x) => x.type === k)?.value); return { j: n('day'), m: n('month') } }

/** La fête du moment. Quand deux périodes se croisent, la première de la liste l'emporte. */
export function saisonDu(date: Date): CleSaison | null {
  const a = date.getUTCFullYear(), t = jour(a, date.getUTCMonth() + 1, date.getUTCDate()), h = hegire(t), p = paques(a), m = fetesMeres(a)
  const entre = (x: number, y: number) => t >= x && t <= y
  const regles: [CleSaison, boolean][] = [
    // Certaines années, l'Aïd tombe pendant Noël, le Nouvel An ou une autre fête : ses deux jours passent alors devant, sauf le 25 décembre et le 1er janvier
    ['noel', t === jour(a, 12, 25)], ['nouvel-an', t === jour(a, 1, 1)], ['aid', h.m === 10 && h.j <= 2], ['tabaski', h.m === 12 && (h.j === 10 || h.j === 11)],
    ['nouvel-an', entre(jour(a, 12, 27), jour(a, 12, 31)) || entre(jour(a, 1, 1), jour(a, 1, 7))],
    ['noel', entre(jour(a, 12, 1), jour(a, 12, 26))],
    ['aid', (h.m === 9 && h.j >= 29) || (h.m === 10 && h.j <= 4)],
    ['tabaski', h.m === 12 && h.j >= 5 && h.j <= 13],
    ['paques', entre(p - 7 * JOUR, p + JOUR)],
    ['travail', entre(jour(a, 4, 27), jour(a, 5, 2))],
    ['independance', entre(jour(a, 8, 1), jour(a, 8, 8))],
    ['meres', entre(m - 6 * JOUR, m)],
    ['saint-valentin', entre(jour(a, 2, 10), jour(a, 2, 14))],
    ['femmes', entre(jour(a, 3, 6), jour(a, 3, 8))],
    ['ramadan', h.m === 9],
    ['rentree', entre(jour(a, 9, 5), jour(a, 9, 20))],
  ]
  return regles.find((r) => r[1])?.[0] ?? null
}
/** Réglage de l'administration : « auto » suit le calendrier, « aucun » retire le décor, le nom d'une fête la force. */
export function choisirSaison(reglage: string | undefined, date = new Date()): (Saison & { cle: CleSaison }) | null {
  const r = (reglage ?? 'auto').trim().toLowerCase()
  if (r === 'aucun' || r === 'aucune' || r === 'non') return null
  const cle = Object.hasOwn(SAISONS, r) ? (r as CleSaison) : saisonDu(date)
  if (!cle) return null
  const s: Saison = SAISONS[cle], annee = date.getUTCMonth() === 11 ? date.getUTCFullYear() + 1 : date.getUTCFullYear()
  return { ...s, cle, timbre: s.timbre.map((x) => x.replace('{annee}', String(annee))) as [string, string] }
}
