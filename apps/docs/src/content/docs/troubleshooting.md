---
title: Common problems
description: What the usual errors mean and how to fix them.
group: Help
order: 8
---

Start with the check for your case. Both say which app fails and why:

```bash
pnpm check:local                                             # on your machine
node scripts/check-login.mjs https://devflare.example.com    # deployed
```

## Signing in

| What you see                 | Cause                                                                    | Fix                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `invalid_client`             | DevAuth does not know the app's secret, or it differs from the app's own | Put the same value in `OAUTH_CLIENT_SECRETS` and in the app's `DEV_AUTH_CLIENT_SECRET` |
| `invalid_redirect`           | The callback address is not registered exactly as sent                   | Correct `redirectURIs`, then deploy DevAuth                                            |
| "No access" after signing in | Your user id is not in that app's `allowedUsers`                         | Copy it from **Settings → Identity → Users** and deploy                                |
| Sign-up is refused           | Your email is not in `signupAllowlist`                                   | Add it and deploy DevAuth                                                              |
| You forgot the password      | DevAuth sends no email, so there is no recovery yet                      | Keep it in a password manager                                                          |

## Deploying

| What you see                          | Cause                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| `[code: 7403]` in a migration         | The token does not reach the account in the configuration, or lacks **D1 → Edit** |
| A setting changed but the app did not | Settings apply on the next deploy. Secrets apply at once                          |
| The app works but its data is gone    | `database.id` is not the one you used before                                      |
| The new domain does not answer        | A new domain can take a few minutes                                               |

## Running locally

| What you see                    | Cause                                                             |
| ------------------------------- | ----------------------------------------------------------------- |
| The apps open but sign-in fails | DevAuth is not running. `pnpm dev:all` starts it                  |
| DevFlare shows no resources     | No Cloudflare account is connected. See [Cloudflare](/cloudflare) |
| DevRadar says "Disconnected"    | It has no GitHub App yet. See [GitHub](/github)                   |

## Reading the logs

```bash
pnpm cf:tail:auth
pnpm cf:tail:app
pnpm cf:tail:tools
pnpm cf:tail:radar
```

Still stuck? [Open an issue](https://github.com/Andersseen/devflare/issues). Report a vulnerability in private, as [SECURITY.md](https://github.com/Andersseen/devflare/blob/main/SECURITY.md) explains.
