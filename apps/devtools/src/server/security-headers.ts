import type { Nitro } from 'nitropack';

/**
 * Security headers for every response. `addSecurityHeaders` makes them one Nitro
 * route rule, which puts them on the Worker's answers *and* in the `_headers`
 * file Static Assets reads: prerendered pages and files never reach the Worker.
 *
 * The full policy starts in report-only mode, so a source missing here shows up
 * in the browser console instead of breaking a page. Browsers ignore
 * `frame-ancestors` in a report-only policy, so the directives that cannot
 * break anything are enforced from the start.
 */
const REPORTED_POLICY = [
  "default-src 'self'",
  // Background Remover compiles WebAssembly and loads its runtime from blobs.
  "script-src 'self' blob: 'wasm-unsafe-eval' https://static.cloudflareinsights.com",
  // Angular writes inline styles.
  "style-src 'self' 'unsafe-inline'",
  // The SEO preview shows the image address the user types.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Screen Recorder plays back the recording it just made.
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  // Background Remover downloads its model from staticimgly.com.
  "connect-src 'self' blob: data: https://staticimgly.com https://cloudflareinsights.com",
  "form-action 'self'",
].join('; ');

const ENFORCED_POLICY = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': ENFORCED_POLICY,
  'Content-Security-Policy-Report-Only': REPORTED_POLICY,
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

/**
 * A Nitro module rather than the `routeRules` option, because Analog adds an
 * `x-analog-no-ssr: undefined` header to every rule it is given.
 */
export function addSecurityHeaders(nitro: Nitro): void {
  nitro.options.routeRules['/**'] = {
    ...nitro.options.routeRules['/**'],
    headers: SECURITY_HEADERS,
  };
}
