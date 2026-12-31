import { defineConfig, devices } from '@playwright/test';

// Its own port and its own database, so a `pnpm dev:auth` can keep running.
const baseURL = 'http://localhost:8797';
const STATE = '.wrangler/e2e';

export default defineConfig({
  testDir: './e2e',
  // One Worker with a per-minute limit on sign-in attempts serves every test.
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: process.env['CI'] ? 'list' : 'line',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: [
      `pnpm exec wrangler d1 migrations apply DB --local --persist-to ${STATE}`,
      `pnpm exec wrangler dev --local --port 8797 --inspector-port 9797 --persist-to ${STATE} ` +
        `--var BETTER_AUTH_URL:${baseURL} --var BETTER_AUTH_SECRET:e2e-only-secret-with-32-characters`,
    ].join(' && '),
    url: `${baseURL}/health`,
    timeout: 120_000,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
