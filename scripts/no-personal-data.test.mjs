/**
 * The repository is public and other people deploy it: nothing of a real
 * deployment belongs in a tracked file. Real values live in deploy/config.json,
 * which Git ignores; examples use example.com.
 *
 * The values are listed as hashes so that this file does not publish them.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** First 16 hexadecimal digits of the SHA-256 of each value, in lowercase. */
const PRIVATE = new Set([
  '19f7c62d595c4f0f',
  '1bdaccbcbd9746cb',
  '3a7204f19006084b',
  '3b6f05043f7c963a',
  '49fc42b69ba86f06',
  '7e78c6b570141044',
  '9996a5d997dce2de',
  'b94861010a3fc889',
  'c25bcf0a7e8a853a',
  'd876394b3b13bbbc',
  'e0aff636ff5c62d7',
]);
const DOMAIN = ['andersseen', 'dev'].join('.');

/** Where the maintainer's own sites may be linked: authorship, not configuration. */
const MAY_LINK = new Set(['README.md', 'LICENSE', 'CODEOWNERS']);

const hash = (text) =>
  createHash('sha256').update(text.toLowerCase()).digest('hex').slice(0, 16);

export function findPersonalData(text, file) {
  const found = [];
  text.split('\n').forEach((line, i) => {
    const report = (what) => found.push(`${file}:${i + 1} ${what}`);
    // Emails, UUIDs, long ids and slugs all fit in one of these shapes.
    const words = line.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+|[A-Za-z0-9-]{6,}/g);
    if (words?.some((word) => PRIVATE.has(hash(word)))) {
      report("holds one of the owner's identifiers");
    }
    if (line.includes(DOMAIN) && !MAY_LINK.has(file)) {
      report("names the owner's domain; use example.com");
    }
    if (/\/(Users|home)\/(?!user\b|you\b|runner\b)[a-z][\w-]+\//.test(line)) {
      report("holds a path of somebody's computer");
    }
  });
  return found;
}

test('it recognises each kind of value', () => {
  const file = 'docs/x.md';
  assert.equal(findPersonalData(`https://app.${DOMAIN}/x`, file).length, 1);
  assert.equal(
    findPersonalData(`https://app.${DOMAIN}`, 'README.md').length,
    0,
  );
  assert.equal(
    findPersonalData(`cp ${['', 'Users', 'ada', 'web'].join('/')}/x .`, file)
      .length,
    1,
  );
  assert.equal(findPersonalData('you@app.example.com', file).length, 0);
});

test('no tracked file holds data of a real deployment', () => {
  const files = execFileSync('git', ['ls-files', '-z'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);
  const found = files.flatMap((file) => {
    let text;
    try {
      text = readFileSync(`${ROOT}/${file}`, 'utf8');
    } catch {
      return []; // Deleted but not committed yet, or a link to a folder.
    }
    return text.includes('\0') ? [] : findPersonalData(text, file);
  });
  assert.deepEqual(found, []);
});
