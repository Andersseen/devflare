import { test, expect, type Page } from '@playwright/test';

/**
 * Daily use of the hub: what failed comes first, the project list stays the way
 * it was left, and the Cloud lists can be searched, narrowed and shared by
 * address. Every API is answered here (see project-resources.spec.ts).
 */

// One clock for every answer: two "a day ago" must be the same instant.
const NOW = Date.now();
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const deployment = (id: string, status: string, stage = 'deploy') => ({
  id,
  shortId: id,
  url: `https://${id}.example.com`,
  environment: 'production',
  createdOn: ago(1),
  trigger: 'github:push',
  status,
  stage,
  branch: 'main',
  commit: 'abcdef1234',
  commitMessage: 'Change the cart',
});
const site = (name: string, latest: ReturnType<typeof deployment>) => ({
  name,
  subdomain: `${name}.pages.dev`,
  domains: [`${name}.pages.dev`, `${name}.example.com`, `www.${name}.example`],
  productionBranch: 'main',
  createdOn: ago(30),
  repo: `acme/${name}`,
  gitConnected: true,
  latestDeployment: latest,
});
const worker = (name: string, days: number) => ({
  name,
  createdOn: ago(days),
  modifiedOn: ago(days),
  domains: [],
});

async function mockApis(
  page: Page,
  options: { failing?: boolean; gate?: Promise<void> } = {},
) {
  const writes: string[] = [];
  const shop = site(
    'shop-web',
    options.failing
      ? deployment('bad1', 'failure', 'build')
      : deployment('ok1', 'success'),
  );
  const link = (type: string, resourceId: string) => ({
    id: `l-${resourceId}`,
    projectId: 'p-shop',
    provider: 'cloudflare',
    type,
    resourceId,
    resourceName: resourceId,
    createdAt: ago(9),
  });
  const answers: Record<string, unknown> = {
    '/api/auth/session': {
      user: { id: 'u', email: 'o@example.com', name: 'Owner', image: null },
    },
    '/api/admin/whoami': { admin: true },
    '/api/v1/cloud/status': {
      admin: true,
      configured: true,
      canConnect: false,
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
      workers: [worker('zeta', 1), worker('alpha', 5), worker('shop-api', 3)],
    },
    '/api/v1/cloud/pages': {
      projects: [shop, site('blog', deployment('ok2', 'success'))],
    },
    '/api/v1/cloud/pages/shop-web': {
      project: shop,
      deployments: [shop.latestDeployment, deployment('older', 'success')],
    },
    '/api/v1/cloud/storage': {
      d1: { items: [], error: null },
      kv: { items: [{ id: 'k', name: 'cache' }], error: null },
    },
    '/api/v1/cloud/buckets': { items: [] },
    '/api/v1/dashboard': {
      layout: { groups: [], ungroupedIds: [], hiddenIds: [], pinnedIds: [] },
      customized: false,
    },
    '/api/v1/dashboard/identities': { identities: [] },
    '/api/v1/projects': {
      projects: [
        {
          id: 'p-shop',
          userId: 'u',
          name: 'Shop',
          repoUrl: null,
          createdAt: ago(9),
          resources: [link('pages', 'shop-web'), link('worker', 'shop-api')],
        },
      ],
    },
  };
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/api/v1/cloud/')) await options.gate;
    if (route.request().method() !== 'GET') writes.push(path);
    const body = answers[path] ?? (writes.includes(path) ? {} : undefined);
    return route.fulfill({
      status: body ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(body ?? { statusMessage: 'Not mocked' }),
    });
  });
  return { writes };
}

test('a failed deployment comes first, with the way to its log', async ({
  page,
}) => {
  await mockApis(page, { failing: true });
  await page.goto('/');
  const attention = page.getByTestId('needs-attention');
  await expect(attention).toContainText('build failed 1d ago');
  await expect(attention).toContainText('Change the cart');
  await expect(attention.getByRole('listitem')).toHaveCount(1);
  await expect(
    attention.getByRole('link', { name: /See the log/ }),
  ).toHaveAttribute('href', /to=\/acc\/pages\/view\/shop-web\/bad1$/);
  await expect(
    attention.getByRole('link', { name: 'Shop', exact: true }),
  ).toHaveAttribute('href', '/projects/p-shop');
});

