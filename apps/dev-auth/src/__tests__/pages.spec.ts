import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetClientRegistryCache } from '../auth.config';
import { app } from '../index';
import type { Env } from '../index';
import { resetProviderSettingsCache } from '../lib/provider-settings';
import { createTestD1, MIGRATIONS, type TestD1 } from './helpers/d1';

/** The auth pages and the sessions behind them, over the real migrations. */

const ADMIN = 'owner@devauth.test';
let d1: TestD1;

function request(
  path: string,
  init?: RequestInit,
  overrides: Partial<Env> = {},
): Promise<Response> {
  const env = {
    DB: d1.binding,
    BETTER_AUTH_URL: 'https://auth.test',
    BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
    ADMIN_EMAILS: ADMIN,
    ...overrides,
  } as Env;
  return Promise.resolve(
    app.fetch(new Request(`https://auth.test${path}`, init), env),
  );
}

function post(path: string, body: unknown, cookie = ''): Promise<Response> {
  return request(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://auth.test',
      cookie,
    },
    body: JSON.stringify(body),
  });
}

const password = 'TestPass123';

/** Signs in (or up, the first time) and returns the browser's cookies. */
async function browser(action: 'up' | 'in', email = ADMIN): Promise<string> {
  const response = await post(`/api/auth/sign-${action}/email`, {
    email,
    password,
    name: 'Owner',
  });
  expect(response.status).toBe(200);
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

function sessionCount(): number {
  const row = d1.sqlite.prepare('SELECT COUNT(*) AS n FROM session').get();
  return Number(row?.['n']);
}

beforeEach(() => {
  d1 = createTestD1(MIGRATIONS);
  resetClientRegistryCache();
  resetProviderSettingsCache();
});

afterEach(() => d1.close());

describe('auth pages', () => {
  it.each(['/login', '/signup', '/consent', '/setup', '/verify', '/nope'])(
    '%s loads nothing from another site',
    async (path) => {
      const response = await request(path);
      const html = await response.text();

      const loaded = [
        ...html.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="([^"]+)"/g),
        ...html.matchAll(/\bfrom '([^']+)'/g),
      ].map((match) => match[1]);
      expect(loaded.length).toBeGreaterThan(0);
      expect(loaded.filter((url) => !url?.startsWith('/'))).toEqual([]);

      const policy = response.headers.get('content-security-policy');
      expect(policy).not.toContain('http');
      expect(policy).toContain("frame-ancestors 'none'");
      // Every icon was found and written into the page.
      expect(html).not.toContain('<and-icon');
      expect(html).not.toContain('aria-hidden="true"></svg>');
    },
  );

  it('signs in with native fields and a native button', async () => {
    const html = await (await request('/login')).text();

    expect(html).toMatch(/<input[^>]+name="email"/);
    expect(html).toMatch(/<input[^>]+name="password"/);
    expect(html).toMatch(/<button[^>]+type="submit"/);
    // Never a GET: the password would end up in the address bar.
    expect(html).toMatch(/<form[^>]+method="post"/);
    expect(html).not.toMatch(/<and-(input|button|card|toast)/);
  });

  it('offers no password recovery, because no mail can be sent', async () => {
    expect(await (await request('/login')).text()).not.toContain('/forgot');
    expect((await request('/forgot')).status).toBe(404);
  });
});

describe('/setup', () => {
  it('is published until there is an administrator', async () => {
    expect((await request('/setup')).status).toBe(200);

    await browser('up', 'somebody@else.test');
    expect((await request('/setup')).status).toBe(200);

    await browser('up');
    expect((await request('/setup')).status).toBe(404);
    expect((await request('/api/setup/d1')).status).toBe(404);
  });

  it('is published before the migrations have run', async () => {
    d1.close();
    d1 = createTestD1([]);
    expect((await request('/setup')).status).toBe(200);
  });
});

describe('sessions', () => {
  it('removes expired sessions when somebody signs in', async () => {
    await browser('up');
    await browser('in');
    expect(sessionCount()).toBe(2);

    d1.sqlite.prepare('UPDATE session SET expiresAt = 1').run();
    await browser('in');

    expect(sessionCount()).toBe(1);
  });

  it('closes every other session of the account, and nobody else’s', async () => {
    await browser('up', 'somebody@else.test');
    await browser('up');
    await browser('in');
    const here = await browser('in');
    expect(sessionCount()).toBe(4);

    const response = await post('/api/auth/revoke-other-sessions', {}, here);

    expect(response.status).toBe(200);
    expect(sessionCount()).toBe(2);
    const home = await request('/', { headers: { cookie: here } });
    const html = await home.text();
    expect(html).toContain('Close the other sessions');
    expect(html).not.toContain('aria-hidden="true"></svg>');
  });
});
