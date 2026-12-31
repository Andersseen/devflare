import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEnv } from 'node:util';
import { CLIENTS, planSecrets, toolchainProblem } from './local-setup.mjs';

const EMPTY = { 'dev-auth': '', devflare: '', devtools: '', 'dev-radar': '' };
const counter = () => {
  let n = 0;
  return () => `generated-${++n}`;
};

test('a clean clone gets secrets that match on both sides', () => {
  const { files, conflicts } = planSecrets(EMPTY);
  const auth = parseEnv(files['dev-auth']);
  const registry = JSON.parse(auth.OAUTH_CLIENT_SECRETS);
  for (const [id, app] of Object.entries(CLIENTS)) {
    assert.ok(registry[id].length >= 32);
    assert.equal(parseEnv(files[app]).DEV_AUTH_CLIENT_SECRET, registry[id]);
  }
  assert.equal(new Set(Object.values(registry)).size, 3);
  assert.equal(
    parseEnv(files.devflare).DEV_AUTH_ADMIN_TOKEN,
    auth.ADMIN_API_TOKEN,
  );
  assert.ok(auth.BETTER_AUTH_SECRET);
  assert.deepEqual(conflicts, []);
});

test('running it again changes nothing', () => {
  const first = planSecrets(EMPTY);
  const second = planSecrets(first.files);
  assert.deepEqual(second.files, first.files);
  assert.deepEqual(second.added, []);
});

test('existing secrets, comments and unknown keys survive', () => {
  const before = {
    ...EMPTY,
    'dev-auth':
      '# mine\nBETTER_AUTH_SECRET=keep-me\nOAUTH_CLIENT_SECRETS=\'{"other-app":"keep-too","devflare-dev":"known"}\'\nGITHUB_CLIENT_SECRET=gh\n',
    devtools: 'DEV_AUTH_CLIENT_SECRET=tools-already\n',
  };
  const { files, conflicts } = planSecrets(before, counter());
  const auth = parseEnv(files['dev-auth']);
  const registry = JSON.parse(auth.OAUTH_CLIENT_SECRETS);
  assert.match(files['dev-auth'], /^# mine$/m);
  assert.equal(auth.BETTER_AUTH_SECRET, 'keep-me');
  assert.equal(auth.GITHUB_CLIENT_SECRET, 'gh');
  assert.equal(registry['other-app'], 'keep-too');
  assert.equal(registry['devtools-dev'], 'tools-already');
  assert.equal(parseEnv(files.devflare).DEV_AUTH_CLIENT_SECRET, 'known');
  assert.deepEqual(conflicts, []);
});

test('an empty key from the example file is filled in', () => {
  const { files } = planSecrets(
    { ...EMPTY, devtools: '# note\nDEV_AUTH_CLIENT_SECRET=\n' },
    counter(),
  );
  assert.match(parseEnv(files.devtools).DEV_AUTH_CLIENT_SECRET, /^generated/);
  assert.equal(files.devtools.match(/DEV_AUTH_CLIENT_SECRET/g).length, 1);
});

test('two different values are reported by name and left alone', () => {
  const before = {
    ...EMPTY,
    'dev-auth':
      'ADMIN_API_TOKEN=secret-a\nOAUTH_CLIENT_SECRETS=\'{"devflare-dev":"secret-b"}\'\n',
    devflare:
      'DEV_AUTH_ADMIN_TOKEN=secret-c\nDEV_AUTH_CLIENT_SECRET=secret-d\n',
  };
  const { files, conflicts, added } = planSecrets(before, counter());
  assert.equal(conflicts.length, 2);
  assert.doesNotMatch([...conflicts, ...added].join(), /secret-[a-d]/);
  assert.equal(parseEnv(files.devflare).DEV_AUTH_ADMIN_TOKEN, 'secret-c');
  assert.equal(parseEnv(files.devflare).DEV_AUTH_CLIENT_SECRET, 'secret-d');
  assert.equal(parseEnv(files['dev-auth']).ADMIN_API_TOKEN, 'secret-a');
});

test('a registry that is not JSON is reported, not replaced', () => {
  const { files, conflicts } = planSecrets(
    { ...EMPTY, 'dev-auth': 'OAUTH_CLIENT_SECRETS=nonsense\n' },
    counter(),
  );
  assert.match(files['dev-auth'], /^OAUTH_CLIENT_SECRETS=nonsense$/m);
  assert.equal(conflicts.length, 1);
});

test('an old Node.js is refused', () => {
  assert.equal(toolchainProblem('22.0.0'), null);
  assert.match(toolchainProblem('20.18.0'), /22 or newer/);
});
