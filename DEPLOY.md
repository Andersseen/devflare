# Deployment

Everything runs on Cloudflare: one Worker and one D1 database per app. What makes
a deployment yours (account, domains, database ids, people) lives in one file
that Git ignores. The examples use `example.com`, a domain reserved for
documentation; put yours in its place.

In short, from an empty account:

```bash
pnpm install
pnpm exec wrangler login
cp deploy/config.example.json deploy/config.json   # 1. your values
pnpm exec wrangler d1 create devflare-db           # 2. one database per app
pnpm deploy:secrets                                # 3. random secrets
pnpm deploy:all                                    # 4. build, migrate, deploy
```

and then create your account (5). You need Node.js 22, pnpm and a domain whose
zone is active in the account. Only want the in-browser tools? See
[DevTools alone](#devtools-alone).

## 1. Your configuration

```bash
cp deploy/config.example.json deploy/config.json
```

| Setting                                | What goes there                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `cloudflareAccountId`                  | The account's id: `pnpm exec wrangler whoami` prints it                                                    |
| `apps`                                 | The apps you want. Delete the others; they sign in through `dev-auth`                                      |
| `worker`                               | The Worker's name                                                                                          |
| `domain`                               | Where it is served. Its zone must be active in the account; the first deploy creates the record            |
| `database`                             | Name and id of its D1 database (next section)                                                              |
| `dev-auth.signupAllowlist`             | Emails that may create an account. **Empty lets anybody in**                                               |
| `dev-auth.adminEmails`                 | Emails that administer DevAuth. Empty means nobody                                                         |
| `dev-auth.extraClients`                | Your other applications that sign in through DevAuth                                                       |
| `devtools.shortLinkDomain`             | Where short links are served, such as `go.example.com`                                                     |
| `devtools`/`dev-radar` `.allowedUsers` | DevAuth user ids (DevFlare → Settings → Identity) or emails that may use the app. Empty is nobody          |
| `rateLimitNamespaceStart`              | Only if another Worker of the account already uses rate limit namespaces 2001-2003, 2101-2104 or 2211-2213 |

The editor completes and checks the file through `deploy/config.schema.json`.
Then:

```bash
pnpm deploy:configure
```

This writes `apps/<app>/wrangler.deploy.json` (and DevFlare's links to the other
apps), also ignored by Git. It combines your values with each app's
`wrangler.toml`, which holds local development and what every deployment shares.
Callback addresses, OAuth clients, CORS and the links between apps are derived
from the domains, so there is nothing else to keep in step. The `deploy:*`
scripts run it for you.

## 2. Databases

Once per app:

```bash
pnpm exec wrangler login
pnpm exec wrangler d1 create devflare-db
```

Copy each id into `deploy/config.json`. Never point two apps at one database.

Wrangler can also [create them while deploying](https://developers.cloudflare.com/changelog/post/2025-10-24-automatic-resource-provisioning/)
(in beta). This guide does not use it: each database is migrated before its code
is deployed, and GitHub Actions has nowhere to save the new id.

> Changing an id later points the app at another, empty database. The old one
> keeps its data, but the app no longer sees it.

## 3. Secrets

```bash
pnpm deploy:secrets
```

This creates the random secrets, with the ones two apps share already equal, in
`deploy/secrets/`, which Git ignores. The next deploy uploads each file together
with the code and renames it to `.uploaded`. Keep the two `SECRET_ENCRYPTION_KEY`
values in a password manager and delete the folder. The command refuses to touch
a Worker that already has secrets.

## 4. Deploy

```bash
pnpm deploy:dry          # build and validate every app, ship nothing
pnpm deploy:all          # DevAuth first, then the rest
pnpm deploy:auth         # or one: deploy:app, deploy:tools, deploy:radar
```

Each app is built, its database migrated and its Worker deployed, in that order.
Migrations alone: `pnpm db:migrate:<auth|app|tools|radar>`, after
`pnpm deploy:configure`. A new domain can take a few minutes to answer.

## 5. Your account

**Do this right after the first deploy.** DevAuth cannot check that an email
belongs to whoever types it, so until you sign up, somebody else could do it with
your address and become the administrator
([spec 025](docs/specs/025-owner-signup-code.md) will close this).

1. Create it at `https://auth.example.com/signup` with the email in `adminEmails`.
2. Open DevFlare and sign in. **Settings → Identity → Users** must show one
   account, yours.
3. Copy your user id from there into `allowedUsers` of DevTools and DevRadar, in
   place of your email, and run `pnpm deploy:all` again.
4. **Settings → Cloudflare** connects the account whose projects you want to see.
   The button needs `scripts/create-cloudflare-oauth-client.sh` first; a
   read-only API token works without it.

## 6. Check it

```bash
node scripts/check-login.mjs https://devflare.example.com https://devtools.example.com
```

It follows each app's sign-in up to DevAuth's login page, sends no credentials
and says what is wrong if an app is not registered. `https://auth.example.com/health`
answers `ok`.

Logs: `pnpm cf:tail:<auth|app|tools|radar>`. Any other Wrangler command goes
through `pnpm cf:<auth|app|tools|radar> …`, which always means the deployed app.

## 7. Deploy from GitHub Actions

Every push to `main` runs `.github/workflows/deploy.yml`. It deploys the apps
your configuration names, or nothing (and stays green) when there is none, as in
a fork.

In **Settings → Environments → production**, add two environment secrets:

| Secret                 | Value                                                                           |
| ---------------------- | ------------------------------------------------------------------------------- |
| `DEPLOY_CONFIG`        | `deploy/config.json` in **one line**: `jq -c . deploy/config.json`              |
| `CLOUDFLARE_API_TOKEN` | A token from the **Edit Cloudflare Workers** template, plus Account → D1 → Edit |

One line matters: GitHub hides secrets from its logs line by line, and a file in
several lines would hide every `{`. The workflow never prints the configuration
and hides the account, the ids and the people in it.

The `staging` environment is optional and works the same way with its own
`DEPLOY_CONFIG`, which must say `"environment": "staging"`. When it exists, each
pull request from a branch of this repository deploys DevAuth there. Pull
requests from forks get no secrets, so they are only checked. By hand:
`pnpm deploy:staging`, with `deploy/config.staging.json`.

## Every secret

`pnpm deploy:secrets` creates the first ones; this is the whole list, for adding
or changing one. They belong to the Worker, never to a file in the repository. `wrangler secret
put` asks for the value and applies it at once:

```bash
pnpm cf:auth secret put BETTER_AUTH_SECRET
```

| Command         | Secret                           | Needed for                                                                                       |
| --------------- | -------------------------------- | ------------------------------------------------------------------------------------------------ |
| `pnpm cf:auth`  | `BETTER_AUTH_SECRET`             | Required. Sessions and signing keys: do not change it later                                      |
|                 | `OAUTH_CLIENT_SECRETS`           | Required. `{"devflare":"…","devtools":"…","dev-radar":"…"}`, 32 characters or more each          |
|                 | `SECRET_ENCRYPTION_KEY`          | Saving the GitHub client secret and client secrets from the Settings page                        |
|                 | `ADMIN_API_TOKEN`                | DevFlare's Identity page. Same value as `DEV_AUTH_ADMIN_TOKEN` below                             |
|                 | `GITHUB_CLIENT_SECRET`           | Sign-in with GitHub (its id is `githubClientId` in the configuration)                            |
|                 | `ADMIN_SECRET`, `SENTRY_DSN`     | Optional: the `/api/admin` backup endpoints, error reports                                       |
| `pnpm cf:app`   | `DEV_AUTH_CLIENT_SECRET`         | Required. Same value as `devflare` in `OAUTH_CLIENT_SECRETS`                                     |
|                 | `SECRET_ENCRYPTION_KEY`          | Required to connect Cloudflare: it encrypts the stored credentials. Its own value, not DevAuth's |
|                 | `DEV_AUTH_ADMIN_TOKEN`           | The Identity page                                                                                |
|                 | `CLOUDFLARE_OAUTH_CLIENT_SECRET` | The **Connect Cloudflare** button (`scripts/create-cloudflare-oauth-client.sh`)                  |
|                 | `CLOUDFLARE_API_TOKEN`           | Optional: a read-only token instead of that button                                               |
| `pnpm cf:tools` | `DEV_AUTH_CLIENT_SECRET`         | Required. Same value as `devtools`                                                               |
| `pnpm cf:radar` | `DEV_AUTH_CLIENT_SECRET`         | Required. Same value as `dev-radar`                                                              |
|                 | `GITHUB_APP_PRIVATE_KEY`         | Reading GitHub. How to create the App: [DevRadar's README](apps/dev-radar/README.md)             |
|                 | `GITHUB_WEBHOOK_SECRET`          | Receiving its webhooks                                                                           |

`openssl rand -base64 32` makes a good value for all but GitHub's and
Cloudflare's. A lost `SECRET_ENCRYPTION_KEY` makes what it encrypted unreadable:
those credentials have to be entered again.

## DevTools alone

Its in-browser tools need no accounts, database or secrets. Leave only this in
the configuration and run `pnpm deploy:all`:

```json
"apps": {
  "devtools": { "worker": "devtools", "domain": "tools.example.com" }
}
```

Short Links and Domain Inspector are not listed, and the API answers 404. Adding
`dev-auth` later brings them back.

## DevRadar's GitHub App

[DevRadar's README](apps/dev-radar/README.md) has every field. The App is
read-only and belongs to your GitHub account.

## Sign-in with GitHub

Create an [OAuth App](https://github.com/settings/applications/new) with the
callback `https://auth.example.com/api/auth/callback/github`, then enter its id
and secret in DevFlare → Settings → Identity. Without DevFlare, use
`githubClientId` and the `GITHUB_CLIENT_SECRET` secret.

## Limits

- DevAuth sends no email: addresses are not verified and there is no password
  recovery. `signupAllowlist` is what keeps strangers out, so fill it in.
- A deployed app has no test user.

## When something fails

| Symptom                                | Cause                                                                            |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| `[code: 7403]` in a migration          | The token does not reach the account in the configuration, or lacks D1 → Edit    |
| `invalid_client` when signing in       | The app's secret is missing from `OAUTH_CLIENT_SECRETS`, or differs from its own |
| "No access" after signing in           | Your DevAuth user id is not in that app's `allowedUsers`                         |
| A setting changed but the app did not  | It applies on the next deploy; secrets apply at once                             |
| The apps are there but the data is not | `database.id` is not the one you used before                                     |
