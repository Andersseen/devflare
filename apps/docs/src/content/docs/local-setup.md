---
title: Run it locally
description: Start the four apps on your machine and sign in with the test account.
group: Start
order: 2
---

You need Node.js 22 or newer and pnpm 10. You do not need a Cloudflare account.

```bash
git clone https://github.com/Andersseen/devflare.git
cd devflare
pnpm install
pnpm local:setup
pnpm dev:all
```

`pnpm local:setup` creates the secrets, the local databases and a test user. You can run it again at any time: it never replaces a file you already have.

| App      | Address                 |
| -------- | ----------------------- |
| DevFlare | <http://localhost:4200> |
| DevTools | <http://localhost:4300> |
| DevRadar | <http://localhost:4400> |
| DevAuth  | <http://localhost:8787> |

Open DevFlare and sign in with `test@devflare.com` and `TestPass123`. The same account works in DevTools and DevRadar. It exists only on your machine.

## Check that it works

With the apps running, in another terminal:

```bash
pnpm check:local
```

It signs in to the three apps and says which one fails.

## Start one app

```bash
pnpm dev:auth    # needed by the others, except DevTools' browser tools
pnpm dev:app
pnpm dev:tools
pnpm dev:radar
```

## Your Cloudflare and GitHub data

Locally, DevFlare starts with no Cloudflare account and DevRadar with no repositories. To see real data, continue with [Cloudflare](/cloudflare) and [GitHub](/github).
