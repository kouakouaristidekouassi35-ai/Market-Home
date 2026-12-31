import { expect, test } from '@playwright/test'
import { login, quiet, signup } from './outils'

test('demande de devis : le client écrit, l’équipe répond, le client voit la réponse sans la note interne', async ({ browser }) => {
  test.setTimeout(90000)
  const open = async () => { const p = await (await browser.newContext()).newPage(); await quiet(p); return p }
  const [client, admin, autre] = await Promise.all([open(), open(), open()])
  await signup(client, 'Awa Projet', '0103030303')
  await client.goto('/services'); await client.locator('main a[href="/services/site-vitrine"]').first().click()
  await expect(client).toHaveURL(/site-vitrine$/, { timeout: 15000 })
  await client.getByRole('link', { name: 'Demander un devis' }).first().click()
  await expect(client.locator('select[name=service]')).not.toHaveValue('')
  await client.locator('input[name=name]').fill('Awa Projet')
  await client.locator('input[name=phone]').fill('0103030303')
  await client.locator('textarea[name=message]').fill('Un site pour présenter mon salon de coiffure à Yopougon.')
  await client.getByRole('button', { name: 'Envoyer ma demande' }).click()
  await expect(client.getByText(/Demande n° \d+ enregistrée/)).toBeVisible()
  await login(admin); await admin.goto('/admin/gerer/demandes')
  await admin.getByRole('link', { name: 'Modifier' }).first().click()
  await admin.locator('textarea[name=reply]').fill('Bonjour Awa, voici notre proposition.')
  await admin.locator('textarea[name=admin_note]').fill('note-interne-secrete')
  await admin.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(admin.getByText(/enregistré/i).first()).toBeVisible()
  await client.goto('/compte/demandes')
  await expect(client.getByText('voici notre proposition')).toBeVisible()
  expect(await client.content()).not.toContain('note-interne-secrete')
  await signup(autre, 'Autre Client', '0104040404'); await autre.goto('/compte/demandes')
  await expect(autre.getByText('voici notre proposition')).toHaveCount(0)
})
