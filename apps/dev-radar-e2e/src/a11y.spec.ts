import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { OWNER_SESSION_TOKEN, SESSION_COOKIE } from '../fixtures/constants';
import { WIDTHS, clippedElements } from '@org/e2e';

/**
 * Every page, at desktop and phone width, in light and dark: no WCAG A/AA
 * violation axe can detect, one <h1>, and a title of its own.
 */

test.use({
  storageState: {
    cookies: [
      {
        name: SESSION_COOKIE,
        value: OWNER_SESSION_TOKEN,
        domain: 'localhost',
        path: '/',
        httpOnly: true,
        secure: false,
        sameSite: 'Lax',
        expires: -1,
      },
    ],
    origins: [],
  },
});

const PAGES: { path: string; title: RegExp }[] = [
  { path: '/', title: /^Overview · DevRadar$/ },
  { path: '/repositories', title: /^Repositories · DevRadar$/ },
  { path: '/repositories/1001', title: /^e2e-org\/.+ · DevRadar$/ },
  { path: '/pull-requests', title: /^Pull Requests · DevRadar$/ },
  { path: '/activity', title: /^Activity · DevRadar$/ },
  { path: '/automations', title: /^Automations · DevRadar$/ },
  { path: '/prompts', title: /^Prompt Inbox · DevRadar$/ },
  { path: '/settings', title: /^Settings · DevRadar$/ },
  { path: '/no/such/page', title: /^Page not found · DevRadar$/ },
];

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

for (const { path, title } of PAGES) {
  test(`${path} is accessible, titled and has one h1`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole('navigation', { name: 'Primary' }),
    ).toBeVisible();
    await expect(
      page.locator('main [role=status]:has(.animate-spin)'),
    ).toHaveCount(0);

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

test('an unknown address answers a real 404, and robots.txt is a text file', async ({
  request,
}) => {
  expect((await request.get('/no/such/page')).status()).toBe(404);
  expect((await request.get('/')).status()).toBe(200);
  const robots = await request.get('/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toMatch(/^User-agent: \*$/m);
});
