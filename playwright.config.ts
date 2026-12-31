import { defineConfig, devices } from '@playwright/test'
import { TEST_ENV } from './tests/db'
const PORT = 3100
export default defineConfig({
  testDir: 'tests/e2e', globalSetup: './tests/integration/base.ts', fullyParallel: true, workers: 3, timeout: 60000, reporter: 'line',
  use: { baseURL: `http://localhost:${PORT}`, actionTimeout: 8000, trace: 'retain-on-failure', locale: 'fr-FR', launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {} },
  projects: [
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testMatch: /pages/ },
  ],
  webServer: { command: `npx next start -p ${PORT}`, url: `http://localhost:${PORT}/icon.svg`, env: { ...TEST_ENV, SITE_URL: `http://localhost:${PORT}` }, reuseExistingServer: false },
})
