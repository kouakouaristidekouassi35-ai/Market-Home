import { expect, test, vi } from 'vitest'
import { getRow, listRows, refOptions, type Actor } from '@/lib/manage'
import { RESOURCES } from '@/lib/resources'
import { sql, system } from '@/lib/db'
vi.setConfig({ testTimeout: 10000 })
const admin = { partnerId: null, user: { id: null } } as unknown as Actor
/** Chaque écran de gestion : liste, recherche, filtres, tri, fiche et listes de choix s'exécutent. */
test.each(Object.values(RESOURCES).map((r) => [r.key, r] as const))('écran %s', async (_, r) => {
  const [{ id: house }] = await sql`select id from partners where is_house`
  for (const a of [admin, ...(r.partner ? [{ ...admin, partnerId: house } as Actor] : [])]) await system(async (tx) => {
    const all = await listRows(tx, r, a)
    if (r.search) await listRows(tx, r, a, { q: "l'été" })
    for (const f of r.filters ?? []) await listRows(tx, r, a, { filters: { [f.name]: f.options![0][0] } })
    if (all.rows[0]) expect(await getRow(tx, r, a, all.rows[0]._id as string)).toBeTruthy()
    for (const f of r.fields) if (f.type === 'ref') expect(Array.isArray(await refOptions(tx, f, a))).toBe(true)
  })
})
