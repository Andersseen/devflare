import { expect, test, type Page } from '@playwright/test';

const password = 'TestPass123';

/** Refuses every request that leaves this service, and remembers it. */
async function blockOtherSites(page: Page, baseURL: string): Promise<string[]> {
  const refused: string[] = [];
  await page.route(
    (url) => url.origin !== baseURL,
    (route) => {
      refused.push(route.request().url());
      return route.abort();
    },
  );
  return refused;
}

test('an account can be created, closed and opened again with every other site blocked', async ({
  page,
  baseURL,
  browserName,
}) => {
  const refused = await blockOtherSites(page, baseURL ?? '');
  const email = `e2e-${browserName}-${Date.now()}@devauth.test`;

  await page.goto('/signup');
  await page.getByLabel('Full name').fill('E2E User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'You are signed in',
  );

  await page.getByRole('button', { name: 'Close the other sessions' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Your other sessions are closed',
  );
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // A wrong password is explained on the page, and stays there.
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Invalid email or password',
  );
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();

  await page.getByLabel('Password').fill(password);
  await page.getByLabel('Password').press('Enter');
  await expect(page.getByText(email)).toBeVisible();

  expect(refused).toEqual([]);
});

test('signing in works when no stylesheet or animation loads', async ({
  page,
}) => {
  await page.route('**/assets/**', (route) => route.abort());
  await page.goto('/login');

  await expect(page.getByLabel('Email')).toBeVisible();
  await page.getByLabel('Email').fill('nobody@devauth.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByRole('alert')).toContainText(
    'Invalid email or password',
  );
});

test('a failed GitHub sign-in is explained on the page', async ({ page }) => {
  await page.goto('/login?error=access_denied');

  await expect(page.getByRole('alert')).toHaveText(
    'GitHub sign-in was cancelled.',
  );
  await expect(page).toHaveURL(/\/login$/);
});

test('an unknown page answers 404', async ({ page }) => {
  const response = await page.goto('/nonexistent');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Go Home' })).toBeVisible();
});
