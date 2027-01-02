import { expect, test } from 'vitest'
import { ownerUrl, siteUrl } from '../../lib/db-url'

const DATABASE_URL = 'postgresql://owner:x@ep-a-pooler.neon.tech/neondb?channel_binding=require&sslmode=require'
const env = { DATABASE_URL, DATABASE_URL_UNPOOLED: DATABASE_URL.replace('-pooler', ''), APP_DB_PASSWORD: 'a/b' }
test('le site n’utilise jamais le compte propriétaire fourni par l’hébergeur', () => {
  expect(siteUrl(env)).toBe('postgresql://mh_app:a%2Fb@ep-a-pooler.neon.tech/neondb?sslmode=require')
  expect(() => siteUrl({ ...env, APP_DB_PASSWORD: '' })).toThrow('APP_DB_PASSWORD')
  expect(ownerUrl(env)).toBe('postgresql://owner:x@ep-a.neon.tech/neondb?sslmode=require')
})
test('une adresse déjà limitée reste telle quelle', () => {
  expect(siteUrl({ DATABASE_URL: 'postgres://mh_app:x@localhost/db' })).toBe('postgres://mh_app:x@localhost/db')
})