test('nothing failed: no warning, and one line for what has no project', async ({
  page,
}) => {
  await mockApis(page);
  await page.goto('/');
  await expect(page.getByTestId('unassigned')).toContainText(
    '4 resources without a project',
  );
  await expect(page.getByTestId('needs-attention')).toHaveCount(0);
});

test('projects are a list, and the choice of cards is remembered', async ({
  page,
}) => {
  await mockApis(page);
  await page.goto('/');
  const cards = page.getByRole('radio', { name: 'Cards' });
  const height = async () =>
    (await page.getByTestId('project-card').boundingBox())?.height ?? 0;
  await expect(page.getByTestId('project-card')).toBeVisible();
  await expect(page.getByText('shop-web.example.com')).toBeVisible();
  const row = await height();

  await cards.click();
  await expect.poll(height).toBeGreaterThan(row * 2);
  await page.reload();
  await expect(cards).toBeChecked();
  await expect.poll(height).toBeGreaterThan(row * 2);
});

test('before Cloudflare answers no project is said to have a problem', async ({
  page,
}) => {
  let answer: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (answer = resolve));
  await mockApis(page, { gate });
  await page.goto('/');
  await expect(page.getByTestId('project-card')).toBeVisible();
  await expect(page.getByTestId('resource-counts')).toHaveText(
    '1 Pages project · 1 Worker',
  );
  await expect(page.getByText(/needs? attention/i)).toHaveCount(0);
  await expect(page.getByText(/cannot be verified/)).toHaveCount(0);

  await page.getByTestId('project-card').click();
  await expect(page.getByTestId('project-resource')).toHaveCount(2);
  await expect(page.getByText(/Cannot verify|cannot be verified/)).toHaveCount(
    0,
  );
  answer();
  await expect(page.locator('[data-resource-state="available"]')).toHaveCount(
    2,
  );
});

