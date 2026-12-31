# STATE — Current status snapshot

> **Load this at the start of every session.** It is the hand-off note between
> sessions and between agents.
>
> **How to update (mandatory when you finish meaningful work):** rewrite the
> sections below to match reality; do not append. Keep this file under 150
> lines and the session log at 5 entries: move older ones to
> [STATE-HISTORY.md](STATE-HISTORY.md). Facts you checked only.

_Last updated: 2026-12-31 (third audit prompt, phase 8)_

## Branch & repo status

Run `git log`, `git branch` and `gh api repos/andersseen/devflare/pulls`
before trusting this section; it has drifted before.

- `main` is at `218c365`. Merging to it **deploys all four apps to production
  and applies their D1 migrations** (`deploy.yml`). Opening a pull request
  against `main` deploys DevAuth to staging (`staging.yml`).
- The audit of December 2026 is one pull request per phase, none merged:
  #56 sign-in, #57, #58 DevAuth, #59 DevRadar, #60 DevFlare hub (migration
  `0007`), #61 DevTools, #62 accessibility, and phase 8 (this file).
- #62 already contains #56 to #61, and phase 8 contains #62. Merging them one
  by one means solving three conflicts that #62 has solved:
  `docs/ai/ARCHITECTURE.md`, DevRadar's `store.spec.ts` and DevFlare's
  `(home).page.ts`.
- CI is pinned to `ubuntu-24.04`: `ubuntu-latest` moved to 26.04, which the
  pinned Playwright does not support.

## Where things run

| App                | Production                | Local   |
| ------------------ | ------------------------- | ------- |
| DevFlare           | `devflare.example.com`    | `:4200` |
| DevTools           | `devtools.example.com`    | `:4300` |
| DevRadar           | `devradar.example.com`    | `:4400` |
| DevAuth            | `auth.example.com`        | `:8787` |
| Cloudflare Connect | not deployed, placeholder |         |

Short links are served from `go.example.com` by DevTools. Only DevAuth has a
staging environment.

## What works today

- **DevAuth**: OAuth 2.1 / OIDC provider on `@better-auth/oauth-provider`, with
  email and GitHub sign-in and an allowlist for new accounts.
- **DevFlare**: saved projects with their Cloudflare resources, deployments,
  redeploy and rollback; import and grouping of discovered resources
  ([spec 024](../specs/024-import-and-group.md)); a Cloud section over Workers,
  Pages, D1, KV and R2; dashboard customization; Identity administration.
- **DevTools**: 11 local tools and 2 connected ones (Short Links, Domain
  Inspector). Local tools send nothing to any server.
- **DevRadar**: GitHub mirror through a read-only App, activity, automations and
  the Prompt Inbox. No AI model is called.
- **The three web apps**: a title and one `<h1>` per page, a real 404 for
  unknown addresses, `robots.txt`, and axe (WCAG 2.1 A and AA) over every page
  at 1280 and 390 px, light and dark (`a11y.spec.ts` in each `*-e2e`).

## Known gaps

- **DevTools sign-in fails in production** with `invalid_client`: the `devtools`
  client is not registered in DevAuth. `node scripts/check-login.mjs
https://devtools.example.com` proves it (PR #56). Owner step.
- `DEVTOOLS_ALLOWED_USERS` is empty in production, so nobody can use the
  connected tools until `allowedUsers` in the owner's deployment configuration
  holds their DevAuth user id.
- `deploy.yml` deploys nothing until the `production` environment has a
  `DEPLOY_CONFIG` secret. Add it before merging the change that introduced it.
- GitHub does not sign webhooks for DevRadar until the App has the webhook
  secret; until then only **Sync now** and the 6-hourly reconcile update it.
- No transactional email, so `requireEmailVerification` and `sendOnSignUp` are
  off and there is no password recovery page.
- Screen Recorder loses the recording when **Stop** is pressed (owner asked).
- axe does not reach the connected tools once signed in, nor DevFlare's
  Identity panel: both need a running DevAuth.
- The `analytics_events` table has no reader; ask the owner before dropping it.
  The same goes for the three `*_legacy_oidc` tables in DevAuth.
- DevAuth's machine-token `/api/admin` lives next to the user-attributed
  `/admin/*`; collapsing them is an open question for the owner.

## Traps

- Volt's dialogs and popovers write `color-scheme: light` on themselves when no
  `[voltTheme]` surrounds them, so never build a colour on `light-dark()`: use
  `@variant dark` (see `theme.css`).
- Volt runs on its Quartz engine: import from `@voltui/components/quartz` only
  (lint enforces it). `@angular/cdk` must stay a direct dependency: without it
  the dev server loads Angular twice while rendering and fails with NG0203.
- `volt-button` takes `[aria-expanded]` and `[aria-controls]` as inputs; with
  `[attr.…]` they stay on the wrapper and no screen reader hears them.
- `volt-card-content` with no header above it needs `class="pt-6"`.
- `db.sql` returns `{ rows, success }`, not an array.
- `server/lib/<x>.ts` must not share its name with a
  `server/routes/**/<x>/` directory: the Nitro **dev** server breaks and the
  build does not.
- Volt inputs (`@voltui/components` 1.0.1) have no `label` input: write a
  `<label for>` or `volt-form-field` with `volt-label`. Bind the id
  (`[id]="'name'"`); a static `id` stays on the host too and `<label for>` finds
  the host first. `VoltInput` and `VoltSwitch` accept `ariaLabel`.
- Nested `<volt-tabs>` do not work with the installed ng-primitives; Identity
  uses a row of buttons.
- ng-primitives logs `nativeElement.addEventListener is not a function` on the
  server for pages with a Volt form field. The page still renders.
- Production secrets are write-only and `OAUTH_CLIENT_SECRETS` is replaced
  whole: register new clients from Settings → Identity instead.

## Next steps

1. Owner: register the `devtools` client, add the `DEPLOY_CONFIG` secrets (with
   `allowedUsers` filled in), and enter the webhook secret in the GitHub App.
2. Owner: approve merging the audit pull requests.
3. Owner: decide where `apps/docs` is hosted; nothing deploys it yet. Migrate to
   Lumen Icons once its missing icons are published.
4. Decide what to remove among the unused parts listed in the phase 8 pull
   request.

## Session log

- **2026-12-31** — Third prompt, phases 7 and 8: Analog 2.9.8 and `apps/docs`
  (Doqs, static, search, Markdown copies, `llms.txt`). `lucide-angular` stays
  until Lumen Icons publishes the 14 icons it lacks; do not mix both families.
- **2026-12-31** — Third prompt, phase 6: Angular Movement on dialogs, menus,
  toasts (`libs/shared/shell/src/lib/motion.ts`) and card reordering, under
  250 ms and off with `prefers-reduced-motion`.
- **2026-12-31** — Third prompt, phase 5: app switcher, theme choice, Ctrl/⌘ K
  palette, `Confirm` and toasts in `libs/shared/shell`; DevRadar's filters live
  in the address; DevTools' strip of tools became the palette.
- **2026-12-31** — Third prompt, phase 4: DevRadar's controls are Volt's, and
  "Needs attention" links to the failed run (`listCiRuns`, `runsToLookAt`).
- **2026-12-31** — Third prompt, phase 3: no sidebar, Cloud tabs with filters in
  the address, failed deployments first, projects as a list, deployments under
  their resource. Discovered resources are grouped only from `/import`.
