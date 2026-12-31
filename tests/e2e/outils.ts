import { expect, type Page } from '@playwright/test'
import { STAFF } from '../db'
/** L'introduction ne joue qu'une fois par visite : on la saute dans les tests. */
export const quiet = (page: Page) => page.addInitScript(() => { try { localStorage.setItem('mh_intro', '1') } catch { /* sans stockage */ } })
export async function signup(page: Page, name: string, phone: string) {
  await page.goto('/inscription')
  await page.getByLabel('Nom complet').fill(name)
  await page.getByLabel('Téléphone').fill(phone)
  await page.getByLabel('Mot de passe').fill('motdepasse1')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page).not.toHaveURL(/inscription/)
}
export async function login(page: Page, id = STAFF.email, pw = STAFF.password) {
  await page.goto('/connexion')
  await page.locator('input[name=id]').fill(id)
  await page.locator('input[name=password]').fill(pw)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).not.toHaveURL(/connexion/)
}
