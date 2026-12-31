// The server half, in plain Node: no bundler, no framework.
import assert from 'node:assert/strict';
import { createDevAuthClient, InvalidStateError } from '@dev-auth/core';
import '@dev-auth/client';
// Safe to import where there is no `window`, as a server render would.
import { defineDevAuthElements } from '@dev-auth/elements';

defineDevAuthElements();

const issuer = 'https://auth.example.com';
const metadata = {
  issuer,
  authorization_endpoint: `${issuer}/authorize`,
  token_endpoint: `${issuer}/token`,
  userinfo_endpoint: `${issuer}/userinfo`,
};
const replies = {
  '/.well-known/openid-configuration': metadata,
  '/token': { access_token: 'token', token_type: 'Bearer' },
  '/userinfo': { sub: 'u1', email: 'ada@example.com', name: 'Ada' },
};
globalThis.fetch = async (input) =>
  Response.json(replies[new URL(input).pathname] ?? {});

const client = createDevAuthClient({
  issuer,
  clientId: 'my-app',
  clientSecret: 'secret',
  redirectUri: 'https://my-app.example.com/api/auth/callback',
});
const { url, transaction } = await client.createAuthorizationRequest({
  returnTo: '/dashboard',
});
assert.equal(new URL(url).searchParams.get('code_challenge_method'), 'S256');

const { identity } = await client.handleCallback(
  { code: 'code', state: transaction.state },
  transaction,
);
assert.equal(identity.subject, 'u1');
await assert.rejects(
  client.handleCallback({ code: 'code', state: 'forged' }, transaction),
  InvalidStateError,
);
console.log('server: sign-in completed');
