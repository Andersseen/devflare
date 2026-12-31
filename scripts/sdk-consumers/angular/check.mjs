// The Angular CLI does not load a stylesheet that a library imports by itself,
// so the page must link the one listed in angular.json.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('dist/browser/index.html', 'utf8');
const [, href] = html.match(/href="(styles[^"]*\.css)"/) ?? [];
assert.ok(href, 'index.html links no stylesheet');
assert.match(
  readFileSync(`dist/browser/${href}`, 'utf8'),
  /dev-auth-sign-in/,
  'the elements have no styles',
);
