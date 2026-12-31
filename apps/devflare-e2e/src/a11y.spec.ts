import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page, type Route } from '@playwright/test';
import { WIDTHS, clippedElements } from '@org/e2e';

/**
 * Every page, at desktop and phone width, in light and dark: no WCAG A/AA
 * violation axe can detect, one <h1>, and a title of its own. The APIs are
 * answered here with one resource of each kind so the pages have content.
 */

const NOW = new Date().toISOString();
const DEPLOYMENT = {
  id: 'abcdef12-0000',
  shortId: 'abcdef12',
  url: 'https://abcdef12.shop-web.pages.dev',
  environment: 'production',
  createdOn: NOW,
  trigger: 'github:push',
  status: 'success',
  stage: 'deploy',
  branch: 'main',
  commit: 'abcdef1234',
  commitMessage: 'A commit',
};
const SHOP = {
  name: 'shop-web',
  subdomain: 'shop-web.pages.dev',
  domains: ['shop-web.pages.dev', 'shop.example.com'],
  productionBranch: 'main',
  createdOn: NOW,
  repo: 'owner/shop',
  gitConnected: true,
  latestDeployment: DEPLOYMENT,
};
const worker = (name: string) => ({
  name,
  createdOn: NOW,
  modifiedOn: NOW,
  domains: [`${name}.example.com`],
});

const RESPONSES: Record<string, unknown> = {
  '/api/auth/session': {
    user: { id: 'u', email: 'o@example.com', name: 'Owner', image: null },
  },
  '/api/admin/whoami': { admin: true },
  '/api/v1/cloud/status': {
    admin: true,
    configured: true,
    canConnect: true,
    reason: 'ok',
    connection: {
      kind: 'token',
      accountId: 'acc',
      accountName: 'Test account',
      scope: null,
      connectedAt: null,
      expiresAt: null,
      needsReconnect: false,
    },
  },
  '/api/v1/cloud/workers': {
    workers: [worker('shop-api'), worker('other-api'), worker('other-cron')],
  },
  '/api/v1/cloud/workers/shop-api': {
    worker: worker('shop-api'),
    versions: [],
    deployments: [],
  },
  '/api/v1/cloud/pages': { projects: [SHOP] },
  '/api/v1/cloud/pages/shop-web': { project: SHOP, deployments: [DEPLOYMENT] },
  '/api/v1/cloud/storage': {
    d1: {
      items: [
        {
          id: 'd1',
          name: 'shop-db',
          createdAt: NOW,
          sizeBytes: 4096,
          tables: 3,
        },
      ],
      error: null,
    },
    kv: { items: [{ id: 'kv', name: 'shop-cache' }], error: null },
  },
  '/api/v1/cloud/buckets': {
    items: [{ name: 'shop-files', createdAt: NOW, location: 'WEUR' }],
  },
  '/api/v1/dashboard': {
    layout: { groups: [], ungroupedIds: [], hiddenIds: [], pinnedIds: [] },
    customized: false,
  },
  '/api/v1/dashboard/identities': {
    identities: [
      { slug: 'other', name: 'Other', aliases: ['other'], domains: [] },
    ],
  },
  '/api/v1/projects': {
    projects: [
      {
        id: 'p-shop',
        userId: 'u',
        name: 'Shop',
        repoUrl: 'https://github.com/owner/shop',
        createdAt: NOW,
        resources: [
          ['pages', 'shop-web'],
          ['worker', 'shop-api'],
          ['r2', 'gone'],
        ].map(([type, resourceId]) => ({
          id: `l-${resourceId}`,
          projectId: 'p-shop',
          provider: 'cloudflare',
          type,
          resourceId,
          resourceName: resourceId,
          createdAt: NOW,
        })),
      },
    ],
  },
};

const PAGES: { path: string; title: RegExp; signedOut?: boolean }[] = [
  { path: '/', title: /^Projects · DevFlare$/ },
  { path: '/import', title: /^Import projects · DevFlare$/ },
  { path: '/projects/shop', title: /^Shop · DevFlare$/ },
  { path: '/projects/other', title: /^Other · DevFlare$/ },
  { path: '/cloud', title: /^Cloud · DevFlare$/ },
  { path: '/cloud/workers/shop-api', title: /^shop-api · DevFlare$/ },
  { path: '/cloud/pages/shop-web', title: /^shop-web · DevFlare$/ },
  { path: '/cloud/buckets', title: /^Buckets · DevFlare$/ },
  { path: '/cloud/buckets/shop-files', title: /^shop-files · DevFlare$/ },
  { path: '/cloud/storage', title: /^Storage · DevFlare$/ },
  { path: '/settings', title: /^Settings · DevFlare$/ },
  { path: '/login', title: /^Sign in · DevFlare$/, signedOut: true },
  { path: '/dev-auth-sdk', title: /^DevAuth SDK · DevFlare$/ },
  { path: '/no/such/page', title: /^Page not found · DevFlare$/ },
];