test('there is no sidebar; Cloud has tabs, and Settings is in the user menu', async ({
  page,
}) => {
  await mockApis(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Cloud' })
    .click();
  const tabs = page.getByRole('navigation', { name: 'Cloud' });
  await expect(tabs.getByRole('link')).toHaveText([
    'Workers and Pages',
    'Buckets',
    'Storage',
  ]);
  await tabs.getByRole('link', { name: 'Storage' }).click();
  await expect(page).toHaveURL(/\/cloud\/storage$/);
  await expect(tabs.locator('[aria-current="page"]')).toHaveText('Storage');
  await expect(page.locator('volt-sidebar')).toHaveCount(0);

  await page.locator('dev-auth-user-button').getByRole('button').click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test('Cloud: search, only without a project, order; Back undoes them', async ({
  page,
}) => {
  await mockApis(page);
  await page.goto('/cloud');
  const names = page.locator('main li a[href^="/cloud/"]');
  await expect(names).toHaveText([
    'zeta',
    'shop-api',
    'alpha',
    'shop-web',
    'blog',
  ]);
  // Said once by the filter, not on every row.
  await expect(page.getByText('Not linked to a project')).toHaveCount(0);

  await page.getByLabel('Without a project').click();
  await expect(names).toHaveText(['zeta', 'alpha', 'blog']);
  await page.getByLabel('Order').selectOption('name');
  await expect(names).toHaveText(['alpha', 'zeta', 'blog']);
  await page.getByLabel('Search by name or domain').fill('blog.example');
  await expect(names).toHaveText(['blog']);
  await expect(page).toHaveURL(/unassigned=1&sort=name&q=blog\.example$/);

  await expect(page.getByText('No Worker matches.')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/unassigned=1&sort=name$/);
  await expect(page.getByLabel('Search by name or domain')).toHaveValue('');
  await expect(names).toHaveText(['alpha', 'zeta', 'blog']);
  await page.goBack();
  await expect(names).toHaveText(['zeta', 'alpha', 'blog']);
  await page.goForward();
  await expect(names).toHaveText(['alpha', 'zeta', 'blog']);
  await page.goForward();
  await expect(names).toHaveText(['blog']);

  // Last, because Playwright's Firefox adds a history entry on every reload
  // (https://bugzilla.mozilla.org/show_bug.cgi?id=1832341), so Back would land
  // on the same address.
  await page.reload();
  await expect(names).toHaveText(['blog']);
  await expect(page.getByLabel('Search by name or domain')).toHaveValue(
    'blog.example',
  );
});

test('a project shows its main address and its deployments with the resource', async ({
  page,
}) => {
  const { writes } = await mockApis(page);
  await page.goto('/projects/shop');
  const overview = page.getByRole('region', { name: 'Overview' });
  await expect(
    overview.getByRole('link', { name: 'https://shop-web.example.com' }),
  ).toBeVisible();
  const other = overview.getByRole('link', { name: 'https://www.shop-web' });
  await expect(other).toBeHidden();
  await overview.getByText('2 more addresses').click();
  await expect(other).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Deployments' })).toHaveCount(
    0,
  );
  const resource = page
    .getByTestId('project-resource')
    .filter({ hasText: 'shop-web' });
  await resource.getByText('Recent deployments').click();
  await expect(
    resource.getByTestId('deployments').getByRole('listitem'),
  ).toHaveCount(2);

  await resource.getByRole('button', { name: 'Redeploy shop-web' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Redeploy');
  expect(writes).toEqual([]);
  await question.getByRole('button', { name: 'Redeploy' }).click();
  await expect.poll(() => writes.length).toBe(1);
});

test('the palette finds a project and asks before touching production', async ({
  page,
}) => {
  const { writes } = await mockApis(page);
  await page.goto('/cloud');
  await expect(
    page.getByRole('button', { name: 'Search projects' }),
  ).toBeVisible();

  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox', { name: 'Search projects' });
  await expect(field).toBeFocused();
  await field.fill('redeploy shop');
  await expect(
    page.getByTestId('palette').getByRole('option', { selected: true }),
  ).toContainText('Redeploy shop-web');
  await field.press('Enter');

  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('puts it in production');
  // Enter again must not do it by accident.
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(question).toHaveCount(0);
  expect(writes).toEqual([]);

  await page.keyboard.press('Control+k');
  await field.fill('redeploy shop');
  await field.press('Enter');
  await question.getByRole('button', { name: 'Redeploy' }).click();
  await expect.poll(() => writes.length).toBe(1);
  await expect(
    page.getByText('Redeploy started for shop-web.').first(),
  ).toBeVisible();

  await page.keyboard.press('Control+k');
  await field.press('ArrowDown');
  await field.press('ArrowUp');
  await field.fill('shop');
  await field.press('Enter');
  await expect(page).toHaveURL(/\/projects\/shop$/);

  await page.keyboard.press('Control+k');
  await field.press('Escape');
  await expect(page.getByTestId('palette')).toHaveCount(0);
});

test('from here to the other apps, and the theme chosen stays', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await mockApis(page);
  await page.goto('/');
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await expect.poll(background).toBe('rgb(255, 255, 255)');

  await page.getByRole('button', { name: 'Apps and theme' }).click();
  const apps = page.getByRole('navigation', { name: 'Apps' });
  await expect(apps.getByRole('link')).toHaveCount(3);
  await expect(apps.locator('[aria-current]')).toContainText('DevFlare');
  await expect(apps.getByRole('link', { name: /DevTools/ })).toHaveAttribute(
    'href',
    /^http/,
  );

  await page.getByText('Dark', { exact: true }).click();
  await expect.poll(background).toBe('rgb(15, 23, 42)');
  await page.reload();
  await expect.poll(background).toBe('rgb(15, 23, 42)');
  // What opens above the page is dark too.
  await expect(page.getByTestId('project-card').first()).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(page.getByTestId('palette')).toHaveCSS(
    'background-color',
    'rgb(30, 41, 59)',
  );
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Apps and theme' }).click();
  await page.getByText('System', { exact: true }).click();
  await expect.poll(background).toBe('rgb(255, 255, 255)');
});
