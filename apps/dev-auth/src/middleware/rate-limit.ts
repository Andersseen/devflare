import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { Env } from '../index';

/** The Workers Rate Limiting binding, reduced to what is called here. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

type LimiterName =
  | 'OAUTH_RATE_LIMITER'
  | 'CREDENTIAL_RATE_LIMITER'
  | 'ADMIN_RATE_LIMITER';

/** The `period` of every limiter in wrangler.toml, in seconds. */
const PERIOD_SECONDS = 60;

/**
 * True when this client is over its limit for this path. A missing or failing
 * limiter lets the request through and says so in the log: the limit slows
 * abuse down, and its absence must never stop anybody from signing in.
 */
async function isLimited(
  c: Context<{ Bindings: Env }>,
  name: LimiterName,
): Promise<boolean> {
  const limiter = c.env[name];
  if (!limiter) {
    console.warn(`[rate-limit] ${name} is not bound; request allowed`);
    return false;
  }

  const ip =
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for') ||
    'unknown';
  try {
    const { success } = await limiter.limit({ key: `${ip}:${c.req.path}` });
    return !success;
  } catch (error) {
    console.error(`[rate-limit] ${name} failed; request allowed`, error);
    return false;
  }
}

/**
 * Per IP and path, counted by the named binding. How many requests each one
 * allows is set in wrangler.toml. Counters are kept per Cloudflare location, so
 * this is a brake on abuse and not an exact quota.
 */
export function createRateLimitMiddleware(name: LimiterName) {
  return createMiddleware<{ Bindings: Env }>(async (c, next) => {
    if (await isLimited(c, name)) {
      c.header('Retry-After', String(PERIOD_SECONDS));
      return c.json(
        { error: 'Too many requests. Please try again later.' },
        429,
      );
    }

    await next();
  });
}
