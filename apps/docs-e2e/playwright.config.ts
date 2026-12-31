import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

/** The built site, because search exists only after a build. */
export default defineConfig({
  ...nxE2EPreset(__filename, { testDir: './src' }),
  use: { baseURL: 'http://localhost:4501', trace: 'on-first-retry' },
  webServer: {
    command: 'pnpm exec nx run docs:build && node apps/docs-e2e/serve.mjs',
    url: 'http://localhost:4501',
    reuseExistingServer: !process.env['CI'],
    timeout: 180_000,
    cwd: workspaceRoot,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
