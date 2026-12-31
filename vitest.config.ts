import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)), 'server-only': fileURLToPath(new URL('./tests/vide.ts', import.meta.url)) } },
  test: { include: ['tests/integration/**/*.test.ts'], globalSetup: './tests/integration/base.ts', setupFiles: './tests/integration/env.ts', testTimeout: 20000,
    fileParallelism: false } // une seule base : un fichier annulerait les commandes en retard d'un autre,
})
