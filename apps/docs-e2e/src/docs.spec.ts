import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { WIDTHS } from '@org/e2e';

const PAGES = [
  '/',
  '/what-is-devflare',
  '/local-setup',
  '/deployment',
  '/configuration',
  '/use-devauth',
  '/github',
  '/cloudflare',
  '/troubleshooting',
];

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page is accessible and fits, in ${colorScheme}`, async ({
    page,
  }) => {
    test.slow();
    const problems: string[] = [];
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) {
        problems.push(message.text());
      }
    });
    page.on('pageerror', (error) => problems.push(error.message));
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });

    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const wide = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(wide, `${path} scrolls sideways at ${width}px`).toBe(false);
      }
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect
        .soft(
          violations.map(
            ({ id, nodes }) =>
              `${id}: ${nodes[0].html} ${nodes[0].any[0]?.message}`,
          ),
          path,
        )
        .toEqual([]);
    }
    expect(problems).toEqual([]);
  });
}

test('search finds a problem and opens its section', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /search/i }).click();
  await page.getByRole('searchbox').fill('invalid_client');
  await page.getByRole('link', { name: /Signing in/ }).click();
  await expect(page).toHaveURL(/\/troubleshooting#signing-in$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Common problems',
  );
});

test('the chosen theme stays after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/deployment');
  await page.getByLabel('Theme').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByLabel('Theme')).toHaveValue('dark');
});

test('assistants get every page as Markdown', async ({ request }) => {
  const index = await (await request.get('/llms.txt')).text();
  const links = [...index.matchAll(/\]\((\S+\.md)\)/g)].map(([, url]) => url);
  expect(links).toHaveLength(PAGES.length - 1);
  for (const url of links) {
    const page = await request.get(url);
    expect(page.ok(), url).toBe(true);
    expect(await page.text()).toMatch(/^# \S/);
  }
});
