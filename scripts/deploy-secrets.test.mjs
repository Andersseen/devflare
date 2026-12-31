import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstSecrets, secretState } from './deploy-secrets.mjs';

const counter = () => {
  let n = 0;
  return () => `secret-${++n}`;
};
const config = (...apps) => ({
  apps: Object.fromEntries(apps.map((app) => [app, {}])),
});

test('what two apps share is equal, and everything else is different', () => {
  const secrets = firstSecrets(
    config('dev-auth', 'devflare', 'devtools', 'dev-radar'),
    counter(),
  );
  const auth = secrets['dev-auth'];
  const clients = JSON.parse(auth.OAUTH_CLIENT_SECRETS);
  assert.deepEqual(Object.keys(clients).sort(), [
    'dev-radar',
    'devflare',
    'devtools',
  ]);
  for (const [app, value] of Object.entries(clients)) {
    assert.equal(secrets[app].DEV_AUTH_CLIENT_SECRET, value);
  }
  assert.equal(secrets.devflare.DEV_AUTH_ADMIN_TOKEN, auth.ADMIN_API_TOKEN);
  const own = [
    auth.BETTER_AUTH_SECRET,
    auth.SECRET_ENCRYPTION_KEY,
    secrets.devflare.SECRET_ENCRYPTION_KEY,
    auth.ADMIN_API_TOKEN,
    ...Object.values(clients),
  ];
  assert.equal(new Set(own).size, own.length);
});

test('only the configured apps get secrets, and DevTools alone needs none', () => {
  const secrets = firstSecrets(config('dev-auth', 'devtools'), counter());
  assert.deepEqual(Object.keys(secrets), ['dev-auth', 'devtools']);
  assert.deepEqual(
    Object.keys(JSON.parse(secrets['dev-auth'].OAUTH_CLIENT_SECRETS)),
    ['devtools'],
  );
  assert.deepEqual(firstSecrets(config('devtools'), counter()), {});
});

test('a running Worker is recognised, and a doubt is never read as empty', () => {
  const reply = (status, stdout, stderr = '') =>
    secretState({ status, stdout, stderr });
  assert.equal(reply(0, '[{"name":"A","type":"secret_text"}]'), 'has-secrets');
  assert.equal(reply(0, '[]'), 'empty');
  assert.equal(
    reply(1, '', 'This Worker does not exist on your account. [code: 10007]'),
    'empty',
  );
  assert.equal(reply(1, '', 'Authentication error [code: 10000]'), 'unknown');
  assert.equal(reply(0, 'something else'), 'unknown');
});
