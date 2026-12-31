type Env = Record<string, string | undefined>

/** Retire channel_binding, que le client transmettrait au serveur comme un réglage inconnu. */
const clean = (raw: string) => {
  const u = new URL(raw)
  u.searchParams.delete('channel_binding')
  return u
}
/** Compte propriétaire, pour les migrations : le nôtre, sinon la connexion directe fournie par l'hébergeur de la base. */
export const ownerUrl = (env: Env = process.env) => {
  const raw = env.DATABASE_ADMIN_URL || env.DATABASE_URL_UNPOOLED
  return raw ? clean(raw).toString() : ''
}
/** Connexion du site. Un hébergeur comme Neon fournit l'adresse du propriétaire : on y substitue toujours le rôle limité. */
export const siteUrl = (env: Env = process.env) => {
  if (!env.DATABASE_URL) return ''
  if (!env.DATABASE_URL_UNPOOLED) return env.DATABASE_URL
  if (!env.APP_DB_PASSWORD) throw new Error('APP_DB_PASSWORD est requis : le site ne doit pas utiliser le compte propriétaire')
  const u = clean(env.DATABASE_URL)
  u.username = 'mh_app'
  u.password = encodeURIComponent(env.APP_DB_PASSWORD)
  return u.toString()
}
