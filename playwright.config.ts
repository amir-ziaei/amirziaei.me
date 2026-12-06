import { defineConfig, devices } from '@playwright/test'

// Browser tests for what only a real browser shows: hydration, client-side
// navigation, and the development-only Draft badge. Expects `npm run build`
// to have run (the production project serves `build/`).
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'] },
  projects: [
    {
      name: 'production',
      testMatch: 'production.spec.ts',
      use: { baseURL: 'http://localhost:4173' },
    },
    {
      name: 'development',
      testMatch: 'development.spec.ts',
      use: { baseURL: 'http://localhost:5174' },
    },
  ],
  webServer: [
    {
      command: 'vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173/blog',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'react-router dev --port 5174 --strictPort',
      env: { ARTICLES_ROOT: 'test/fixtures/articles' },
      url: 'http://localhost:5174/blog',
      reuseExistingServer: !process.env.CI,
    },
  ],
})
