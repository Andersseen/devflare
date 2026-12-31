<div align="center">

# DevFlare

**A project dashboard on top of your own Cloudflare account.**
Plus three companion apps you can run with it or without it: developer tools, a
sign-in service and a GitHub monitor. You host all of it on Workers and D1.

[![CI](https://github.com/Andersseen/devflare/actions/workflows/ci.yml/badge.svg)](https://github.com/Andersseen/devflare/actions/workflows/ci.yml)
[![Deploy](https://github.com/Andersseen/devflare/actions/workflows/deploy.yml/badge.svg)](https://github.com/Andersseen/devflare/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Angular](https://img.shields.io/badge/Angular-21-dd0031?logo=angular&logoColor=white)](https://angular.dev)
[![AnalogJS](https://img.shields.io/badge/AnalogJS-2.9-ff4081)](https://analogjs.org)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)

[Try DevTools](https://devtools.andersseen.dev) · [Install](#quick-start) · [Deploy your own](DEPLOY.md) · [Limits](#limits) · [Security](SECURITY.md)

<img src=".github/assets/screenshot-devflare-projects.png" alt="DevFlare's Projects page with example data: what failed first, then one row per application with its address and last deployment" width="100%">

</div>

---

## The apps

| App                           | What it does                                                                                            | For whom                                                                | Needs                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------- |
| **DevFlare** `apps/devflare`  | Groups your Workers, Pages, D1, KV and R2 into projects: address, repository, last deployment, redeploy | One person with several projects on one Cloudflare account              | DevAuth and a Cloudflare connection       |
| **DevTools** `apps/devtools`  | Eleven tools that run in the browser, plus short links and a domain inspector                           | Anybody; the browser tools need no account                              | Nothing. DevAuth for the last two         |
| **DevRadar** `apps/dev-radar` | Open pull requests, CI, releases and activity of the repositories you follow; prepares prompts to paste | Somebody who maintains several GitHub repositories                      | DevAuth and your own read-only GitHub App |
| **DevAuth** `apps/dev-auth`   | OAuth 2.1 / OpenID Connect provider with sign-in and sign-up pages, and an SDK                          | Whoever runs the apps above, or wants one sign-in for apps of their own | Nothing                                   |

`apps/cloudflare-connect` is an empty placeholder: it answers a health check and
nothing else.

In this repository "DevFlare" alone means the dashboard, not the whole. Each app
has a README with its scope: [DevFlare](apps/devflare/README.md),
[DevTools](apps/devtools/README.md), [DevRadar](apps/dev-radar/README.md),
[DevAuth](apps/dev-auth/README.md).

### DevTools

Local tools send nothing anywhere: no upload, no account, no request to a
server.

| Category | In the browser                                                                  | With a server                  |
| -------- | ------------------------------------------------------------------------------- | ------------------------------ |
| Web      | SEO Simulator · QR Code Studio · cURL ↔ Fetch                                  | Short Links · Domain Inspector |
| Security | OAuth / OIDC Inspector · Security Headers                                       |                                |
| Cloud    | Wrangler Config Doctor                                                          |                                |
| Data     | Data Converter (JSON ⇄ CSV)                                                     |                                |
| Media    | Screen Recorder · Social Card Designer · Cinematic Palette · Background Remover |                                |

<img src=".github/assets/screenshot-devtools.png" alt="DevTools home: local tools grouped into Web, Security and Cloud" width="100%">

### DevRadar

It reads GitHub through a read-only App and keeps a copy in its own database. The
prompts it prepares are filled-in templates: no AI model is called.

<img src=".github/assets/screenshot-devradar.png" alt="DevRadar overview with example repositories: followed repositories, open pull requests, failing CI, recent releases and activity" width="100%">

## Limits

- **One owner, one Cloudflare account.** There are no teams or roles, and the
  dashboard's account is shared by whoever administers it. It is not a hosted
  service.
- DevFlare has no analytics, logs, health checks or alerts, and it does not
  build your projects: Cloudflare or your CI does.
- DevRadar supports GitHub only and sends no notifications.
- DevAuth has no password recovery yet, and sends no email.
- The interface is in English.
- The `@dev-auth/*` packages are not on npm yet; inside this repository they are
  used through path aliases.
- You need a domain in Cloudflare to deploy, except for DevTools alone.

## Architecture

```
Browser ──► DevFlare (Analog/Nitro Worker)        devflare.example.com
              │  /api/auth/*   ── OIDC ─────────► DevAuth (Hono Worker)
              │  /api/v1/*     ── h3 handlers ──► D1  devflare-db
              │  /api/v1/cloud ── Cloudflare API (owner's account)
              │  /tools/*      ── 302 ──────────► DevTools (when DEVTOOLS_URL is set)

Browser ──► DevTools (Worker + Static Assets)       devtools.example.com
              │  /api/auth/*   ── OIDC (own client) ► DevAuth
              │  /api/v1/*     ── connected tools ─► D1  devtools-db
              │  short links   ── 302 ─────────────► destination

Browser ──► DevRadar (Worker + Static Assets)       devradar.example.com
              │  /api/auth/*   ── OIDC (own client) ► DevAuth
              │  /api/v1/*     ── dashboard ───────► D1  dev-radar-db
              │  /api/github/webhook ◄── GitHub App (HMAC-verified)
              │  GitHub API    ── read-only App installation, server side

Databases: DevAuth → identity · DevFlare → projects/infra · DevTools → its
session + short links · DevRadar → its session + mirrored GitHub state.
No app reads another's database.

DevAuth ──► D1 dev-auth-db-prod (users, sessions, OAuth)
```

No app imports another; shared code goes through
`libs/shared/*`. Full map and dependency rules:
[docs/ai/ARCHITECTURE.md](docs/ai/ARCHITECTURE.md).

Locally: DevFlare on `localhost:4200`, DevTools on `:4300`, DevRadar on `:4400`
and DevAuth on `:8787`. In production, the domains you choose.

## Tech stack

| Layer          | Technology                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------- |
| Meta-framework | [AnalogJS 2.9](https://analogjs.org) (Vite + Nitro; SSR for DevFlare, prerender for DevTools) |
| UI             | [Angular 21](https://angular.dev) — standalone, zoneless, signals                             |
| Components     | [Volt UI](https://volt-ui.andersseen.dev) (`@voltui/components`)                              |
| Styling        | [Tailwind CSS 4](https://tailwindcss.com), shared tokens in `libs/shared/ui`                  |
| Monorepo       | [Nx 22](https://nx.dev) + [pnpm](https://pnpm.io)                                             |
| Auth           | [better-auth](https://better-auth.com) on [Hono](https://hono.dev)                            |
| Data           | [Cloudflare D1](https://developers.cloudflare.com/d1/) via [db0](https://github.com/unjs/db0) |
| Hosting        | [Cloudflare Workers](https://workers.cloudflare.com) + Static Assets                          |
| Testing        | [Vitest](https://vitest.dev) + [Playwright](https://playwright.dev)                           |

## Quick start

**Requirements:** Node.js 22+, pnpm 10.

```bash
pnpm install
pnpm local:setup          # secrets, databases and test user; safe to repeat
pnpm dev:all              # DevAuth :8787 · DevFlare :4200 · DevTools :4300 · DevRadar :4400
```

Open <http://localhost:4200> and sign in with `test@devflare.com` /
`TestPass123`. The same account signs
in to DevTools (<http://localhost:4300>), whose local tools need no account, and
to DevRadar (<http://localhost:4400>). `pnpm check:local` proves all three.

Secrets go to `apps/*/.dev.vars`, which Git ignores. An existing one is never
replaced or printed.

| Script           | Starts                               |
| ---------------- | ------------------------------------ |
| `pnpm dev:all`   | All four                             |
| `pnpm dev:auth`  | DevAuth only → :8787                 |
| `pnpm dev:app`   | DevFlare only → :4200                |
| `pnpm dev:tools` | DevTools only → :4300                |
| `pnpm dev:radar` | DevRadar only → :4400                |
| `pnpm dev:docs`  | This documentation as a site → :4500 |

## Scripts

Everything runs from the repo root — the Cloudflare scripts wrap
`wrangler --cwd`, so there is never a `cd`.

| Script                  | Description                                                                     |
| ----------------------- | ------------------------------------------------------------------------------- |
| `pnpm check`            | format → lint → typecheck → test → build                                        |
| `pnpm build`            | Build DevFlare, DevTools and DevRadar (`build:app`/`build:tools`/`build:radar`) |
| `pnpm db:migrate:local` | Apply D1 migrations locally                                                     |
| `pnpm deploy:dry`       | Build and validate every configured app, ship nothing                           |
| `pnpm deploy:all`       | Deploy DevAuth, then the rest                                                   |
| `pnpm cf:tail:app`      | Live DevFlare production logs                                                   |
| `pnpm cf:app <args>`    | Any Wrangler command on the deployed DevFlare                                   |
| `pnpm cf:tools <args>`  | The same for DevTools                                                           |
| `pnpm cf:radar <args>`  | The same for DevRadar                                                           |

`pnpm build:docs` builds the documentation in `apps/docs`: a static site with
search, a Markdown copy of every page and an `llms.txt` for coding assistants.

Run `pnpm check` before opening a PR — CI runs the same gates plus E2E.

## Repository layout

```
devflare/
├── apps/
│   ├── devflare/            # Project hub: Analog app + Nitro server → Worker
│   ├── devflare-e2e/        # Playwright E2E for DevFlare
│   ├── devtools/            # Developer tools: Analog + Nitro → Worker, own D1
│   ├── devtools-e2e/        # Playwright E2E for DevTools
│   ├── dev-radar/           # GitHub monitoring: Analog + Nitro → Worker, own D1
│   ├── dev-radar-e2e/       # Playwright E2E for DevRadar (seeds its own local D1)
│   ├── dev-auth/            # Identity provider: Hono + better-auth + D1
│   ├── docs/                # Documentation site: Markdown, static, with search
│   └── cloudflare-connect/  # Placeholder for the Cloudflare authorization broker
├── libs/
│   ├── shared/core/         # @org/core — DevFlare platform services
│   ├── shared/ui/           # @org/ui — shared primitives + design tokens (theme.css)
│   ├── shared/dev-auth-*/   # @dev-auth/* — DevAuth consumer SDK (not on npm yet)
│   └── deploy/              # @org/deploy — DevFlare's Pages direct-upload helpers
└── docs/
    ├── ai/                  # Architecture, conventions, workflows, state
    └── specs/               # Spec-driven development records
```

## Conventions

- **Standalone Angular only** — no NgModules. Pages use `export default class`.
- **Signals over RxJS** for component state; `inject()` over constructor injection.
- **Business logic out of pages** — DevFlare's in `@org/core`, DevTools' in
  colocated services under `apps/devtools/src/app/tools`.
- **Local tools stay in the browser.** Only connected DevTools tools use its server.
- **Apps never import apps.** Enforced by Nx `domain:*` tags.
- Server routes use h3 `defineEventHandler`, with `db.sql` tagged templates —
  never string-concatenated SQL.

Full detail in [AGENTS.md](AGENTS.md) and [docs/ai/CONVENTIONS.md](docs/ai/CONVENTIONS.md).

## Deployment

[DEPLOY.md](DEPLOY.md) goes from an empty Cloudflare account to the four apps
running. Your domains, ids and people go in one file that Git ignores:

```bash
cp deploy/config.example.json deploy/config.json   # your values
pnpm deploy:dry                                    # build and validate, ship nothing
pnpm deploy:all                                    # migrate and deploy
```

GitHub Actions can do the same on every push to `main`.

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
Report a vulnerability in private, as [SECURITY.md](SECURITY.md) explains.

## License

[MIT](LICENSE) © [andersseen](https://github.com/Andersseen)
