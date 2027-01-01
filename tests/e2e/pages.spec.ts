import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { login, quiet } from './outils'

const PUBLIC = ['/', '/supermarket', '/food', '/food/restaurants', '/boutiques', '/services', '/services/devis', '/promotions', '/recherche?q=riz', '/devenir-partenaire', '/connexion', '/inscription', '/panier', '/credits', '/infos/conditions-generales', '/infos/confidentialite']
async function check(page: Page, path: string) {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  const r = await page.goto(path, { waitUntil: 'networkidle' })
  expect(r!.status(), path).toBe(200)
  // Fait défiler pour déclencher les apparitions, puis attend la fin des animations
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 25)) } scrollTo(0, 0) })
  await page.waitForTimeout(1200)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `débordement ${path}`).toBeLessThanOrEqual(0)
  // Sur fond nuit, l'en-tête est transparent : axe lit la couleur du corps de page, pas celle de la bannière dessous
  const axe = new AxeBuilder({ page })
  if (await page.locator('main [data-ton=nuit]').count()) axe.exclude('.entete')
  const { violations } = await axe.withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`), path).toEqual([])
  expect(errors, path).toEqual([])
}
for (const p of PUBLIC) test(`page ${p}`, async ({ page }) => { await quiet(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await check(page, p) })

test('fiches produit, plat et restaurant', async ({ page }) => {
  await quiet(page); await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [list, prefix] of [['/supermarket', '/supermarket/'], ['/food', '/food/plats/'], ['/food/restaurants', '/food/restaurants/'], ['/boutiques', '/boutiques/'], ['/services', '/services/']]) {
    await page.goto(list)
    await check(page, (await page.locator(`main a[href^="${prefix}"]:not([href="/services/devis"])`).first().getAttribute('href'))!)
  }
})
test('aucun lien mort', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'ordinateur'); test.setTimeout(120000)
  await quiet(page)
  const seen = new Set(['/']), queue = ['/'], bad: string[] = []
  const visit = async (path: string) => {
    const r = await request.get(path)
    if (r.status() >= 400) { bad.push(`${r.status()} ${path}`); return }
    if (!r.headers()['content-type']?.includes('html')) return
    for (const m of (await r.text()).matchAll(/href="(\/[^"#]*)/g)) { const h = m[1].replaceAll('&amp;', '&'); if (!h.startsWith('/_next') && !seen.has(h) && seen.size < 400) { seen.add(h); queue.push(h) } }
  }
  while (queue.length) await Promise.all(queue.splice(0, 12).map(visit))
  expect(seen.size).toBeGreaterThan(80)
  expect(bad).toEqual([])
})
test('trois univers, chacun sa navigation, et aucune barre basse sur l’accueil', async ({ page }, info) => {
  await quiet(page); await page.goto('/')
  const barre = page.getByRole('navigation', { name: /^Rapide/ })
  await expect(barre).toHaveCount(0)
  for (const [k, nom, url, lien] of [['market', /rayons$/, '/supermarket', 'Boutiques'], ['food', 'Mark Food', '/food', 'Restaurants'], ['service', 'Service', '/services', 'Devis']]) {
    await page.goto('/')
    await expect(page.getByRole('main').getByRole('link', { name: nom, exact: true })).toBeVisible()
    await page.locator(`main a[data-univers="${k}"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`${url}$`), { timeout: 15000 })
    if (info.project.name === 'telephone') await expect(barre.getByRole('link', { name: lien })).toBeVisible()
  }
})
test('accueil : la recherche mène aux résultats, chaque rayon à sa page', async ({ page }) => {
  await quiet(page); await page.goto('/')
  const champ = page.getByRole('search').getByRole('searchbox')
  await champ.fill('riz'); await champ.press('Enter')
  await expect(page).toHaveURL(/\/recherche\?q=riz$/, { timeout: 15000 })
  await page.goto('/')
  await expect(page.locator('.rayon a')).toHaveCount(8)
  await page.getByRole('link', { name: 'Fruits', exact: true }).click()
  await expect(page).toHaveURL(/supermarket\?cat=fruits$/, { timeout: 15000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Fruits' })).toBeVisible()
})
test('page inconnue', async ({ page }) => { const r = await page.goto('/nexiste-pas'); expect(r!.status()).toBe(404); await expect(page.getByRole('heading').first()).toBeVisible() })
test('administration : chaque écran', async ({ page }) => {
  test.setTimeout(150000)
  await page.emulateMedia({ reducedMotion: 'reduce' }); await login(page)
  const paths = await page.locator('nav a[href^="/admin"]').evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute('href')!))])
  expect(paths.length).toBeGreaterThan(18)
  for (const p of paths) await check(page, p)
  for (const r of ['produits', 'plats', 'restaurants', 'partenaires', 'villes', 'promotions']) {
    await page.goto(`/admin/gerer/${r}`)
    await check(page, (await page.getByRole('link', { name: 'Modifier' }).first().getAttribute('href'))!)
  }
})
