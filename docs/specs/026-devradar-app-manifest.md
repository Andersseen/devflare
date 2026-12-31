# 026 — Creating DevRadar's GitHub App from a manifest

| Field   | Value                                   |
| ------- | --------------------------------------- |
| Status  | Draft (assessment; nothing implemented) |
| Branch  | —                                       |
| Created | 2026-12-31                              |
| Updated | 2026-12-31                              |

## 1. Summary

Whether [GitHub's manifest flow](https://docs.github.com/en/apps/sharing-github-apps/registering-a-github-app-from-a-manifest)
should replace the fourteen fields somebody fills in by hand to run DevRadar.

## 2. How it works

A page posts a JSON manifest (name, webhook address, permissions, events) to
GitHub. The person confirms the name; GitHub creates the App and returns to our
address with a temporary code. Exchanging it once, within an hour, returns the
App id, its slug, the webhook secret and the private key.

## 3. Options

|                      | By hand (today)                                            | Manifest served by DevRadar                                                    | Manifest from a local command                                           |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| What the person does | Fills in fourteen fields, downloads a key, copies 4 values | One button                                                                     | `pnpm radar:app`, one button in the browser                             |
| Mistakes it avoids   | None: a missing webhook secret broke production            | All of them                                                                    | All of them                                                             |
| Where the key goes   | A download folder, then the Worker                         | DevRadar receives it and has to store it: D1, encrypted, or a Cloudflare token | From GitHub to memory to `wrangler secret bulk`. Never on disk or in D1 |
| New risk             | —                                                          | A page that can replace the App's credentials; breaks "no key in D1"           | A server on `127.0.0.1` for a few minutes, with a random `state`        |
| Permissions          | Whatever the person ticks                                  | Fixed: read-only Metadata, Contents, Pull requests, Actions                    | The same                                                                |

## 4. Recommendation

The **local command**. It keeps the rule that no GitHub key is stored in the
database or reaches the browser, fixes the permissions as read-only, and creates
both secrets, so the webhook can no longer be left unsigned. About 150 lines and
no new dependency. The guide by hand stays for those who prefer it.

An existing App is not touched: a manifest only creates new ones.
