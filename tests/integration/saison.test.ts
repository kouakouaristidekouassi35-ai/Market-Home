import { expect, test } from 'vitest'
import { SAISONS, choisirSaison, fetesMeres, paques, saisonDu } from '@/lib/saison'

const iso = (t: number) => new Date(t).toISOString().slice(0, 10), le = (d: string) => saisonDu(new Date(`${d}T12:00:00Z`))
test('dates mobiles connues', () => {
  expect([2024, 2025, 2026, 2027, 2028, 2038].map((a) => iso(paques(a)))).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2038-04-25'])
  // 2026 : 31 mai. 2023 et 2020 : la Pentecôte tombait le dernier dimanche de mai
  expect([2020, 2023, 2026, 2027].map((a) => iso(fetesMeres(a)))).toEqual(['2020-06-07', '2023-06-04', '2026-05-31', '2027-05-30'])
})
test('chaque fête arrive et repart à sa date', () => {
  const attendu: [string, string | null][] = [
    ['2027-01-01', 'nouvel-an'], ['2027-01-07', 'nouvel-an'], ['2027-01-08', null], ['2027-02-09', 'ramadan'], ['2027-02-14', 'saint-valentin'], ['2027-02-15', 'ramadan'], ['2027-03-10', 'aid'], ['2027-03-20', null],
    ['2027-03-28', 'paques'], ['2027-03-29', 'paques'], ['2027-03-30', null], ['2027-05-01', 'travail'], ['2027-05-16', 'tabaski'], ['2027-05-30', 'meres'], ['2027-06-15', null], ['2027-08-07', 'independance'],
    ['2027-09-10', 'rentree'], ['2027-11-10', null], ['2027-12-25', 'noel'], ['2027-12-26', 'noel'], ['2027-12-27', 'nouvel-an'], ['2026-03-20', 'aid'], ['2026-05-27', 'tabaski'], ['2028-04-16', 'paques'],
  ]
  for (const [d, s] of attendu) expect([d, le(d)]).toEqual([d, s])
})
test('sur dix ans, aucune fête n’est oubliée', () => {
  for (let a = 2027; a < 2037; a++) {
    const vues = new Set<string | null>()
    for (let t = Date.UTC(a, 0, 1); t < Date.UTC(a + 1, 0, 1); t += 864e5) vues.add(saisonDu(new Date(t)))
    // Saint-Valentin et 8 mars peuvent être couverts par l'Aïd, qui a la priorité
    for (const k of Object.keys(SAISONS)) if (!['saint-valentin', 'femmes'].includes(k)) expect(vues.has(k), `${k} ${a}`).toBe(true)
  }
})
test('réglage de l’administration', () => {
  const d = new Date('2027-01-01T00:00:00Z')
  expect(choisirSaison('auto', d)?.timbre).toEqual(['Bonne année', '2027'])
  expect(choisirSaison(undefined, new Date('2026-12-30T00:00:00Z'))?.timbre[1]).toBe('2027')
  expect(choisirSaison('aucun', d)).toBeNull()
  expect(choisirSaison(' Noel ', d)?.cle).toBe('noel')
  expect(choisirSaison('constructor', d)?.cle).toBe('nouvel-an')
})
