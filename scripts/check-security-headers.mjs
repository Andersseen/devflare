#!/usr/bin/env node
/**
 * Fails when a built web would publish responses without its security headers.
 * Run after `pnpm build`. Both halves matter: `_headers` covers prerendered
 * pages and files, which Static Assets serves without the Worker, and the
 * server bundle covers everything the Worker answers.
 */
import { readFileSync } from 'node:fs';

const REQUIRED = [
  "frame-ancestors 'none'",
  'Content-Security-Policy-Report-Only',
  'Strict-Transport-Security',
  'X-Content-Type-Options',
  'Referrer-Policy',
];

let failed = false;
for (const app of ['devflare', 'devtools', 'dev-radar']) {
  for (const file of ['public/_headers', 'server/chunks/nitro/nitro.mjs']) {
    const path = `dist/apps/${app}/analog/${file}`;
    const text = readFileSync(path, 'utf8');
    const missing = REQUIRED.filter((header) => !text.includes(header));
    if (missing.length === 0) continue;
    failed = true;
    console.error(`${path} is missing: ${missing.join(', ')}`);
  }
}

if (failed) process.exit(1);
console.log('Security headers present in the three webs.');
