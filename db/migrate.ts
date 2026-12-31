import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import postgres from 'postgres'

// Applique les migrations avec le compte propriétaire, et crée le rôle limité utilisé par le site.
export async function migrate(adminUrl: string, appPassword: string) {
  const sql = postgres(adminUrl, { max: 1, onnotice: () => {} })
  try {
    const pw = appPassword.replaceAll("'", "''")
    const [role] = await sql`select 1 from pg_roles where rolname = 'mh_app'`
    await sql.unsafe(`${role ? 'alter' : 'create'} role mh_app login password '${pw}'`)
    await sql`create table if not exists _migrations (name text primary key, at timestamptz default now())`
    const dir = join(import.meta.dirname, 'migrations')
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      if ((await sql`select 1 from _migrations where name = ${f}`).length) continue
      await sql.begin(async (tx) => {
        await tx.unsafe(readFileSync(join(dir, f), 'utf8'))
        await tx`insert into _migrations(name) values (${f})`
      })
      console.log('✓', f)
    }
  } finally {
    await sql.end()
  }
}

if (process.argv[1]?.endsWith('migrate.ts')) {
  const { DATABASE_ADMIN_URL, APP_DB_PASSWORD } = process.env
  if (!DATABASE_ADMIN_URL || !APP_DB_PASSWORD) throw new Error('DATABASE_ADMIN_URL et APP_DB_PASSWORD sont requis')
  await migrate(DATABASE_ADMIN_URL, APP_DB_PASSWORD)
}
