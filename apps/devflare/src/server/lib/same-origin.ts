import {
  createError,
  getHeader,
  getRequestHost,
  getRequestProtocol,
  type H3Event,
} from 'h3';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for every request that can change data. The SameSite=Lax session
 * cookie already stays home on most cross-site requests, but a sibling
 * subdomain of the same site still sends it; this is the second layer.
 *
 * The request must declare this origin (`Origin`) or, when the browser leaves
 * that header out, come from a same-origin fetch (`Sec-Fetch-Site`). Nothing is
 * asked of the content type, so uploads that are not JSON keep working.
 */
export function assertSameOrigin(event: H3Event): void {
  if (SAFE_METHODS.has(event.method)) return;

  const origin = getHeader(event, 'origin');
  const sameOrigin =
    origin !== undefined
      ? origin === `${getRequestProtocol(event)}://${getRequestHost(event)}`
      : getHeader(event, 'sec-fetch-site') === 'same-origin';

  if (!sameOrigin) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Cross-origin request refused',
      data: { code: 'csrf' },
    });
  }
}