async function mockApis(page: Page, signedOut = false) {
  await page.route('**/api/**', (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    const body =
      signedOut && path === '/api/auth/session'
        ? { user: null }
        : RESPONSES[path];
    return route.fulfill({
      status: body ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(body ?? { statusMessage: 'Not mocked' }),
    });
  });
}

async function violations(page: Page) {
  // Colours change with a transition; axe must measure where they end up.
  // The sign-in widget has its own shadow root, which page styles do not reach.
  const unnamed = await page.evaluate(() => {
    const css = '*, ::before, ::after { transition: none !important }';
    const roots = [
      document.head,
      ...[...document.querySelectorAll('*')].flatMap((e) => e.shadowRoot ?? []),
    ];
    for (const root of roots) {
      const style = document.createElement('style');
      style.textContent = css;
      root.append(style);
    }
    // axe accepts a placeholder as a name; a field needs a real label.
    return [
      ...document.querySelectorAll<HTMLInputElement>(
        'input:not([type=hidden]):not(.hidden), textarea, select, [role=switch]',
      ),
    ]
      .filter(
        (field) =>
          !field.labels?.length &&
          !field.getAttribute('aria-label') &&
          !field.getAttribute('aria-labelledby'),
      )
      .map((field) => `no label: ${field.outerHTML.slice(0, 160)}`);
  });
  const { violations: found } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const broken = found.flatMap(({ id, nodes }) =>
    nodes.map(
      ({ target, any }) =>
        `${id}: ${target.join(' ')} ${any[0]?.message ?? ''}`,
    ),
  );
  return [...unnamed, ...broken];
}

for (const { path, title, signedOut } of PAGES) {
  test(`${path} is accessible, titled and has one h1`, async ({ page }) => {
    // The entrance animations fade text in; axe would measure it half-way.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApis(page, signedOut);
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('.animate-spin')).toHaveCount(0);
    // Its menu links have no menu around them until the button is drawn.
    for (const menu of await page
      .locator('app-navbar dev-auth-user-button')
      .all()) {
      await expect(menu.getByRole('button').first()).toBeVisible();
    }

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 844 });
      // Panels slide when the width changes; what counts is where they stop.
      await expect
        .soft(async () => expect(await clippedElements(page)).toEqual([]))
        .toPass({ timeout: 5000 });
    }

    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        expect
          .soft(await violations(page), `${width}px, ${colorScheme}`)
          .toEqual([]);
      }
    }
  });
}

test('editing the dashboard and the settings tabs are accessible too', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockApis(page);
  await page.goto('/');
  await page.getByTestId('edit-dashboard').click();
  expect.soft(await violations(page), 'edit mode').toEqual([]);
  await page.getByTestId('cancel-layout').click();
  await page.getByText('Cards', { exact: true }).click();
  expect.soft(await violations(page), 'cards').toEqual([]);

  await page.goto('/import');
  await page.getByTestId('identities-panel').locator('summary').click();
  expect.soft(await violations(page), 'discovery groups').toEqual([]);

  await page.goto('/projects/shop');
  await page.getByText('Recent deployments').click();
  await page.getByTestId('other-domains').locator('summary').click();
  expect.soft(await violations(page), 'project, all open').toEqual([]);

  await page.goto('/settings');
  for (const tab of ['Integrations', 'Identity']) {
    await page.getByRole('tab', { name: tab }).click();
    expect.soft(await violations(page), tab).toEqual([]);
  }
});

test('the palette, the apps menu and a question are accessible', async ({
  page,
}) => {
  await mockApis(page);
  for (const [width, colorScheme] of [
    [1280, 'light'],
    [390, 'dark'],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/projects/shop');
    const where = `${width}px, ${colorScheme}`;

    await page.getByRole('button', { name: 'Apps and theme' }).click();
    await expect(page.getByRole('navigation', { name: 'Apps' })).toBeVisible();
    expect.soft(await violations(page), `apps, ${where}`).toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Search projects' }).click();
    await expect(page.getByRole('option').first()).toBeVisible();
    expect.soft(await violations(page), `palette, ${where}`).toEqual([]);
    await page.getByRole('combobox').fill('redeploy');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect.soft(await violations(page), `question, ${where}`).toEqual([]);
  }
});

test('an unknown address answers a real 404, and robots.txt is a text file', async ({
  request,
}) => {
  expect((await request.get('/no/such/page')).status()).toBe(404);
  expect((await request.get('/')).status()).toBe(200);
  const robots = await request.get('/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toMatch(/^User-agent: \*$/m);
});
