#!/usr/bin/env node
/**
 * Post-deploy check: can anyone actually start signing in?
 *
 *   node scripts/check-login.mjs https://app-one.example.com https://app-two.example.com
 *
 * For every app it loads the home page, then follows `/api/auth/login` through
 * its redirects until the identity provider answers. Read-only: it sends GETs,
 * holds no credential and never submits a form.
 *
 * It fails on `error=` anywhere along the way because that is how the provider
 * reports an unregistered client — with a 200 and a login page that looks
 * perfectly healthy.
 */
import { pathToFileURL } from 'node:url';

const MAX_REDIRECTS = 8;
const TIMEOUT_MS = 15_000;

/** Redirects are followed by hand so every hop's URL can be inspected. */
export async function followLogin(origin, fetchImpl = fetch) {
  const cookies = new Map();
  let url = new URL('/api/auth/login', origin);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const error = url.searchParams.get('error');
    if (error) {
      const detail = url.searchParams.get('error_description');
      return {
        ok: false,
        reason: `the provider answered error=${error}${detail ? ` (${detail})` : ''}`,
      };
    }

    const jar = cookies.get(url.origin);
    const response = await fetchImpl(url, {
      redirect: 'manual',
      headers: jar ? { cookie: [...jar.values()].join('; ') } : {},
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    for (const cookie of response.headers.getSetCookie?.() ?? []) {
      const pair = cookie.split(';')[0];
      const own = cookies.get(url.origin) ?? new Map();
      own.set(pair.split('=')[0], pair);
      cookies.set(url.origin, own);
    }

    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    // `fetch` cannot pass for a page navigation, and better-auth answers
    // anything else with the redirect spelled out as JSON instead of a 302.
    const type = response.headers.get('content-type') ?? '';
    if (type.includes('application/json')) {
      const body = await response.json().catch(() => null);
      if (typeof body?.url === 'string') {
        url = new URL(body.url, url);
        continue;
      }
      return {
        ok: false,
        reason: `${url.origin} answered ${response.status} without a login page`,
      };
    }
    if (response.status !== 200) {
      return { ok: false, reason: `${url.origin} answered ${response.status}` };
    }
    if (url.origin === new URL(origin).origin) {
      return {
        ok: false,
        reason: 'sign-in never reached the identity provider',
      };
    }
    return { ok: true, reason: `reached ${url.origin}${url.pathname}` };
  }
  return { ok: false, reason: `more than ${MAX_REDIRECTS} redirects` };
}

export async function checkApp(origin, fetchImpl = fetch) {
  try {
    const home = await fetchImpl(new URL('/', origin), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!home.ok) {
      return { ok: false, reason: `home page answered ${home.status}` };
    }
    return await followLogin(origin, fetchImpl);
  } catch (error) {
    return {
      ok: false,
      reason: `could not be reached (${error?.cause?.code ?? error?.name})`,
    };
  }
}

async function main(origins) {
  if (!origins.length) {
    console.error('Usage: node scripts/check-login.mjs <app origin>…');
    return 2;
  }
  let failed = false;
  for (const origin of origins) {
    const result = await checkApp(origin);
    console.log(`${result.ok ? 'OK  ' : 'FAIL'} ${origin} — ${result.reason}`);
    if (!result.ok) {
      failed = true;
      if (process.env.GITHUB_ACTIONS) {
        console.log(
          `::error::Sign-in is broken on ${origin}: ${result.reason}`,
        );
      }
    }
  }
  return failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main(process.argv.slice(2));
}
