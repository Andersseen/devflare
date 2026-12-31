---
title: Configuration
description: The one file that makes a deployment yours, and where secrets go.
group: Deploy
order: 4
---

Everything that identifies your deployment is in `deploy/config.json`. Git ignores it. The editor completes and checks it through its schema.

```bash
cp deploy/config.example.json deploy/config.json
pnpm deploy:configure
```

`pnpm deploy:configure` turns it into one Wrangler file per app. Callback addresses, sign-in clients and the links between apps come from the domains, so there is nothing else to keep in step. The deploy commands run it for you.

## Settings

| Setting               | What goes there                                                        |
| --------------------- | ---------------------------------------------------------------------- |
| `cloudflareAccountId` | The id printed by `pnpm exec wrangler whoami`                          |
| `apps`                | The apps you want. Delete the others                                   |
| `worker`              | The Worker's name                                                      |
| `domain`              | Where it is served. The first deploy creates the DNS record            |
| `database`            | Name and id of its D1 database                                         |
| `signupAllowlist`     | Emails that may create an account. **Empty lets anybody in**           |
| `adminEmails`         | Emails that administer DevAuth. Empty means nobody                     |
| `extraClients`        | Your own applications that [use DevAuth](/use-devauth)                 |
| `shortLinkDomain`     | Where DevTools serves short links                                      |
| `allowedUsers`        | Who may use DevTools' connected tools and DevRadar. Empty means nobody |

> [!CAUTION]
> Changing a database id later points the app at another, empty database. The old one keeps its data, but the app no longer sees it.

## Secrets

Secrets never go in that file. Locally they are in `apps/*/.dev.vars`, which `pnpm local:setup` creates. In production they belong to each Worker:

```bash
pnpm deploy:secrets                       # creates the required ones
pnpm cf:auth secret put GITHUB_CLIENT_SECRET   # adds or changes one
```

Keep the two `SECRET_ENCRYPTION_KEY` values in a password manager. If you lose one, what it encrypted cannot be read and has to be entered again.

[DEPLOY.md](https://github.com/Andersseen/devflare/blob/main/DEPLOY.md#every-secret) lists every secret and what it is for.

## The links between apps

The app menu in the header lists the other apps you configured. An app that is not in your configuration does not appear.
