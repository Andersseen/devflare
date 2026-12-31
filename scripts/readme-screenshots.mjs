#!/usr/bin/env node
/**
 * Takes the README's screenshots of the running apps with example data, never
 * with an account's own.
 *
 *   pnpm dev:app    → node scripts/readme-screenshots.mjs devflare
 *   pnpm dev:tools  → node scripts/readme-screenshots.mjs devtools
 *   pnpm dev:radar  → node scripts/readme-screenshots.mjs devradar
 *
 * DevRadar reads its local database: fill it first with
 * `node apps/dev-radar-e2e/fixtures/seed.mjs`, and start it with any
 * GITHUB_APP_ID, GITHUB_APP_SLUG and GITHUB_APP_PRIVATE_KEY so that it does not
 * say GitHub is missing. `social` draws the card for links; it needs no app.
 */
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const DAY = 86_400_000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const PROJECTS = [
  ['Online store', 'pages', 'store', 'success', 2],
  ['Booking API', 'worker', 'booking-api', null, 5],
  ['Company blog', 'pages', 'blog', 'success', 9],
  ['Design system', 'pages', 'design-system', 'failure', 20],
  ['Status page', 'worker', 'status', null, 30],
  ['Newsletter', 'pages', 'newsletter', 'success', 52],
];
const projects = PROJECTS.map(([name, type, slug], i) => ({
  id: slug,
  userId: 'u-1',
  name,
  repoUrl: `https://github.com/example/${slug}`,
  createdAt: ago((i + 10) * DAY),
  resources: [
    {
      id: `r-${slug}`,
      projectId: slug,
      provider: 'cloudflare',
      type,
      resourceId: slug,
      resourceName: slug,
      createdAt: ago((i + 10) * DAY),
    },
  ],
}));
const workers = PROJECTS.filter(([, type]) => type === 'worker').map(
  ([, , name, , hours]) => ({
    name,
    createdOn: ago(90 * DAY),
    modifiedOn: ago(hours * 3_600_000),
    domains: [`${name}.example.com`],
  }),
);
const pages = PROJECTS.filter(([, type]) => type === 'pages').map(
  ([, , name, status, hours]) => ({
    name,
    subdomain: `${name}.pages.dev`,
    domains: [`${name}.example.com`],
    productionBranch: 'main',
    createdOn: ago(90 * DAY),
    repo: `example/${name}`,
    gitConnected: true,
    latestDeployment: {
      id: `d-${name}`,
      projectName: name,
      status,
      environment: 'production',
      url: `https://${name}.example.com`,
      branch: 'main',
      commitHash: 'a1b2c3d',
      commitMessage: 'Update content',
      createdOn: ago(hours * 3_600_000),
    },
  }),
);

const DEVFLARE_API = {
  '/api/auth/session': {
    user: { id: 'u-1', email: 'ada@example.com', name: 'Ada', image: null },
  },
  '/api/admin/whoami': { admin: true },
  '/api/v1/cloud/status': {
    admin: true,
    configured: true,
    canConnect: false,
    reason: 'ok',
    connection: {
      kind: 'token',
      accountId: 'example',
      accountName: 'Example account',
      scope: null,
      connectedAt: null,
      expiresAt: null,
      needsReconnect: false,
    },
  },
  '/api/v1/cloud/workers': { workers },
  '/api/v1/cloud/pages': { projects: pages },
  '/api/v1/cloud/storage': {
    d1: { items: [], error: null },
    kv: { items: [], error: null },
  },
  '/api/v1/cloud/buckets': { items: [] },
  '/api/v1/projects': { projects },
  '/api/v1/dashboard': {
    layout: { groups: [], ungroupedIds: [], hiddenIds: [], pinnedIds: [] },
    customized: false,
  },
  '/api/v1/dashboard/identities': { identities: [] },
};

const APPS = {
  devflare: {
    url: 'http://localhost:4200/projects',
    ready: 'Newsletter',
    file: 'screenshot-devflare-projects.png',
    prepare: (page) =>
      page.route('**/api/**', (route) => {
        const body = DEVFLARE_API[new URL(route.request().url()).pathname];
        return route.fulfill({ status: body ? 200 : 404, json: body ?? {} });
      }),
  },
  devtools: {
    url: 'http://localhost:4300/',
    ready: 'Background Remover',
    file: 'screenshot-devtools.png',
  },
  devradar: {
    url: 'http://localhost:4400/',
    ready: 'Overview',
    file: 'screenshot-devradar.png',
    prepare: async (page) => {
      // The owner's session that the E2E seed creates in the local database.
      const { OWNER_SESSION_TOKEN, SESSION_COOKIE } = await import(
        '../apps/dev-radar-e2e/fixtures/constants.ts'
      );
      await page.context().addCookies([
        {
          name: SESSION_COOKIE,
          value: OWNER_SESSION_TOKEN,
          url: 'http://localhost:4400',
        },
      ]);
    },
  },
};

APPS.social = {
  file: 'social-preview.png',
  size: { width: 1280, height: 640 },
  scale: 1,
  html: `<body style="margin:0;height:640px;box-sizing:border-box;padding:88px;background:#0f172a;color:#f8fafc;font-family:Inter,system-ui,sans-serif">
    <div style="display:flex;align-items:center;gap:20px;font-size:40px;font-weight:700"><span style="background:#4f46e5;border-radius:16px;width:68px;height:68px;display:grid;place-items:center;font-size:26px">DF</span>DevFlare</div>
    <h1 style="font-size:72px;line-height:1.1;letter-spacing:-2px;margin:56px 0 28px">Your projects on Cloudflare, on one page.</h1>
    <p style="font-size:29px;line-height:1.45;color:#cbd5e1;margin:0;max-width:1000px">An open source dashboard you host on your own account, with developer tools, a sign-in service and a GitHub monitor.</p>
  </body>`,
};

const app = APPS[process.argv[2]];
if (!app) {
  console.error(`Usage: readme-screenshots.mjs ${Object.keys(APPS).join('|')}`);
  process.exit(1);
}
const browser = await chromium.launch({
  executablePath: process.env['CHROMIUM_PATH'],
});
const page = await browser.newPage({
  viewport: app.size ?? { width: 1400, height: 900 },
  deviceScaleFactor: app.scale ?? 2,
  reducedMotion: 'reduce',
});
await app.prepare?.(page);
if (app.html) {
  await page.setContent(app.html);
} else {
  await page.goto(app.url);
  await page.getByText(app.ready).first().waitFor({ timeout: 60_000 });
}
// Icons and fonts arrive after the text.
await page.waitForTimeout(2000);
const path = fileURLToPath(
  new URL(`../.github/assets/${app.file}`, import.meta.url),
);
await page.screenshot({ path });
await browser.close();
console.log(path);
