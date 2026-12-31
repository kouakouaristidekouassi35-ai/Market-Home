import 'server-only'
import { cache } from 'react'
import { getUser } from './auth'
import { forUser } from './db'

/** Identifiants favoris du client connecté, tous types confondus. */
export const favorites = cache(async () => {
  const u = await getUser()
  if (!u) return new Set<string>()
  const rows = await forUser(u.id, (tx) => tx`select coalesce(product_id, meal_id, restaurant_id) as id from favorites where user_id = ${u.id}`)
  return new Set(rows.map((r) => r.id as string))
})
