---
title: Use DevAuth in your app
description: One sign-in for your own applications, with any OpenID Connect library or the DevAuth SDK.
group: Guides
order: 5
---

DevAuth is an OAuth 2.1 and OpenID Connect provider. Your application sends people to it, gets their identity back and starts a session of its own.

## 1. Register your application

Add it to `extraClients` of `dev-auth` in `deploy/config.json` and deploy DevAuth:

```json
"extraClients": [
  {
    "clientId": "my-app",
    "name": "My app",
    "redirectURIs": ["https://my-app.example.com/api/auth/callback"]
  }
]
```

```bash
pnpm deploy:auth
```

- Redirect addresses must match exactly: no wildcards, no extra slash.
- Your application needs a server, because it holds a client secret of 32 characters or more. Add that secret, under the same `clientId`, to DevAuth's `OAUTH_CLIENT_SECRETS`.

You can also register it in DevFlare, under **Settings → Identity**, without deploying.

> [!IMPORTANT]
> `OAUTH_CLIENT_SECRETS` is one JSON value with every client's secret. Saving it replaces all of them, so include the ones already there.

## 2. Connect it

Any OpenID Connect library works. Give it the issuer, such as `https://auth.example.com`; it finds the rest in `/.well-known/openid-configuration`.

With the SDK, on your server:

```ts
import { createDevAuthClient } from '@dev-auth/core';

const client = createDevAuthClient({
  issuer: 'https://auth.example.com',
  clientId: 'my-app',
  clientSecret: env.DEV_AUTH_CLIENT_SECRET,
  redirectUri: 'https://my-app.example.com/api/auth/callback',
});

// GET /api/auth/login: keep the transaction in an httpOnly cookie
const { url, transaction } = await client.createAuthorizationRequest({ returnTo: '/' });

// GET /api/auth/callback
const { identity } = await client.handleCallback({ code, state }, transaction);
```

`identity.subject` is the person's id. Start your own session with it and forget the tokens: your app does not ask DevAuth again on every request.

> [!NOTE]
> The `@dev-auth/*` packages are not on npm yet. Until they are, use a standard OpenID Connect library outside this repository.

## 3. Check it

```bash
node scripts/check-login.mjs https://my-app.example.com
```

This works for applications whose sign-in starts at `/api/auth/login`, as above.

More: [DevAuth's README](https://github.com/Andersseen/devflare/blob/main/apps/dev-auth/README.md) and [the SDK's](https://github.com/Andersseen/devflare/blob/main/libs/shared/dev-auth-core/README.md).
