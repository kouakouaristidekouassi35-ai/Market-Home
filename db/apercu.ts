import { ownerUrl } from '../lib/db-url.ts'
import { migrate } from './migrate.ts'
import { seedDemo } from './seed-demo.ts'
import { seedReference } from './seed-reference.ts'
import { seedServices } from './seed-services.ts'

// Prépare la base d'un aperçu avant sa compilation. Rejouable. Jamais avec de vrais paiements.
const url = ownerUrl(), { APP_DB_PASSWORD, PAYMENT_MODE } = process.env
if (PAYMENT_MODE === 'live') throw new Error('Le catalogue de démonstration ne se charge pas sur un site en paiements réels')
if (!url || !APP_DB_PASSWORD) throw new Error('Base non reliée : DATABASE_URL_UNPOOLED et APP_DB_PASSWORD sont requis')
await migrate(url, APP_DB_PASSWORD)
await seedReference(url)
await seedDemo(url)
await seedServices(url)
