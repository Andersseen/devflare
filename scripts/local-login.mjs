#!/usr/bin/env node
/**
 * Signs the test user in to the three local apps over HTTP, the way a browser
 * would: app → DevAuth → password → back to the app with a session.
 *
 *   pnpm dev:all          # in one terminal
 *   pnpm check:local      # in another
 */
import { TEST_USER } from '../apps/dev-auth/scripts/seed-test-user.mjs';

const APPS = {
  DevFlare: 'http://localhost:4200',
  DevTools: 'http://localhost:4300',
  DevRadar: 'http://localhost:4400',
};
const WAIT_MS = Number(process.env.WAIT_SECONDS ?? 10) * 1000;

/** Follows redirects by hand, with one cookie jar per origin. */
function browser() {
  const jars = new Map();
  const send = async (url, init = {}) => {
    const jar = jars.get(url.origin) ?? new Map();
    jars.set(url.origin, jar);
    const response = await fetch(url, {
      ...init,
      redirect: 'manual',
      headers: { ...init.headers, cookie: [...jar.values()].join('; ') },
      signal: AbortSignal.timeout(60_000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0];
      jar.set(pair.split('=')[0], pair);
    }
    return response;
  };
  const visit = async (url) => {
    for (let hop = 0; hop < 10; hop++) {
      const response = await send(url);
      const location = response.headers.get('location');
      if (location) {
        url = new URL(location, url);
        continue;
      }
      // better-auth spells the redirect out as JSON when it is not a navigation.
      const isJson = response.headers.get('content-type')?.includes('json');
      const body = isJson ? await response.json() : null;
      if (typeof body?.url === 'string') {
        url = new URL(body.url, url);
        continue;
      }
      return { url, status: response.status, body };
    }
    throw new Error('too many redirects');
  };
  return { send, visit };
}

export async function signIn(origin) {
  const { send, visit } = browser();
  const login = await visit(new URL('/api/auth/login', origin));
  const error = login.url.searchParams.get('error');
  if (error) throw new Error(`DevAuth answered ${error}`);
  if (!login.url.searchParams.get('sig')) {
    throw new Error(`stopped at ${login.url.origin}${login.url.pathname}`);
  }

  const response = await send(new URL('/api/auth/sign-in/email', login.url), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: login.url.origin,
    },
    body: JSON.stringify({
      email: TEST_USER.email,
      password: TEST_USER.password,
      oauth_query: login.url.search.slice(1),
    }),
  });
  const answer = await response.json();
  if (!answer.url) {
    throw new Error(`the password was refused: ${answer.message}`);
  }
  await visit(new URL(answer.url, login.url));

  const { body } = await visit(new URL('/api/auth/session', origin));
  if (body?.user?.email !== TEST_USER.email) {
    throw new Error('the app has no session after signing in');
  }
}

async function untilUp(origin) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const up = await fetch(new URL('/api/auth/session', origin), {
      signal: AbortSignal.timeout(30_000),
    }).then(
      (response) => response.ok,
      () => false,
    );
    if (up) return;
    if (Date.now() > deadline) throw new Error('it is not running');
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

for (const [name, origin] of Object.entries(APPS)) {
  try {
    await untilUp(origin);
    await signIn(origin);
    console.log(`OK   ${name} (${origin})`);
  } catch (error) {
    console.log(`FAIL ${name} (${origin}): ${error.message}`);
    process.exitCode = 1;
  }
}
