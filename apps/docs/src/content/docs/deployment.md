---
title: Deploy it
description: From an empty Cloudflare account to the apps running on your own domains.
group: Deploy
order: 3
---

You need Node.js 22, pnpm and a domain whose zone is active in your Cloudflare account.

:::steps

1. **Write your configuration.** One file, which Git ignores, holds everything that is yours. See [Configuration](/configuration).

   ```bash
   pnpm install
   pnpm exec wrangler login
   cp deploy/config.example.json deploy/config.json
   ```

2. **Create one database per app** and copy each id into the file.

   ```bash
   pnpm exec wrangler d1 create dev-auth-db
   pnpm exec wrangler d1 create devflare-db
   pnpm exec wrangler d1 create devtools-db
   pnpm exec wrangler d1 create dev-radar-db
   ```

3. **Create the secrets.** They are random, and the ones two apps share already match.

   ```bash
   pnpm deploy:secrets
   ```

4. **Deploy.** Each app is built, its database migrated and its Worker deployed. DevAuth goes first.

   ```bash
   pnpm deploy:dry
   pnpm deploy:all
   ```

5. **Create your account** at `https://auth.example.com/signup`, with the email you wrote in `adminEmails`.

:::

> [!WARNING]
> Create your account right after the first deploy. DevAuth does not verify email addresses, so until you sign up somebody else could do it with yours and become the administrator.

## Let yourself in

DevTools' connected tools and DevRadar admit only the people you list. In DevFlare, open **Settings → Identity → Users**, copy your user id into `allowedUsers` of both apps and run `pnpm deploy:all` again.

## Check it

```bash
node scripts/check-login.mjs https://devflare.example.com https://devtools.example.com
```

It follows each app's sign-in up to DevAuth's login page, without sending credentials.

## DevTools alone

The browser tools need no database, secrets or sign-in. Leave only `devtools` in the configuration, with its `worker` and `domain`, and run `pnpm deploy:all`.

## Deploy on every push

GitHub Actions can deploy each push to `main`. It needs two secrets in the `production` environment: `DEPLOY_CONFIG` (your configuration in one line) and `CLOUDFLARE_API_TOKEN`. Without them it deploys nothing and stays green.

The full reference, with every secret and the staging environment, is [DEPLOY.md](https://github.com/Andersseen/devflare/blob/main/DEPLOY.md).
