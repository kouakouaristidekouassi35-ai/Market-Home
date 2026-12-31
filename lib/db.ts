import postgres, { type TransactionSql } from 'postgres'
import { siteUrl } from './db-url'

const g = globalThis as unknown as { __sql?: postgres.Sql }
/** Connexion au rôle limité. Hors `system`, `staff` ou `forUser`, seules les données publiques sont lisibles. */
export const sql = (g.__sql ??= postgres(siteUrl(), {
  max: Number(process.env.DB_POOL ?? 10),
  idle_timeout: 30,
  prepare: process.env.DB_PREPARE !== 'non', // « non » derrière un pooler transactionnel (Neon, Supabase port 6543)
  onnotice: () => {},
}))

export type Tx = TransactionSql | postgres.Sql
type Scope = 'system' | 'staff' | 'user'

function act<T>(scope: Scope, uid: string | null, fn: (tx: TransactionSql) => Promise<T>) {
  return sql.begin(async (tx) => {
    await tx`select set_config('app.scope', ${scope}, true), set_config('app.uid', ${uid ?? ''}, true)`
    return fn(tx)
  }) as Promise<T>
}
/** Opérations internes : authentification, panier, création de commande, webhooks. */
export const system = <T>(fn: (tx: TransactionSql) => Promise<T>) => act('system', null, fn)
/** Administration, après vérification d'une permission. */
export const staff = <T>(uid: string, fn: (tx: TransactionSql) => Promise<T>) => act('staff', uid, fn)
/** Client, partenaire ou livreur : le Row Level Security limite aux lignes de cette personne. */
export const forUser = <T>(uid: string, fn: (tx: TransactionSql) => Promise<T>) => act('user', uid, fn)

export async function audit(tx: Tx, actor: string | null, action: string, entity: string, id?: string | number, data: object = {}) {
  await tx`insert into audit_log(actor_id, action, entity, entity_id, data)
    values (${actor}, ${action}, ${entity}, ${id == null ? null : String(id)}, ${sql.json(data as never)})`
}
export async function notify(tx: Tx, userId: string, title: string, body: string, href: string) {
  await tx`insert into notifications(user_id, title, body, href) values (${userId}, ${title}, ${body}, ${href})`
}
