import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { checkApp } from './check-login.mjs';

/** A stand-in provider that knows one client, and apps that redirect to it. */
let provider;
let providerOrigin;
const servers = [];

function listen(handler) {
  const server = createServer(handler);
  servers.push(server);
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve(`http://127.0.0.1:${server.address().port}`),
    ),
  );
}

function app(clientId, path = '/authorize') {
  return listen((request, response) => {
    if (request.url === '/api/auth/login') {
      response.writeHead(302, {
        location: `${providerOrigin}${path}?client_id=${clientId}`,
      });
      return response.end();
    }
    response.writeHead(200).end('home');
  });
}

before(async () => {
  provider = await listen((request, response) => {
    const url = new URL(request.url, 'http://provider');
    if (url.pathname === '/authorize') {
      const known = url.searchParams.get('client_id') === 'registered';
      response.writeHead(302, {
        location: known
          ? '/login?client_id=registered'
          : '/login?error=invalid_client&error_description=client_id+is+required',
      });
      return response.end();
    }
    if (url.pathname === '/json') {
      response.writeHead(200, { 'content-type': 'application/json' });
      return response.end(
        JSON.stringify({
          redirect: true,
          url: '/login?error=invalid_client',
        }),
      );
    }
    // Healthy-looking either way, exactly like the real login page.
    response.writeHead(200).end('login');
  });
  providerOrigin = provider;
});

after(() => servers.forEach((server) => server.close()));

test('passes when the provider shows its login page', async () => {
  const result = await checkApp(await app('registered'));
  assert.equal(result.ok, true, result.reason);
});

test('fails for a client the provider does not know', async () => {
  const result = await checkApp(await app('forgotten'));
  assert.equal(result.ok, false);
  assert.match(result.reason, /invalid_client/);
});

test('follows a redirect the provider spells out as JSON', async () => {
  const result = await checkApp(await app('forgotten', '/json'));
  assert.equal(result.ok, false);
  assert.match(result.reason, /invalid_client/);
});

test('fails when sign-in never leaves the app', async () => {
  const origin = await listen((_request, response) =>
    response.writeHead(200).end('home'),
  );
  const result = await checkApp(origin);
  assert.equal(result.ok, false);
  assert.match(result.reason, /never reached/);
});

test('fails when the app is down', async () => {
  const result = await checkApp('http://127.0.0.1:1');
  assert.equal(result.ok, false);
});
