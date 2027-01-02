import { ownerUrl } from '../lib/db-url.ts'
import { lienAdmin } from './acces-admin.ts'
import { migrate } from './migrate.ts'
import { repriseDepuis } from './reprise.ts'
import { seedDemo } from './seed-demo.ts'
import { seedReference } from './seed-reference.ts'
import { seedServices } from './seed-services.ts'

// Prépare la base avant la compilation. Rejouable. En paiements réels : structure et données de référence seulement, jamais de démonstration.
const url = ownerUrl(), { APP_DB_PASSWORD, PAYMENT_MODE, REPRISE_URL, ADMIN_LIEN } = process.env
if (!url || !APP_DB_PASSWORD) throw new Error('Base non reliée : DATABASE_URL_UNPOOLED et APP_DB_PASSWORD sont requis')
await migrate(url, APP_DB_PASSWORD)
await seedReference(url)
if (PAYMENT_MODE === 'live') console.log('Paiements réels : aucune donnée de démonstration chargée')
else {
  await seedDemo(url)
  await seedServices(url)
}
if (REPRISE_URL) await repriseDepuis(url, REPRISE_URL)
if (ADMIN_LIEN) await lienAdmin(url, ADMIN_LIEN)
