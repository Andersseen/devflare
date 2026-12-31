import { test, expect, type Page, type Route } from '@playwright/test';

/**
 * Import and group, as the owner uses it: the account's resources arrive
 * grouped, get corrected, and become projects only after confirming. Every API
 * is answered here (see project-resources.spec.ts); what matters is which
 * writes the page makes, and when.
 */

const NOW = new Date().toISOString();
const worker = (name: string, domains: string[] = []) => ({
  name,
  createdOn: NOW,
  modifiedOn: NOW,
  domains,
});
const pagesProject = (name: string, domains: string[] = []) => ({
  name,
  subdomain: `${name}.pages.dev`,
  domains: [`${name}.pages.dev`, ...domains],
  productionBranch: 'main',
  createdOn: NOW,
  repo: null,
  gitConnected: false,
  latestDeployment: null,
});

async function mockApis(
  page: Page,
  options: { refuse?: string; inventoryGate?: Promise<void> } = {},
) {
  const writes: string[] = [];
  let refuse = options.refuse;
  const projects: Record<string, unknown>[] = [];
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (method !== 'GET') writes.push(`${method} ${path}`);

    switch (path) {
      case '/api/auth/session':
        return json(route, {
          user: { id: 'u', email: 'o@example.com', name: 'Owner', image: null },
        });
      case '/api/admin/whoami':
        return json(route, { admin: true });
      case '/api/v1/cloud/status':
        return json(route, {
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
        });
      case '/api/v1/cloud/workers':
        await options.inventoryGate;
        return json(route, {
          workers: [
            worker('andersend-api', ['api.andersend.example.com']),
            worker('andersend-worker'),
            worker('lonely-cron'),
          ],
        });
      case '/api/v1/cloud/pages':
        return json(route, {
          projects: [
            pagesProject('andersend-dashboard', ['mail.example.com']),
            pagesProject('andersend-www', ['andersend.example.com']),
          ],
        });
      case '/api/v1/cloud/storage':
        return json(route, {
          d1: { items: [], error: null },
          kv: { items: [], error: null },
        });
      case '/api/v1/cloud/buckets':
        return json(route, { items: [] });
      case '/api/v1/dashboard':
        return json(route, {
          layout: {
            groups: [],
            ungroupedIds: [],
            hiddenIds: [],
            pinnedIds: [],
          },
          customized: false,
        });
      case '/api/v1/dashboard/identities':
        return json(route, {
          identities: [
            {
              slug: 'route-only',
              name: 'Route only',
              aliases: [],
              domains: ['route.example.com'],
            },
          ],
        });
      case '/api/v1/projects': {
        if (method === 'GET') return json(route, { projects });
        const body = request.postDataJSON() as { name: string };
        const project = {
          id: `p-${projects.length + 1}`,
          userId: 'u',
          name: body.name,
          repoUrl: null,
          createdAt: NOW,
          resources: [] as unknown[],
        };
        projects.push(project);
        return json(route, { project }, 201);
      }
    }

    const link = /^\/api\/v1\/projects\/([^/]+)\/resources$/.exec(path);
    if (link && method === 'POST') {
      const body = request.postDataJSON() as {
        type: string;
        resourceId: string;
      };
      if (body.resourceId === refuse) {
        refuse = undefined; // the second attempt works
        return json(route, { statusMessage: 'Cloudflare is busy' }, 503);
      }
      const resource = {
        id: `l-${writes.length}`,
        projectId: link[1],
        provider: 'cloudflare',
        ...body,
        resourceName: body.resourceId,
        createdAt: NOW,
      };
      return json(route, { resource }, 201);
    }
    return json(route, { statusMessage: 'Not mocked' }, 404);
  });
  return { writes, projects };
}

const draft = (page: Page, name: string) =>
  page
    .getByTestId('import-draft')
    .filter({ has: page.getByRole('checkbox', { name: `Import ${name}` }) });

test('four cards of one application become one project, only after confirming', async ({
  page,
}) => {
  const { writes, projects } = await mockApis(page);
  await page.goto('/');
  await page.getByTestId('import-link').click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Import projects' }),
  ).toBeVisible();

  const andersend = draft(page, 'Andersend');
  await expect(andersend.getByTestId('import-resource')).toHaveCount(4);
  await expect(draft(page, 'Lonely Cron')).toBeVisible();

  // Corrections: a better name, and the stray Worker joins the group.
  await andersend.getByTestId('import-name').fill('Andersend mail');
  await page
    .getByLabel('Project for lonely-cron')
    .selectOption({ label: 'Andersend mail' });
  await expect(page.getByTestId('import-draft')).toHaveCount(1);
  await expect(page.getByTestId('import-resource')).toHaveCount(5);

  await page.getByTestId('import-review').click();
  await expect(page.getByTestId('import-summary')).toContainText(
    'Create 1 project and link 5 resources?',
  );
  expect(writes).toEqual([]);

  await page.getByTestId('import-run').click();
  await expect(page.getByTestId('import-result')).toContainText(
    'Created Andersend mail: 5 resources linked.',
  );
  expect(projects.map((project) => project['name'])).toEqual([
    'Andersend mail',
  ]);
  expect(writes).toHaveLength(6);
});

test('leaving something out and a failed link: retrying does not duplicate the project', async ({
  page,
}) => {
  const { writes, projects } = await mockApis(page, {
    refuse: 'andersend-api',
  });
  await page.goto('/import');
  await expect(page.getByTestId('import-draft')).toHaveCount(2);
  await page.getByLabel('Project for lonely-cron').selectOption('');
  await expect(page.getByTestId('import-left')).toContainText('Left out (1)');

  await page.getByTestId('import-review').click();
  await page.getByTestId('import-run').click();
  await expect(page.getByTestId('import-result')).toContainText(
    'andersend-api was not linked to Andersend: Cloudflare is busy',
  );
  await expect(page.getByTestId('import-resource')).toHaveCount(1);

  await page.getByTestId('import-review').click();
  await page.getByTestId('import-run').click();
  await expect(page.getByTestId('import-result')).toContainText(
    'Updated Andersend: 1 resource linked.',
  );
  expect(projects).toHaveLength(1);
  expect(writes.join()).not.toContain('lonely');
});

test('while Cloudflare answers, the dashboard says it is loading, not that things are empty', async ({
  page,
}) => {
  let answer: () => void = () => undefined;
  const inventoryGate = new Promise<void>((resolve) => (answer = resolve));
  await mockApis(page, { inventoryGate });
  await page.goto('/');

  await expect(page.getByTestId('discovered-loading')).toBeVisible();
  await expect(page.getByText('No resources linked')).toHaveCount(0);
  await expect(page.getByTestId('discovered-card')).toHaveCount(0);

  answer();
  await expect(page.getByTestId('discovered-loading')).toHaveCount(0);
  await expect(
    page.getByTestId('discovered-card').filter({ hasText: 'Route only' }),
  ).toContainText('No Worker or Pages found for its domain');
});

test('settings offers nothing that does not work', async ({ page }) => {
  await mockApis(page);
  await page.goto('/settings');
  await expect(page.getByRole('textbox', { name: 'Full name' })).toBeVisible();
  await expect(page.getByText('Bio')).toHaveCount(0);
  await expect(page.getByText('800K')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Integrations' }).click();
  await expect(page.getByText('Coming Soon')).toHaveCount(0);
});

test('on a phone the page uses the whole width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApis(page);
  await page.goto('/import');
  await expect(page.getByTestId('import-draft')).toHaveCount(2);
  const main = await page.getByRole('main').boundingBox();
  expect(main?.width).toBeGreaterThan(380);
});
