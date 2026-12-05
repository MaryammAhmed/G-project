import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for the CyberGuard end-to-end suite.
 *
 * The specs in tests-e2e/ assume the Next.js frontend is served on
 * http://localhost:3000, so the webServer block starts `npm run dev`
 * automatically (and reuses an already running server if present).
 */
export default defineConfig({
  testDir: './tests-e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
