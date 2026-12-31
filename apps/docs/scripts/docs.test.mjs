import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { llmsText, pageMarkdown, readPage } from './markdown-for-agents.mjs';

const root = resolve(import.meta.dirname, '../../..');
const dir = join(root, 'apps/docs/src/content/docs');
const pages = readdirSync(dir).map((file) =>
  readPage(readFileSync(join(dir, file), 'utf8'), file.slice(0, -3)),
);
const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const all = (page, pattern) =>
  [...page.body.matchAll(pattern)].map((m) => m[1]);

for (const page of pages) {
  test(`${page.slug}: what it names exists`, () => {
    assert.ok(page.description);
    const { scripts } = json('package.json');
    for (const name of all(page, /pnpm ((?:[a-z]+:)[a-z:]+)/g)) {
      assert.ok(scripts[name], `pnpm ${name}`);
    }
    for (const path of all(page, /\/devflare\/blob\/main\/([^)#\s]+)/g)) {
      assert.ok(existsSync(join(root, path)), path);
    }
    for (const path of all(page, /(?:node |\.\/)(scripts\/[\w-]+\.\w+)/g)) {
      assert.ok(existsSync(join(root, path)), path);
    }
    for (const slug of all(page, /\]\(\/([\w-]+)\)/g)) {
      assert.ok(
        pages.some((other) => other.slug === slug),
        `/${slug}`,
      );
    }
  });
}

test('every setting in the table is in the schema', () => {
  const schema = readFileSync(join(root, 'deploy/config.schema.json'), 'utf8');
  const page = pages.find((one) => one.slug === 'configuration');
  const settings = all(page, /^\| `(\w+)` +\|/gm);
  assert.ok(settings.length > 5);
  for (const name of settings) assert.ok(schema.includes(`"${name}"`), name);
});

test('the copy for assistants keeps the title and lists pages in order', () => {
  const second = readPage(
    "---\ntitle: 'Two: parts'\ndescription: Later\ngroup: A\norder: 2\n---\n\nText\n",
    'two',
  );
  const first = readPage('---\ntitle: One\ngroup: A\norder: 1\n---\nHi', 'one');
  assert.equal(pageMarkdown(second), '# Two: parts\n\n> Later\n\nText\n');
  assert.equal(
    llmsText(
      { title: 'Site', description: 'About' },
      [second, first],
      'https://docs.example.com',
    ),
    '# Site\n\n> About\n\n## A\n\n- [One](https://docs.example.com/one.md)\n- [Two: parts](https://docs.example.com/two.md): Later\n',
  );
  assert.throws(() => readPage('no frontmatter', 'x'), /no frontmatter/);
});
