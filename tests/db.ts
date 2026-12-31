import postgres from 'postgres'
import { migrate } from '../db/migrate.ts'
import { seedDemo } from '../db/seed-demo.ts'
import { seedServices } from '../db/seed-services.ts'
import { seedReference } from '../db/seed-reference.ts'

try { process.loadEnvFile('.env.local') } catch { /* variables fournies par l'environnement */ }
const admin = process.env.TEST_DATABASE_ADMIN_URL ?? process.env.DATABASE_ADMIN_URL!.replace(/\/market_home(\?|$)/, '/market_home_test$1')
if (!new URL(admin).pathname.endsWith('_test')) throw new Error('La base de test doit se terminer par _test')
export const ADMIN_URL = admin
export const PASSWORD = process.env.APP_DB_PASSWORD ?? 'test'
const u = new URL(admin); u.username = 'mh_app'; u.password = PASSWORD
export const APP_URL = u.href
export const STAFF = { email: 'admin@test.local', password: 'motdepasse-test' }
export const TEST_ENV = { DATABASE_URL: APP_URL, DATABASE_ADMIN_URL: admin, PAYMENT_MODE: 'sandbox', SANDBOX_WEBHOOK_SECRET: 'secret-de-test', CRON_SECRET: 'cron-de-test', WAVE_API_KEY: '', WAVE_WEBHOOK_SECRET: 'wave-de-test', CINETPAY_API_KEY: '', ADMIN_EMAIL: STAFF.email, ADMIN_PASSWORD: STAFF.password }

/** Repart d'une base vide, avec des restaurants ouverts en permanence. */
export async function reset() {
  const sql = postgres(admin, { max: 1, onnotice: () => {} })
  await sql`drop schema public cascade`
  await sql`create schema public`
  await sql.end()
  Object.assign(process.env, TEST_ENV)
  await migrate(admin, PASSWORD)
  await seedReference(admin)
  await seedDemo(admin)
  await seedServices(admin)
  const s = postgres(admin, { max: 1 })
  await s`delete from restaurant_hours`
  await s`insert into restaurant_hours(restaurant_id, weekday, opens, closes) select r.id, d, '00:00', '23:59:59' from restaurants r, generate_series(0, 6) d`
  await s.end()
}
