import { expect, test } from 'vitest'
import { safeNext } from '../../lib/safe-next'

test('la page suivante reste toujours sur le site', () => {
  for (const v of ['//mal.com', '/\\mal.com', '/\t/mal.com', '/\n/mal.com', '/./\\mal.com', '/.//mal.com', 'https://mal.com', 'javascript:alert(1)', '', null, ['/x']]) expect(safeNext(v), String(v)).toBe('/compte')
  expect(safeNext('/commander?x=1#a')).toBe('/commander?x=1#a')
  expect(safeNext('/recherche?q=a%20b')).toBe('/recherche?q=a%20b')
})
