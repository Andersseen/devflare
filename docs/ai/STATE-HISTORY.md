# STATE history

> Archive of `STATE.md` up to 2026-12-31, kept as written: it explains why
> things are the way they are. **Statements here may no longer be true.** The
> current status is in [STATE.md](STATE.md). Older session-log entries move
> here, newest first, under "Session log".

_Last updated: 2026-10-14 (spec 023)_

## 2026-12-31 — Second audit prompt

Second audit prompt finished: deploy from an empty account,
SDK checked from its tarballs (`scripts/check-sdk-consumers.mjs`), README,
security policy and templates. README screenshots use example data:
`scripts/readme-screenshots.mjs`.

## Branch & repo status

Verified directly against `git log --oneline -15`, `git branch --show-current`
and `gh pr list --state all --limit 15` on 2026-10-13. **This section has drifted before** (see
the 2026-08-10 / 2026-09-03 / 2026-09-11 lessons) from carrying forward a
previous write-up's claim instead of re-checking. **Standing rule: before
writing anything here, run `git log`/`git branch`/`gh pr list` yourself.**

- Work branch **`feature/devradar-automation-foundation`** (spec 023), cut from
  `main` at `5dfdfee` (PR #54, spec 022, merged 2026-10-13). PR open against
  `main`; not merged.
- DevRadar production is configured with the read-only GitHub App and its
  installation for all current and future repositories owned by `Andersseen`;
  a live manual sync verified 1 installation and 88 repositories. Cloudflare has the webhook secret and the
  endpoint now returns 401 for an unsigned request (configured, invalid
  signature), not 503 (missing configuration). GitHub's sudo verification is
  still pending before the same secret can be entered in the App settings.
- Newest merged changes: dashboard cleanup (`0d582c9`), #47 DevRadar
  foundation, #46 (`feature/dev-tooling`, spec 020), #45 (spec 019), #44
  (spec 018), #43, #42, #41 (`feature/updates`), #40
  (`feature/dev-auth-hardening`), #39, #38, #37. PR #32 CLOSED.
- **PR #32 (`feature/012-dev-auth-angular-ui`, "add optional DevAuth Angular
  UI") is CLOSED** as of 2026-09-04T09:15:31Z and superseded by PR #37.
- **PR #38 (`feature/dev-auth-sdk-polish`, MERGED 2026-09-12)** —
  everything built on top of the merged DevAuth Elements SDK this session:
  (a) real bugs found and fixed in the dogfooded SDK itself (global CSS
  token collision, the loading-skeleton width collapse, the fully-transparent
  account-menu panel, inconsistent slotted-menu-item styling — all in
  `libs/shared/dev-auth-elements`), (b) the `/dev-auth-sdk` showcase page
  moved into the `(app)` route group (it had no navbar/sidebar before — a
  real routing bug, not a styling one) and redesigned, (c) the dashboard's
  "Add Metadata" card repositioned, (d) the collapsed-sidebar icon-padding
  fix in `sidebar.component.ts`, and (e) the whole npm-publishing pipeline —
  see [docs/specs/015-dev-auth-npm-publishing.md](../specs/015-dev-auth-npm-publishing.md).
- **PR #39 fixed the PR #38 publish-pipeline follow-up**: the owner noticed no
  GitHub Release appeared after PR #38 merged; PR #39 switched CI to the
  combined `nx release` command so GitHub Releases are created.
- Production is current: the deploy for PR #23 succeeded at 2026-08-18T05:48Z
  and `wrangler d1 migrations list DB --env production --remote` reports nothing
  pending. Spec 010 adds migration `0004_cloudflare_oauth_client.sql`; spec 011
  adds migration `0006` — neither's remote-D1 application was reconfirmed this
  session (last confirmed: see 2026-08-18 / 2026-09-03 entries below).
- **Spec 010 is verified locally** (Settings → Integrations, save/clear round
  trip, sealed row in D1). Specs 006–009 are still unverified in a browser.
- **Production now has the fallback Cloudflare API token.** On 2026-08-25,
  `CLOUDFLARE_API_TOKEN` was copied from `apps/devflare/.dev.vars` into the
  DevFlare production Worker with `wrangler secret put CLOUDFLARE_API_TOKEN
--env production` (value never printed). `wrangler secret list --env
production` now reports `CLOUDFLARE_API_TOKEN`, `DEV_AUTH_ADMIN_TOKEN` and
  `DEV_AUTH_CLIENT_SECRET`. Production still has no
  `SECRET_ENCRYPTION_KEY`/`CLOUDFLARE_OAUTH_CLIENT_SECRET`, so the interactive
  OAuth connect flow is not configured yet; Cloud pages should run on the
  fallback API token.
- **`quartz-headless` is a new dependency** (spec 009). The app had only
  `@voltui/components`; the splitter behind the resizable sidebar comes from
  Quartz because Volt's own `volt-resizable` keeps no state to persist.
- **Image-domain tooling moved to Imageryx** (PR #34, merged 2026-09-10):
  `image-compressor` and `svg-optimizer` are removed — pages, `@org/core`
  services, barrel exports, `TOOLS` registry entries, and the
  `browser-image-compression` dependency. `bg-remover` deliberately stays.
  See the 2026-09-10 session-log entry for the full account, including the
  matching work on Imageryx (a separate repo, own branch — check that repo's
  own STATE/context doc for whether it has since merged; not reconfirmed
  from here this session).
- **Spec 017 is complete locally.** Cloudflare returns `pages.dev` before a
  custom hostname, so the dashboard prefers the custom host and the project
  detail renders every reported Pages URL. Worker list/detail API responses
  now also include a `workers.dev` host only after Cloudflare confirms that
  specific script is enabled. It also explicitly presents verified live
  Cloudflare-routed domains that the current token cannot list as Pages or
  Worker custom domains: Volt UI, Lumen Icons, and Angular Movement. Empty
  watched placeholders and Portfolio are omitted. (Superseded by spec 019:
  saved projects are now always listed, and name grouping only produces
  "discovered" suggestions.)
  A live account reconciliation confirms all 10 Pages projects and all 16
  Workers appear exactly once. DevFlare has 117 passing tests; format, lint,
  serial typechecks, the full test suite, and production build pass. See
  `docs/specs/017-custom-domain-links.md`.

## 2026-08-10 — first real browser walkthrough of prod auth, and what it found

STATE's own "Next steps" from 2026-08-09 said the migrated provider had never
been walked through a browser. It hadn't — and the first real attempt (by the
owner, against `auth.example.com`) surfaced a genuine bug that made
**both** GitHub sign-in and email/password sign-in look completely dead in
production, plus a separate local-only "GitHub gives an error" report and a
request to stop DevFlare's dashboard from rendering while signed out.

- **Root cause (fixed):** every `apps/dev-auth/src/pages/*.flow` page renders
  a bare classic `<script>` at the end of `renderLayout`'s body. The custom
  elements it depends on (`and-toast`, `and-input`, …) are registered by a
  `type="module"` script in `<head>` — and module scripts are always deferred,
  running only after the document finishes parsing, regardless of where they
  sit in the document. A classic inline script with no `src` executes
  synchronously the moment the parser reaches it, _before_ that deferred
  module has run — so `document.getElementById('toaster')` returns the raw
  unupgraded element, and `.present` doesn't exist on it yet.
  `login.flow`'s `showCallbackError()` IIFE calls `toaster.present(...)`
  unconditionally at the top of the script whenever the page loads with
  `?error=`, which is exactly what happens on the redirect back from a failed
  `/authorize` call. That call threw an uncaught `TypeError`, which aborted
  the rest of the script **before** `form.addEventListener('submit', …)` and
  `githubBtn.addEventListener('click', …)` ever ran — so neither button did
  anything, indefinitely, because the same script also never got a chance to
  strip `?error=` from the URL, so every reload re-triggered the crash. A
  native (unhandled) form GET submit is also why "sign in with email" visibly
  just reloaded `/login`. Fix: `<script>` → `<script type="module">` in all
  six pages that reference `toaster` (`login`, `signup`, `forgot`, `setup`,
  `consent`, `signed-in`) — module scripts execute in document order relative
  to each other, so by the time these run, the components module has already
  finished its synchronous `customElements.define()` calls. Recompiled via
  `compile-flow.mjs`. Verified end-to-end locally with Playwright against
  `pnpm dev:all`: email sign-in completes and lands back on DevFlare
  authenticated; the GitHub button now correctly POSTs to
  `/api/auth/sign-in/social` and navigates to GitHub (with an empty
  `client_id` locally, since there's no local GitHub OAuth App configured —
  expected, production has real credentials).
- **The local "GitHub gives an error" report was environmental, not a code
  bug:** the terminal in the report ran `nx run devflare:dev` directly, which
  only starts the Analog app (port 4200/5173) — not dev-auth. `pnpm dev:all`
  is what starts both (dev-auth on :8787). Confirmed: with `pnpm dev:all`, the
  full authorization-code round trip (DevFlare → dev-auth → GitHub or
  email/password → back to DevFlare) works locally.
- **Dashboard now requires login.** `apps/devflare/src/app/app.routes.ts`'s
  `''` (home) child route had no guard — the marketing/dashboard page and its
  "Welcome back, {user}" block rendered fully for signed-out visitors. Added
  `canActivate: [authGuard]` (same guard already used by `/deploy`,
  `/projects`, `/settings`). `/tools/*` is a set of sibling top-level routes,
  not a child of `''`, so it is unaffected and stays public. Verified with
  Playwright: signed-out `/` now redirects to `/login`; `/tools` still renders
  without a session; a full sign-in still lands back on `/` authenticated.
- Verified: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`
  all green (125 tests: 103 dev-auth + 16 devflare + 6 auth). Committed,
  merged (PR #15) and deployed 2026-08-10T07:01:21Z.

### The real production root cause: `devflare` was never a registered client

The script-ordering fix above did **not** actually fix production sign-in —
after it shipped, a real browser attempt against `auth.example.com`
still dead-ended (GitHub sign-in landed back on dev-auth's own `/` page
instead of DevFlare; email sign-in bounced back to `/login`). The first theory
here — "probably a stale tab replaying a cached `?error=invalid_client`" —
**was wrong**, and so was a second theory tried before this one ("the GitHub
resumption mechanism is fine, the user must have double-clicked" — that was
based on a _local_ trace only and never checked against production).

Caught live with `pnpm cf:tail:auth` while the owner reproduced it once,
cleanly, in production:

```
GET /api/auth/oauth2/authorize?...&client_id=devflare&...
GET /login?error=invalid_client&error_description=client_id+is+required
```

`client_id=devflare` was present on every attempt — the request never made it
past the provider's client lookup. `wrangler secret list --env production`
confirmed why: **`OAUTH_CLIENT_SECRETS` did not exist on the `dev-auth-prod`
Worker, and `DEV_AUTH_CLIENT_SECRET` did not exist on the `devflare` Worker.**
`devflare` is registered as `type: "web"` (confidential) in `OAUTH_CLIENTS`,
and `oauth-clients.ts`'s `parseOAuthClients` silently drops any confidential
client with no matching `OAUTH_CLIENT_SECRETS` entry (by design — see that
file's docstring). So the client was never in the registry, `/oauth2/authorize`
failed the `!client` check (which reuses the same `"client_id is required"`
message as the "no client_id at all" case — misleading, but that's the
plugin's wording, not this repo's), and **every** sign-in attempt, through
either method, failed at the very first hop — before any pending-authorization
context ever existed to resume. This was true from the original provider
migration deploy (2026-08-09) onward, not something this session's fixes
introduced or could have fixed on their own.

Fixed by generating one secret and setting it on both sides (`wrangler secret
put`, additive — neither var existed before):
`OAUTH_CLIENT_SECRETS={"devflare":"…"}` on `dev-auth-prod`,
`DEV_AUTH_CLIENT_SECRET=…` on `devflare`. Verified with a direct `curl` to
`/api/auth/oauth2/authorize?...&client_id=devflare&...`: before the fix, 302
to `/login?error=invalid_client`; after, 302 to `/login?...&sig=…` (a
correctly signed pending-authorization handoff). Rotated once more right
after (the first value had appeared in plaintext in this chat session) — same
verification, same result, second time with the value never printed anywhere
in the transcript (generated into a shell variable, piped straight into
`wrangler secret put`).

While in there: also rotated the long-known-compromised `BETTER_AUTH_SECRET`
(see "Known gaps" below — that gap is now closed) and cleared the `jwks` table
on `dev-auth-db-prod` (`wrangler d1 execute ... --command "DELETE FROM
jwks;"`, 1 row) so a fresh ES256 key pair gets minted encrypted under the new
secret. Verified `/api/auth/jwks` now serves a new `kid` and `/health` still
returns 200.

**Lesson for next time:** local-only reproduction is not sufficient evidence
for a "not a bug" conclusion on a provider/consumer pair that only fails in
one of the two environments — config that lives in Cloudflare secrets
(`wrangler secret list`) is invisible to any amount of source-reading or local
testing and has to be checked directly.

## dev-auth: a standalone OAuth 2.1 / OIDC identity provider

dev-auth is not "DevFlare's auth service". It is an identity provider that any of
the owner's apps — in any repository, on any domain — authenticates against.
DevFlare is one registered client; Imaginaryx is the worked example of a second.

**Migrated to `@better-auth/oauth-provider` (2026-08-09, uncommitted).** The old
`better-auth/plugins/oidc-provider` carries an explicit `@deprecated` in 1.6.26
("will be removed in the next major version"). better-auth went 1.6.11 → 1.6.26
(a patch bump inside the same minor; nothing else was upgraded) and the new
plugin came in at the same version.

- **Provider**: `@better-auth/oauth-provider` + `jwt` in
  `apps/dev-auth/src/auth.config.ts`. Authorization code flow, PKCE mandatory
  (S256 only — `plain` is now rejected at the schema, with a 400 rather than a
  redirect), ES256 tokens, JWKS at `/api/auth/jwks`. New for free with the
  migration: `/oauth2/revoke`, `/oauth2/introspect`, `/oauth2/end-session`
  (opt-in per client), RFC 9207 `iss` on the callback, and
  `/.well-known/oauth-authorization-server`. Both discovery documents are
  server-only inside the plugin, so `src/index.ts` mounts them at the issuer root.
  `createAuthOptions(env, database)` is still split from `createAuth(env)` so
  tests exercise the identical config on an in-memory DB; both are now async
  (the registry hashes client secrets) and memoised per isolate.
- **Client registry**: unchanged in principle, rebuilt underneath.
  `OAUTH_CLIENTS` (a wrangler var, in git: id/name/type/exact redirect URIs) +
  `OAUTH_CLIENT_SECRETS` (a Worker secret). The new plugin has **no in-memory
  `trustedClients` option** — it reads clients through the database adapter — so
  `src/client-registry.ts` wraps the adapter and answers the `oauthClient` model
  from configuration, refusing every write. Consequences: `oauthClient` in D1
  stays empty, no client secret is ever persisted, and deleting a client from
  config deletes it from the provider with no stale row behind it.
- **Client registration is closed by three independent locks**: the routes 404 in
  `src/index.ts`; `clientPrivileges: () => false` in `auth.config.ts` (the plugin
  otherwise only checks for a _session_ before letting `/oauth2/create-client`
  through); and the read-only client store. Any one can be removed without
  opening registration.
- **Schema**: migration `0003_oauth_provider_v2.sql`. `oauthApplication`,
  `oauthAccessToken` and `oauthConsent` are **renamed** to `*_legacy_oidc` (not
  dropped), and the new `oauthClient` / `oauthRefreshToken` / `oauthAccessToken` /
  `oauthConsent` are created. `user`, `session`, `account`, `verification` and
  `jwks` are untouched, so every account, password, linked GitHub identity, live
  session and signing key survives. Old-plugin access/refresh tokens stop being
  redeemable — unavoidable, costs one extra trip through the flow per consumer.
  Verified locally: 0000→0003 applies clean on a fresh miniflare D1, and the
  indexes land on the new tables (an index follows its table through a rename but
  keeps its name, so 0003 drops the three stale names first — without that
  `CREATE INDEX IF NOT EXISTS` would silently no-op).
- **`APP_URL` is gone.** It was the last DevFlare-specific assumption: a direct
  sign-in at dev-auth redirected to DevFlare, so "signed in to the provider"
  silently meant "signed in to DevFlare". `/` is now the provider's own signed-in
  page (identity + sign out, no dashboard) or a redirect to `/login`. Removed
  from `Env`, `wrangler.toml` (all three envs), `.env.example` and both auth
  pages. Authorization requests are unaffected — they return to the initiating
  client's registered redirect URI.
- **Flow resumption changed shape.** The old plugin parked the authorization
  request in an `oidc_login_prompt` cookie; the new one signs it into the login
  page's query string. `login.flow` / `signup.flow` now hand that string back as
  `oauth_query` on sign-in, sign-up and GitHub sign-in. A tampered one is refused.
- **New `/consent` page.** `consentPage` is a required option now. Unreachable
  for every client registered today (all first-party, all `skipConsent`), but
  wired to a real screen so a future non-first-party client fails closed rather
  than at a 404.
- **DevFlare is a consumer**: `src/server/lib/oidc.ts` +
  `routes/api/auth/{login,callback,session,logout,user}.ts`, with its own session
  in `app_session`/`app_user` (migration `0001_app_session.sql`). `app_user.id`
  is the provider's `sub`, so existing `projects.userId` rows still resolve.
  **Untouched by this migration** — it talks standard OAuth and never knew which
  plugin was behind it, which is the point.
- 103 dev-auth tests (41 provider-flow, 28 registry-parsing, 17 routing, 9
  read-only client store, 8 validation), all against the real better-auth
  instance via `createAuthOptions`.

## DevAuth consumer SDK: `@dev-auth/core` + `@dev-auth/angular`

The first stable headless DevAuth consumer SDK, built by auditing DevFlare's
existing OIDC client code (`server/lib/oidc.ts` was already framework-agnostic
— fetch + Web Crypto only, no h3 import) and extracting the genuinely reusable
protocol pieces rather than inventing a new API. At the time, kept inside the
existing `@org/*` scope rather than a new `@dev-auth/*` npm scope — no library
in this monorepo has a `package.json` today, so publication readiness was
documented, not built. **Superseded 2026-09-11**: a real `@dev-auth` npm org
now exists, so the TS path aliases for all three DevAuth SDK packages moved
to `@dev-auth/core`/`@dev-auth/angular`/`@dev-auth/elements` (see the DevAuth
Elements section below) — still not actually published, just aliased under
the name they'll eventually publish as.

- **`libs/shared/dev-auth-core`** (`@dev-auth/core`): framework-agnostic
  OAuth 2.1/OIDC client — `createDevAuthClient({issuer, clientId, clientSecret?,
redirectUri, scope?})` returning `.discover()`, `.createAuthorizationRequest()`,
  `.handleCallback()`, `.getUserInfo()`, `.logoutUrl()`. Discovery
  (`.well-known/openid-configuration`) is cached per issuer (10 min), falls back
  to dev-auth's conventional `{issuer}/api/auth/oauth2/*` layout on an
  unreachable/non-200 discovery endpoint (cached 30s, so an outage doesn't
  become a per-request fetch storm), but **throws** on an issuer mismatch —
  that's a spoofing signal, not an outage. Typed errors:
  `AuthorizationDeniedError` (provider `error=`), `InvalidStateError` (missing/
  mismatched state), `ProtocolError` (exchange/userinfo failure), `DiscoveryError`.
  36 tests. Two callers now: DevFlare's dev-auth client (below) and
  `apps/devflare/src/server/lib/cloudflare-oauth.ts` — a completely unrelated
  OAuth client (Cloudflare's own self-managed-OAuth API access, not identity)
  that was already reusing the same PKCE primitives by importing them from
  `oidc.ts`; it now imports them from here instead, which is what surfaced this
  as a real second consumer rather than a hypothetical one.
- **`libs/shared/dev-auth-angular`** (`@dev-auth/angular`) **generalized, not duplicated**: this
  library already _was_ the Angular consumer-session facade the task asked for
  (`user()`/`loading()`/`isAuthenticated()`/`signIn()`/`logout()` plus a route
  guard) — it just talked to a hardcoded `/api/auth` base path. Renamed
  `Auth`→`DevAuth`, `loading`→`isLoading`, `signIn`→`login` to match the
  requested signals-first API; added `provideDevAuth({basePath?})` (an
  `InjectionToken`, default `/api/auth`) so a future second consumer app isn't
  locked to that path. It does not and should not speak OAuth/OIDC — by the
  time Angular code can `inject(DevAuth)`, the server-side flow has already run
  and left behind only that app's own session cookie. Guards are documented as
  UX only, not a security boundary. Deleted a dead `@org/core` re-export shim
  (`export { Auth } from '@dev-auth/angular'`) that nothing imported. 17 tests (was 6).
- **DevFlare dogfoods it**: `server/lib/oidc.ts` shrank to just
  `resolveOidcConfig` (env/Cloudflare-binding reading — deliberately kept out
  of the SDK, since discovery/PKCE/state/exchange/userinfo/`safeReturnTo` are
  now `@dev-auth/core` re-exports) plus `getDevAuthClient(context)`.
  `routes/api/auth/login.ts` and `callback.ts` rewritten against
  `createAuthorizationRequest()`/`handleCallback()`, with the exact same
  external behavior and `/login?error=...` redirects as before (verified live,
  see below) — `oidc.spec.ts` keeps testing what's still actually local to this
  app (`resolveOidcConfig`); the protocol-level assertions moved to
  `dev-auth-core`'s own spec files rather than staying stale in two places.
- **One real integration trap, fixed**: Nitro's server bundle (the h3 routes,
  built separately from the client/SSR Vite build) does **not** inherit
  `nxViteTsPaths()` — no server route had ever imported an `@org/*` lib before,
  so this was invisible until now. Needed an explicit entry in
  `apps/devflare/vite.config.ts`'s `nitro.alias`, the same mechanism already
  used there for `colorthief`/`papaparse`. Anything else under `libs/shared/`
  that a future server route wants to import will hit the same wall.
- **Verified live** (`pnpm dev:all` + Playwright, 2026-09-03): logged out of
  DevFlare → `/login` → "Continue with DevAuth" → dev-auth (already had its own
  session + `devflare-dev` is `skipConsent`, so no credentials screen this
  round) → `/api/auth/callback` → new DevFlare session → authenticated
  dashboard showing "Test User" → logged out again, navbar back to "Sign In".
  Also drove both callback error paths directly: `?error=access_denied` →
  `/login?error=access_denied` renders "Sign-in was cancelled."; a bogus
  `?code=&state=` with no transaction cookie → `/login?error=invalid_state`.
  Did not additionally force dev-auth's own credentials screen (its session
  cookie from earlier testing was still live) — the code path that renders it
  is unchanged from before this migration.
- **`pnpm check` (format/lint/typecheck/test/build) is green**, `dev-auth`
  build unaffected (nothing there changed).
- **Not done, by explicit task scope**: no visual auth components, no
  Imageryx/Ally migration (DevFlare is the only dogfood consumer), no npm
  publication, no ID-token verification (identity comes from one userinfo
  call), no React/Vue/Astro or Analog-specific server adapters.

## DevAuth Elements: framework-agnostic visual SDK (`@dev-auth/elements`)

The first visual layer of the DevAuth SDK that isn't Angular-only: native
Custom Elements `<dev-auth-sign-in>`/`<dev-auth-user-button>`, built with
Flowview (internal-only template authoring) and `@andersseen/web-components`
(`and-card`/`and-button`/`and-icon`/`and-skeleton`/`and-menu-list`). Full
design rationale, verified technical decisions, and the accessibility/test
inventory: [docs/specs/014-dev-auth-elements.md](../specs/014-dev-auth-elements.md).

- **`libs/shared/dev-auth-elements`** owns a framework-agnostic
  `createAuthController()` — the session client (`fetch` against this app's
  own `/api/auth/{session,login,logout,user}`, never OAuth/token exchange)
  relocated out of `@dev-auth/angular`, where it used to be Angular-entangled.
  `@dev-auth/angular`'s `DevAuth` service now wraps one `AuthController` via a new
  `DEV_AUTH_CONTROLLER` injection token instead of fetching itself;
  `provideDevAuth({ controller })` lets an app share one instance between
  Angular's signals and the elements. `dev-auth-elements` deliberately does
  **not** depend on `@dev-auth/core` (the OAuth/token-exchange package)
  even though the `domain:dev-auth-sdk` Nx boundary would allow it.
- **Light DOM, not Shadow DOM** (composition components, not design-system
  primitives — `@andersseen/web-components` already owns Shadow DOM for its
  own pieces regardless). Since there's no shadow root, native `<slot>`
  would be inert, so `<dev-auth-user-button>`'s `menu-actions` extension
  point is hand-rolled: light-DOM children captured once at first connect,
  re-appended into a plain outlet `<div>` after each re-render.
- **Menu primitive verified against actual source, not assumed**:
  `and-dropdown`'s panel is entirely `items`-array-driven with no slot for
  custom content, so it couldn't host an identity header + separator +
  extensibility slot. Uses `and-menu-list` in its slotted mode instead
  (`role="menu"` only — its own doc comment says slotted mode doesn't manage
  focus), with open/close/positioning/outside-click/Escape/roving-tabindex/
  Arrow-Home-End keyboard nav hand-rolled (ported from PR #32's already-
  framework-agnostic logic).
- **Flowview is genuinely internal-only**: `.flow` → committed `.flow.js`
  (`render(context): string`, same pattern `apps/dev-auth` already uses,
  `scripts/compile-flow.mjs` ported as-is) + a generated sibling `.flow.d.ts`
  (needed once `@dev-auth/angular`'s `declaration: true` typecheck pulls the import
  in transitively). Each element does `this.innerHTML = render(state)` on
  real state transitions only — interactive state (menu open/close) stays
  owned by plain DOM/CSS so focus and `and-menu-list`'s own state are never
  torn down mid-interaction. `@flowview/dom`/`reactive`/`vite*` are not
  installed anywhere in this repo and are not used here either — confirmed
  before designing around them, not assumed from the task brief's framing.
- **SSR-safe by construction**: every element's class body lives inside its
  `defineDevAuth*()` registration function, not at module scope. Verified
  both by a dedicated spec importing the package under Vitest's `node`
  environment (no DOM globals) and by a real check: `curl
http://localhost:4200/` renders the literal `<dev-auth-user-button>` tag
  with no server error.
- **DevFlare dogfoods both elements**: `login.page.ts`'s Volt sign-in card →
  `<dev-auth-sign-in>`; `navbar.component.ts`'s Volt avatar/menu →
  `<dev-auth-user-button>` with a slotted Settings link, themed via
  `--dev-auth-*` CSS custom-property overrides mapped from DevFlare's own
  tokens. `app.config.ts` builds one `AuthController` at module scope
  (browser-guarded, same pattern as the existing Sentry init) and hands it
  to both `provideDevAuthElements()` and `provideDevAuth()`.
- **`@andersseen/web-components`/`@andersseen/icon` added as real root
  dependencies** — previously CDN-only (`apps/dev-auth`'s hosted pages),
  nowhere in this repo's actual dependency tree before this.
- **Verified live** (`pnpm dev:all`-equivalent + Playwright, 2026-09-11):
  full round trip — `/login` → "Continue with DevAuth" → dev-auth hosted
  form → `test@devflare.com` credentials → `/api/auth/callback` →
  dashboard, navbar shows "Account menu for Test User" with "TU" initials →
  menu opens with focus on the first item (Settings) → Escape closes and
  restores focus to the trigger → Sign out clears the session,
  `<dev-auth-user-button>` renders empty → navigating to `/projects`
  afterward correctly redirects to `/login` via `authGuard`. Zero console
  errors other than a pre-existing, unrelated `apps/dev-auth` favicon 404.
- **Tests**: 64 in `dev-auth-elements` (controller, identity fallbacks,
  registration/SSR-safety, both elements' state/attribute/slot/event/
  keyboard/focus/cleanup behavior), 11 in `auth` (rewritten against a fake
  `AuthController`), 108 pre-existing `devflare` unit tests unaffected, 21
  `devflare-e2e` `auth.spec.ts` tests across Chromium/Firefox/WebKit.
- **Not done, by explicit task scope**: UserProfile/SignUp/account-
  settings/org-switcher/MFA components, React/Vue/Astro wrappers, npm
  publication, Imageryx integration, new `@andersseen/web-components`
  primitives (confirmed no `and-avatar` exists — not invented here either).

## Hosting: Cloudflare Workers (deployed 2026-08-07)

The app and the auth service each run as a Cloudflare Worker, deployed from
`main` by `.github/workflows/deploy.yml`.

**Provisioned 2026-07-28** (account `0123456789abcdef0123456789abcdef`):

| Resource | Name                  | ID                                     |
| -------- | --------------------- | -------------------------------------- |
| D1       | `devflare-db`         | `00000000-0000-0000-0000-000000000000` |
| D1       | `dev-auth-db-prod`    | `00000000-0000-0000-0000-000000000000` |
| D1       | `dev-auth-db-staging` | `00000000-0000-0000-0000-000000000000` |

Migrations are already applied to all three D1 databases (remote).

Target domains: app `devflare.example.com`, auth
`auth.example.com`. They no longer need a shared parent domain: the
apps authenticate over OAuth and hold their own sessions, so no cookie is shared.

Key decisions and the traps behind them:

- Nitro preset `cloudflare-module`. **`compatibilityDate` in
  `apps/devflare/vite.config.ts` is load-bearing:** Nitro filters dev presets by
  it, `cloudflare-dev` requires ≥ 2025-07-15, and Analog hardcodes 2024-11-19.
  Lower it and local dev silently loses all bindings — every D1 query fails with
  "binding `DB` not found" while the build still passes.
- **Not** using `cloudflare.deployConfig`. It makes Nitro emit a merged config
  plus a `.wrangler/deploy/config.json` redirect, and wrangler refuses
  redirected configs that declare environments. `apps/devflare/wrangler.toml`
  therefore owns `main` and `[assets]` itself.
- App DB is D1 via db0's `cloudflare-d1` connector. The binding resolves lazily
  from `globalThis.__env__`, which Nitro sets both in production and (via
  `getPlatformProxy`) in dev — so one code path covers both and the route
  handlers needed no changes. `initDatabase()` DDL-at-import is gone; schema is
  in `apps/devflare/src/server/db/migrations/`.
- `src/server/lib/oidc.ts` reads its config from the Cloudflare binding first and
  only falls back to `process.env`, rather than trusting the unenv shim. (This
  was `auth-remote.ts` before the provider rework.)
- Browser-only tool deps cannot enter the Worker bundle. `colorthief` is aliased
  to its ESM build (the Node build reaches `sharp`); `papaparse` has no usable
  build (CJS + Blob-worker breaks Rollup's CJS transform) so it is aliased to
  `apps/devflare/shims/papaparse.server.mjs`, which throws if SSR ever calls it.
- `better-sqlite3` and the tracked, empty `data/devflare.db` are removed.

## Product split (spec 018, merged in PR #44)

The repo then held four products (five since spec 021); see
[docs/specs/018-split-devtools-app.md](../specs/018-split-devtools-app.md) and
the "Product map" in ARCHITECTURE.md.

- **DevTools** (`apps/devtools`, :4300) owns all 8 browser utilities, moved
  with `git mv` (pages + services + papaparse shim). At the split: anonymous,
  static (`static: true`, 9 prerendered routes), own shell and teal accent —
  superseded by spec 020 above. A build
  hook fails the build if a prerendered route has no `<h1>` — verified with a
  deliberate `window` access. `wrangler.toml` is assets-only; **no domain, no
  deploy job yet**.
- **DevFlare** is the project hub: nav = Projects + Cloud, Settings in the
  footer, one external DevTools link (`VITE_DEVTOOLS_URL`, dev default :4300).
  Home = project cards with latest Pages deployment; project detail =
  overview (live / repository / latest deployment), Resources, Deployments
  history (existing `/api/v1/cloud/pages/:name`). `/dev-auth-sdk` kept but
  out of nav. Old `/tools/*` → 302 to DevTools when `DEVTOOLS_URL` is set
  (set only for local dev in wrangler.toml; production falls back to `/`).
- `@org/core` holds only platform services. Nx `domain:devtools` rule blocks
  both cross-app directions (verified by a deliberate bad import).
- Design tokens moved to `libs/shared/ui/src/styles/theme.css`; both apps
  import them and override only the accent.

## DevRadar: GitHub monitoring (spec 021, `feature/dev-radar-foundation`, PR open)

See [docs/specs/021-dev-radar-foundation.md](../specs/021-dev-radar-foundation.md)
and [apps/dev-radar/README.md](../../apps/dev-radar/README.md).

- New fifth product `apps/dev-radar` (Nx `dev-radar`, tag `domain:dev-radar`,
  :4400) + `apps/dev-radar-e2e`. Worker + Static Assets like DevTools; own D1
  `dev-radar-db` (migration `0000_init.sql`, 9 tables); own DevAuth client
  (`dev-radar-dev` / `dev-radar`, registered in `apps/dev-auth/wrangler.toml`);
  own `dr_session`; access = DevAuth identity **and** `DEVRADAR_ALLOWED_USERS`
  (empty in production = nobody).
- GitHub App (read-only: Metadata, Contents, Pull requests, Actions) with a
  hand-written `fetch` + WebCrypto client — no Octokit. Webhooks (`installation`,
  `installation_repositories`, `push`, `pull_request`, `workflow_run`,
  `release`) are HMAC-verified over the raw body, claimed by delivery id and
  normalized into typed `DomainEvent`s → Activity. Budgeted sync (45 requests
  per run by default), manual **Sync now**, 6-hourly cron reconcile (Nitro task
  `radar:reconcile`, confirmed bundled into the Worker).
- Verified: format, lint (15 projects), typecheck, tests (DevRadar 204: CI
  state, webhook signature/idempotency/ordering, normalization, API mapping,
  pagination/rate-limit/retry/budget, sync, persistence on the real migration,
  guards, filters, key UI states), build, `wrangler deploy --dry-run`; E2E
  (`dev-radar-e2e` 93 = 31 × chromium/firefox/webkit; devtools-e2e 114;
  devflare-e2e 45) green. Webhook endpoint also exercised with real HMACs
  against the local D1.
- **Not verified against real GitHub or a real DevAuth round trip.** No GitHub
  App exists yet and nothing was sent to api.github.com; GitHub behaviour is
  covered by a fake `fetch` built from GitHub's documented shapes. Sign-in was
  verified up to the DevAuth boundary (PKCE redirect, forged state refused,
  allowlist 403) but not completed, because `OAUTH_CLIENT_SECRETS["dev-radar-dev"]`
  was not added to the (tracked) `apps/dev-auth/.dev.vars`.
- **Not deployed.** Production D1 id is a placeholder, the route is commented
  out, `OAUTH_CLIENT_SECRETS["dev-radar"]` and the GitHub App/secrets do not
  exist. Merging deploys DevAuth with the new `dev-radar` client entry, which
  it drops with a logged error until the secret exists. Manual steps: DEPLOY.md
  › DevRadar.
- DevFlare gained one external link (`VITE_DEVRADAR_URL`; local port in dev, no
  link in production builds without a value).
- Known gaps (README › Known limitations): CI = Actions runs only; no review /
  mergeability state; per-run budget means big accounts need several syncs.
- Seen while verifying: `devtools-e2e` is load-sensitive — once, right after
  heavy builds, two Wrangler Doctor specs timed out on a cold dev server and once
  the run aborted without a summary; unchanged code passes on rerun (3 clean
  uncached runs, plus pristine `main`). Cause not investigated.

## DevTools: local + connected tools (spec 020, merged in PR #46)

See [docs/specs/020-devtools-connected-foundation.md](../specs/020-devtools-connected-foundation.md)
and [apps/devtools/README.md](../../apps/devtools/README.md).

- DevTools moved from `static: true` to **Worker + Static Assets** (Nitro
  `cloudflare-module`). All 13 pages are still prerendered and served from
  Assets; the Worker answers `/api/*`, the short-link host and unknown paths.
  Worker bundle 749 KiB gzip (`wrangler deploy --dry-run`).
- Registry: categories `web | security | cloud | data | media`, `mode:
local | connected`. New local tools: OAuth / OIDC Inspector (URL checks,
  JWT decode never "verified", PKCE), Wrangler Config Doctor (rules pinned to
  Wrangler's schema by tests), Security Headers (shared analyzer), cURL ↔
  Fetch (shell lexer + acorn). Connected: Short Links (replaces the
  draft-only URL Shortener; `/url-shortener` redirects), Domain Inspector
  (DoH + SSRF-safe probe).
- DevTools is its own DevAuth client (`devtools-dev` local / `devtools`
  prod, registered in `apps/dev-auth/wrangler.toml`), own `dt_session`, own
  D1 `devtools-db` (`app_user`, `app_session`, `short_link`). Authorization:
  `DEVTOOLS_ALLOWED_USERS` (empty in production = nobody until set).
- Nx: `domain:devtools` may now depend on `domain:dev-auth-sdk`.
- SDK fix found in the security pass: `safeReturnTo` in `@dev-auth/core` and
  `@dev-auth/client` accepted `/\host` and `/<tab>/host`, which browsers
  resolve to `//host` (open redirect after sign-in, DevFlare included). Now
  rejected; needs an SDK release to reach external consumers.
- **Not deployed.** Production D1 id is a placeholder, domains are commented
  out, `OAUTH_CLIENT_SECRETS["devtools"]` is not set — merging deploys
  DevAuth with the new `devtools` entry, which it drops with a logged error
  until the secret exists. Manual steps: DEPLOY.md › DevTools.

## Project resources (spec 019, merged in PR #45)

See [docs/specs/019-project-resources.md](../specs/019-project-resources.md).

- A project owns N Cloudflare resources (pages, worker, d1, r2, kv) via the
  `project_resource` table (migration `0005`), keyed by the stable id
  (script / Pages / bucket name, D1 uuid, KV id). One owner per resource
  (unique index). `projects.cfType`/`cfName` are migrated into it and dropped.
- Links are verified against the connected account before they are written
  (`not-found` 422 vs `unverifiable` 403/503); only Cloud admins can link,
  anyone can unlink their own. Resolution states in the UI: available /
  missing / unverifiable — nothing is hidden, nothing unknown shows as "0".
- Dashboard: saved projects (counts from explicit links) + "Discovered in
  Cloudflare" (unowned Workers/Pages grouped by the old name heuristic,
  "Save as project"). Project page: Overview, Resources (link panel,
  suggestions, unlink), Deployments of owned Pages, Actions (edit, delete).
  Cloud lists/detail pages show the owning project or "Link to project".
- **Production migration runs on merge** (`deploy.yml` applies D1 migrations
  before the app deploy). Run the preflight duplicate query in spec 019 §6
  first: a resource claimed by two legacy projects makes 0005 fail (and roll
  back). Between the migration and the new Worker going live (the build
  step), the old Worker cannot PATCH links — a few minutes.

## UI shell (merged; nav superseded by spec 018)

Reworked the shell so the VoltUI adoption keeps the pre-VoltUI look:

- **Root cause of the visual regression:** `apps/devflare/src/styles.css` never
  imported `@voltui/components/themes.css`. That file carries the
  `@source '../fesm2022'` directive Tailwind v4 needs to scan the compiled
  component bundle — without it Tailwind skips `node_modules` and purges every
  utility used _inside_ Volt templates. `md:relative`, `w-72`, `bg-surface` and
  `text-foreground` were all absent from the built CSS, so the sidebar stayed
  `position: fixed` with no width and overlapped the main content.
- The import also supplies tokens the app never defined
  (`--surface-foreground`, `--scrollbar-thumb`, `--color-foreground`). The app's
  own slate/indigo palette is declared after it and still wins.
- Volt keys `dark:` off a `.dark` class; this app is driven by
  `prefers-color-scheme`. `styles.css` redeclares the `dark` variant to accept
  both so the existing `dark:` utilities keep working.
- New `components/shell-navigation.ts` is the single source of truth for the
  navbar sections, sidebar groups and the tool catalog.
- New `components/navbar.component.ts` (logo, Deployment/DevTools tabs, auth
  actions); the sidebar now renders only the active section's groups instead of
  one flat 14-item list.
- New `/tools` route (`pages/tools/(tools).page.ts`) so the DevTools tab has a
  landing page; card grid extracted to `components/tool-grid.component.ts` and
  shared with the home page.

## flowview pipeline for dev-auth pages (merged in `2138796`)

dev-auth's auth pages were migrated from inline HTML-in-TypeScript strings
(~800 lines deleted) to **flowview `.flow` templates**:

- `src/pages/*.flow` (8 pages since the provider migration added
  `consent.flow` and `signed-in.flow`), `scripts/compile-flow.mjs`,
  `scripts/watch-flow.mjs`, `src/types/flowview.d.ts`, `@flowview/runtime` dep.
- `pages/*.ts` are thin wrappers calling the compiled `render()` from
  `*.flow.js`; `wrangler.toml` runs the compile as its `[build] command`.
- **The Rust-binary requirement is gone** (2026-08-07). `compile-flow.mjs` now
  calls `@flowview/compiler`, the WASM compiler published on npm, so every
  machine and CI job can recompile after `pnpm install`. `flow-manifest.json`
  and its hash-staleness check were deleted along with it — the build always
  compiles for real, so outputs can no longer drift from their sources.
  Verified: the npm compiler reproduces the previously committed `.flow.js`
  byte for byte.

## What works today

- DevRadar (`pnpm dev:radar`, :4400): dashboard over a mirrored GitHub state;
  renders its **disconnected** state without GitHub credentials. See the
  DevRadar section above for what is and is not verified.
- DevFlare shell: navbar with Projects/Cloud sections, section-scoped sidebar,
  Settings footer, external DevTools link. `pnpm check` is green (spec 018).
- DevTools app: 8 tools at root URLs on :4300 (SEO simulator, QR, URL
  shortener, data converter, screen recorder, OG generator, palette,
  bg-remover). Image compressor and SVG optimizer live in Imageryx.
- Full auth flow in local dev: `pnpm dev:all`, then "Continue with DevAuth" at
  :4200 → authenticate at :8787 (email/password or GitHub) → back to :4200
  with DevFlare's own session. Verified end-to-end in a real browser
  (Playwright) against the migrated `@better-auth/oauth-provider` on
  2026-08-10 — see that section above. Not yet re-verified in production; see
  Next steps. Needs a matching client secret on both sides (see
  apps/dev-auth/README.md). `pnpm seed:user` test account
  (`test@devflare.com` / `TestPass123`).
- DevFlare's server-side half of that flow now runs through `@dev-auth/core`
  (a new, reusable headless consumer SDK) instead of duplicated protocol code,
  and its Angular auth facade (`@dev-auth/angular`) is the generalized adapter other
  apps could reuse. Re-verified live end-to-end 2026-09-03 — see "DevAuth
  consumer SDK" above.
- DevFlare's dashboard (`/`) now requires a session (`authGuard`), same as
  `/deploy`, `/projects`, `/settings`. Tools are no longer in DevFlare.
- Projects API (`GET/POST /api/v1/projects`, `GET/PATCH/DELETE
/api/v1/projects/[id]`), auth-gated, backed by Cloudflare D1 — locally via
  miniflare state in `.wrangler/`. The `{ rows }` envelope bug that broke the
  list and made single-project GET/DELETE always 404 is fixed (spec 005).
- **Cloud section (spec 005, verified against the real account 2026-08-14).**
  `/cloud`,
  `/cloud/storage` and per-resource detail pages read the account through
  `/api/v1/cloud/*`, which is admin-gated and holds `CLOUDFLARE_API_TOKEN`
  server-side. With no token configured every page shows a connect prompt
  rather than an error. With the token in `apps/devflare/.dev.vars` it lists 15
  Workers, 10 Pages projects, 9 D1 databases, 2 KV namespaces and 7 R2 buckets,
  with deployment history, Worker versions and working project links.
  **Every Pages project on this account is a direct upload (`ad_hoc`), not
  git-connected**, so Cloudflare has no source to rebuild and the Deploy button
  never appears — correctly. Rollback is offered and has not been fired.
- **Cloudflare in Settings → Integrations (spec 010, verified locally
  2026-08-18).** The connection (account, scopes, connect/disconnect) and the
  OAuth client itself, whose id and secret can now be entered from the UI and
  are stored sealed in D1 — `wrangler secret put` is no longer the only way to
  configure the client. Environment variables remain the fallback. Renders only
  for administrators, decided by `/api/v1/cloud/status`.

## Known gaps / not production-ready

- **No transactional email provider.** `sendVerificationEmail` in
  `auth.config.ts` only `console.log`s the URL, so nobody can complete a
  verification. Because of that `requireEmailVerification` and `sendOnSignUp`
  are both **off**, and access is gated by the `SIGNUP_ALLOWLIST` var instead
  (currently one address). Wiring up Resend/SES means turning both back on and
  widening or dropping the allow-list. The allow-list also covers GitHub
  sign-in: the address GitHub returns must be listed or account creation 403s.
- The Analog app has **no staging environment** — staging covers dev-auth only.
  Adding it needs a `devflare-db-staging` D1 plus an `[env.staging]` block.
  Staging also has no GitHub OAuth App: an App takes a single callback URL, so
  staging needs its own before `GITHUB_CLIENT_ID` can be set there.
- `deployments` table still exists for future history, but the manual deploy UI
  has been removed from the app surface. The Deployment section is now a
  personal Cloudflare projects dashboard.
- ng-primitives 0.110.2 logs `nativeElement.addEventListener is not a function`
  (from `NgpLabel`) on every SSR render of a page with a Volt form field. Noisy
  but non-fatal — the HTML still renders and e2e is green. Upstream issue.
- **`db.sql` returns `{ rows, success }`, not an array.** Fixed for the projects
  routes in spec 005 (`server/lib/project-rows.ts` reads the envelope in one
  place, with tests), but the shape is still a trap for any new route. It stayed
  invisible for as long as it did because `tsconfig.app.json` excludes
  `src/server/routes` — that code cannot be typechecked without Nitro's
  generated types, so `pnpm typecheck` never looks at it.
- **A `server/lib/<x>.ts` cannot share a name with a `server/routes/**/<x>/`directory.**`lib/projects.ts`imported from`routes/api/v1/projects/\*`breaks
the Nitro **dev** server for every route with`Could not resolve
  "../../../../lib/projects"`, while `nx build`resolves it fine — so the
failure only appears when the app is actually run. Hence`project-rows.ts`.
- The deprecated `oidc-provider` plugin is **gone** (2026-08-09) — dev-auth runs
  on `@better-auth/oauth-provider`. What remains from it: the three
  `*_legacy_oidc` tables, kept rather than dropped so nothing was destroyed in
  the same migration that renamed them. Dropping them is a later, deliberate
  step once their contents have been looked at.
- Routing is AnalogJS file-based routing. `provideFileRouter()` is wired in
  `app.config.ts`; authenticated routes live under the `(app)` route group, and
  guards/redirects belong in `routeMeta`.

## Next steps (owner's apparent intent — confirm before large work)

0. **DevAuth modular architecture is merged** (PR #36) — this item is done.
   Confirm migration `0006` (spec 011) actually reached remote D1, since
   that was still unconfirmed as of the last write-up that checked.
1. **Connect Cloudflare in production.** Everything else is in place: the
   OAuth client exists (`…`, both redirect URIs registered), the
   client id is in `[env.production.vars]`, and production runs the current
   code. Only the Worker secrets are missing — `wrangler secret put` is the
   one step an agent cannot take here (the permission classifier refuses it),
   so the owner runs, from `apps/devflare`:
   - `openssl rand -base64 32 | npx wrangler secret put SECRET_ENCRYPTION_KEY --env production`
     — nothing is sealed in production yet, so a fresh key is fine and does not
     have to match the local one. Note this is a _second_ key, unrelated to the
     dev-auth one in step 3.
   - Then either `npx wrangler secret put CLOUDFLARE_OAUTH_CLIENT_SECRET --env production`
     (the value is in `apps/devflare/.dev.vars`), or — once spec 010 is
     deployed — paste the same secret into Settings → Integrations, which stores
     it sealed in D1 and needs no deploy.
   - Then sign in as an admin, open Settings → Integrations or `/cloud`, press
     **Connect with Cloudflare** and approve the consent screen. That step is
     the owner's by definition.
   - Optional but recommended: `npx wrangler secret put CLOUDFLARE_API_TOKEN --env production`
     as the fallback credential (the same value as in `.dev.vars`; verified
     working against the live account on 2026-08-18). Cloudflare is not
     documented to return a refresh token to a self-managed client, so without a
     fallback the section can go dark 15 minutes after a grant and ask to be
     reconnected. Token scopes: Workers Scripts (Read), Cloudflare Pages (Edit),
     D1 (Read), Workers KV Storage (Read), Workers R2 Storage (Read).
     `CLOUDFLARE_ACCOUNT_ID` is already in `wrangler.toml`.
2. **Record the production client secrets somewhere durable** (password
   manager). This bit twice now: `wrangler secret put` replaces the whole
   `OAUTH_CLIENT_SECRETS` object, and Cloudflare secrets are write-only, so
   adding a fourth client means reproducing `devflare`, `imageryx` and
   `ally-dev` exactly. On 2026-08-21 `devflare` had to be **rotated** rather
   than reused because its value existed nowhere — and the replacement was
   generated into a shell variable and piped straight in, so it is once again
   unrecorded. The next client registration hits the same wall unless the three
   values are written down now.
3. **Set two Worker secrets before the Identity UI can do anything in
   production**, neither of which the spec 001–004 branch could set:
   - `ADMIN_API_TOKEN` on dev-auth **and** the same value as
     `DEV_AUTH_ADMIN_TOKEN` on DevFlare. Without it the Identity tab stays
     hidden — and since spec 005 the whole Cloud section goes with it, because
     `requireCloudAdmin` asks dev-auth who is an administrator rather than
     keeping a second list. Both show "Identity service unavailable".
   - `SECRET_ENCRYPTION_KEY` on dev-auth (`openssl rand -base64 32`). Without
     it GitHub credentials keep coming from the config vars and the settings
     API refuses to store a secret rather than storing it in the clear.
4. Wire up a transactional email provider, then re-enable
   `requireEmailVerification` / `sendOnSignUp`. Widening who may sign up no
   longer needs a deploy — it is the Access panel in Settings → Identity.
5. Password recovery for DevAuth needs that email provider too; there is no page for it.
6. Follow-ups this and earlier work surfaced but did not fix:
   - `VoltInput` has no `label` input, so every `label="…"` in
     `settings.page.ts` renders nothing. The Profile tab's fields are unlabelled
     as a result.
   - `/api/admin` (backup, stats) still uses `ADMIN_SECRET`, a machine token
     with no acting human, alongside the new user-attributed `/admin/*`. Two
     admin surfaces with different auth models is worth collapsing.
   - Nested `<volt-tabs>` inside another tab's content don't work correctly in
     the installed `ng-primitives` (0.110.2) — the inner panel's active state
     resolves against the outer tabset instead of its own. Identity's four
     sub-tabs work around it with a plain button row (see
     `identity-section.ts`); worth revisiting if a dependency bump fixes it.
7. **Recommended next SDK phase**: pick one real second consumer (Imageryx is
   the natural candidate — it already exists as a registered client) and
   migrate it onto `@dev-auth/core` **and** `@dev-auth/elements` to
   prove both abstractions actually portable rather than DevFlare-shaped.
   That's also the point at which a real Analog-specific server adapter or a
   genuine npm publication becomes worth deciding on, rather than
   speculating about now.
8. **Decide PR #32's disposition and commit/PR this session's DevAuth
   Elements work** (`feature/dev-auth-elements` — see "Branch & repo status"
   and spec 014). PR #32 is superseded, not merged into; recommended to
   close it once this work is reviewed, crediting the concepts this session
   reused from it.

## Session log

- **2026-12-31** — Personal configuration left the repository:
  `deploy/config.json` (ignored) → `pnpm deploy:configure` → one Wrangler file
  per app. `scripts/no-personal-data.test.mjs` keeps it out.
- **2026-12-31** — Audit phases 1 to 8, one pull request each. This file was
  rewritten and its history moved to `STATE-HISTORY.md`.
- **2026-10-14 — DevRadar v0.2.0: automation + Prompt Inbox (spec 023).**
  Opt-in per-user/per-repository rule ("when the default branch changes and CI
  passes for that exact commit, prepare a development prompt"), durable
  `automation_run`s bound to repository id + branch + SHA, a strict CI gate
  (`shared/automation.ts › evaluateCiGate`; required workflows, strict about
  cancelled/skipped, grace for not-yet-started, no CI ≠ success), a
  `radar:automation` Nitro task on cron `*/5 * * * *` (claim with lease token,
  ≤3 runs/tick, backoff ≤5 attempts, 48 h expiry, bounded GitHub reads),
  a deterministic prompt builder over a bounded read-only context snapshot,
  manual preparation with an explicit, recorded CI bypass, and a Prompt Inbox
  (list/filter/view/copy/read/dismiss, optional ChatGPT link that only
  navigates). **No AI model is called.** New: migration DevRadar `0002`
  (**apply to production D1**; also `0001` if still pending), the second cron
  trigger (created on next deploy), a new `AUTOMATION_RATE_LIMITER` binding (namespace 2104), 6 read-only GitHub endpoints in `GitHubApi`
  (no new App permission), optional `GITHUB_API_BASE_URL` for fakes/E2E only.
  Verified locally with fake GitHub only — **not** verified against real GitHub or
  a real webhook delivery (webhook secret entry on the App was still pending).
- **2026-10-13 — Dashboard customization (spec 022).** Persistent, per-user
  Edit dashboard in DevFlare (saved-project cards: groups, order, hide/restore;
  discovery identities editable, `WATCHED_PROJECTS` kept as the bootstrap seed;
  _Assign to project_ on discovered cards via the existing verified link API) and
  DevRadar (followed repositories: every total, PR list, activity, releases and
  the repository list are scoped to followed ones; Manage repositories;
  groups, pins, order). Shared `@org/dashboard-layout` library on
  `@quartz-headless/core@0.6.0`. New migrations: DevFlare `0006`, DevRadar
  `0001` — **apply both to production D1 before deploying** (`pnpm db:migrate`,
  `pnpm db:migrate:radar`). DevRadar also needs the new
  `PREFERENCES_RATE_LIMITER` binding (in `wrangler.toml`, namespace 2103).
  Verified: format, lint, typecheck, unit tests, builds, and the DevRadar and
  DevFlare Playwright suites on Chromium/Firefox/WebKit. Not verified: real
  touch devices, production D1, a real GitHub App with many repositories.
  Lesson: Quartz 0.6.0's `qzDraggableHandle` checks `event.target` (the
  draggable itself on `dragstart`), so a handle selector blocks every drag; and
  its sortable `index` is one-axis, wrong for grids — see the board component.

- **2026-10-13 — Expanded DevRadar's GitHub repository access.** Reused the
  existing GitHub tab, passed sudo verification, changed the
  `your-devradar` installation from one selected repository to **All
  repositories**, and saved it. DevRadar's live manual sync then showed 88
  repositories, 1 open PR, and no failing or running CI. The App remains
  read-only.

- **2026-10-13 — Configured DevRadar production GitHub access.** PR #53's
  branch now contains the production App id/slug and the fix that preserves
  Cloudflare Workers' `fetch` receiver (`globalThis`) when calling GitHub. The
  private key is the only remaining GitHub App key, and the App was initially
  installed only for `Andersseen/devflare` with read-only permissions. Loaded a new
  webhook secret into the production Worker; a live unsigned webhook request
  returns 401, proving the Worker no longer treats it as missing. A live
  manual sync completed with 1 installation and 1 repository. The GitHub App
  settings page still needs the owner's email verification code to enter the
  same webhook secret there.

- **2026-10-12 — Fixed the post-merge CI failure.** GitHub Actions run 114 for
  merge commit `5da04c6` failed only because
  `dashboard-projects.spec.ts` still expected three route-only watched projects
  after Ally was added with its verified domain. The actual result correctly
  includes `ally`; updated the expectation on branch
  `fix/ci-route-only-project-test` and committed `f43c54e`. The DevFlare app
  suite passes locally: 16 files, 195 tests; the changed file passes 26/26.
  Prettier and ESLint also pass. The deploy workflow's `verify` failure was the
  same `pnpm check` test failure, so deployment jobs were skipped as designed.

- **2026-10-12 — Fixed DevRadar production access policy.** The live browser
  flow authenticated successfully, then rendered the expected no-access page
  for `you@example.com`. Production `wrangler.toml` still had an empty
  `DEVRADAR_ALLOWED_USERS`, whose documented fail-closed behavior permits
  nobody. Added the owner's email to the production allowlist on branch
  `feature/devflare-project-grouping`; deployment is still required before the
  change affects the live Worker.

- **2026-10-12 — Rechecked the managed DevRadar OAuth client.** The live
  DevAuth admin view shows `dev-radar` as an active managed client with the
  exact production callback and the local `:4400` callback. A fresh public
  OAuth start now reaches DevAuth `/login` with a signed transaction, proving
  client registration and redirect validation work. A fresh browser flow then
  returns `auth_error=provider_error`, which is the token exchange/userinfo
  stage; the remaining likely mismatch is the one-time secret generated for
  the managed client versus DevRadar's production `DEV_AUTH_CLIENT_SECRET`.
  The example file is local-only and still correctly documents `dev-radar-dev`.
  A local `.dev.vars` inspection also found real credentials; none were copied
  into source or logs, and the affected GitHub App private key should be
  rotated because it was exposed during diagnostic output.

- **2026-10-12 — Corrected DevFlare project grouping and public URLs.** Added
  explicit `Duplex` aliases for `duplex-web` and `duplex-worker`, so they form
  one discovered project, and recorded the verified `https://ally.example.com`
  domain for `Ally`, whose live resource is currently a Worker not reporting a
  domain through the Cloudflare API. Added focused grouping/URL tests. Prettier,
  direct ESLint and the DevFlare app TypeScript check pass; Nx lint/test commands
  stalled without output in this environment, and the direct Vitest invocation
  could not resolve the `@org/core` alias outside the Nx/Vite executor.

- **2026-10-12 — Diagnosed DevRadar production sign-in failure.** A live
  request to `https://devradar.example.com/api/auth/login` sends the correct
  `client_id=dev-radar` and exact production callback to DevAuth, but DevAuth
  immediately redirects to `/login?error=invalid_client&error_description=client_id+is+required`.
  This is the provider's misleading response when the configured confidential
  client is absent from its effective registry; the production setup still
  requires `OAUTH_CLIENT_SECRETS["dev-radar"]` on DevAuth and the same
  `DEV_AUTH_CLIENT_SECRET` on DevRadar, followed by redeploying both as needed.
  The tracked production config also still has an empty
  `DEVRADAR_ALLOWED_USERS`, which must be set to the owner's DevAuth user id
  after the OAuth client is fixed. Public `/api/v1/overview` correctly returns
  401 while unauthenticated.

- **2026-10-12 — Fixed the first production CI failure for DevTools and
  DevRadar.** PR #49 merged the deploy jobs, but both failed at remote D1
  migrations with Cloudflare error 7404 because the production configs still
  used placeholder database IDs. Confirmed the account had neither database,
  created `devtools-db` and `dev-radar-db`, applied their initial migrations
  remotely, and committed the real IDs. Enabled the three production custom
  domain routes. Both production dry-runs pass with the real D1 bindings and
  assets. PR #50 is open; its GitHub CI is green for format, lint, typecheck,
  unit tests, build, E2E, and staging deployment. The actual production
  deploy remains intentionally gated by merging PR #50.

- **2026-10-12 — CI deployment jobs for DevTools and DevRadar.** On branch
  `feature/ci-deploy-devtools-radar` from `main`, added `deploy-tools` and
  `deploy-radar` jobs to `.github/workflows/deploy.yml`. Each waits for
  verification and DevAuth, then applies its production D1 migrations, builds
  and deploys its Worker. Updated deployment docs and Wrangler comments to
  describe the automated path and the one-time prerequisites. Committed as
  `40083a3` without a co-author trailer. Format/YAML checks, both production
  builds, both local D1 migration commands, and both Wrangler production
  dry-runs pass. The aggregate Nx `check` remains blocked by local graph
  construction; lint, typecheck, and test did not start. No Cloudflare
  deployment was run, and no PR was created.

- **2026-10-12 — Extracted dashboard project data and models.** The uncommitted
  DevFlare dashboard change now keeps `WATCHED_PROJECTS` in
  `dashboard-projects.data.ts` and the view contracts in
  `dashboard-projects.models.ts`; `dashboard-projects.ts` contains the
  grouping/transformation logic only and is 378 lines (previously 474).
  Existing behavior is preserved. Formatting, changed-file ESLint, DevFlare
  TypeScript, dashboard tests (24/24), and the production Vite build pass.

- **2026-10-12 — Production navbar links and multi-resource project grouping.**
  On `main`, uncommitted. Added public production build values for the
  DevTools and DevRadar navbar links, plus the production `DEVTOOLS_URL` used
  by legacy `/tools/*` redirects. Added explicit aliases so the discovered
  `strata-www` + `strata-sc-qualification` resources render as `Strata`, and
  `cv-builder` + `cv-builder-pdf` render as `CV Builder`, without broad prefix
  merging. Verified formatting, changed-file ESLint, DevFlare TypeScript,
  dashboard tests (24/24), and the production Vite build; the built bundle
  contains both public URLs. The global Nx lint/test commands stalled on the
  local daemon (`kill EPERM`) and were stopped; nothing was deployed.

- **2026-10-12 — Spec 021: DevRadar v0.1.0 foundation.** Branch
  `feature/dev-radar-foundation`, PR open. Added `apps/dev-radar` and
  `apps/dev-radar-e2e`; touched DevFlare only for the external link, DevAuth
  only for the two client registrations (and its `registered-clients.spec.ts`,
  which pins the exact production client set — it failed until updated).
  Found by tests while writing: the sync lease compared timestamps, so two
  callers in the same millisecond could both win (now a random token column).
  Full local CI chain run (format, lint, typecheck, test with coverage, build,
  e2e) — see the DevRadar section for numbers and the one flaky DevTools E2E
  observation. Needs from the owner: GitHub App, DevAuth secret, D1 id,
  allowlist, domain (DEPLOY.md › DevRadar).
- **2026-09-24 — Spec 020: DevTools curated toolkit + connected foundation.**
  Branch `feature/dev-tooling`, uncommitted. Verified: `pnpm check` green
  (format; lint 13 projects; typecheck 10; test 10 — DevTools 249, was 23;
  build DevFlare + DevTools with all 13 DevTools routes prerendered);
  `@dev-auth/core` + `@dev-auth/client` 39 after the `safeReturnTo` fix;
  DevAuth `registered-clients.spec.ts` parses the real `OAUTH_CLIENTS` of
  every environment. devtools-e2e 114 passed / 6 skipped on chromium,
  firefox, webkit; with DevAuth running + seeded user and
  `DEVTOOLS_E2E_AUTH=1`, the signed-in round trip passed on chromium (sign in
  → create → public 302 → edit → disable 410 → delete 404; Domain Inspector
  UI with a mocked API). Migration `0000_init` applied on local D1. Built
  Worker checked with `wrangler dev`: assets before Worker, dedicated
  short-link host 302/410/404/405 with `no-store`, `/api` passes through,
  production error bodies without stacks. Not done: deploy (manual, see
  DEPLOY.md › DevTools), a real Domain Inspector fetch in a deployed Worker,
  an e2e for the "access denied" state (unit-tested policy only).

- **2026-09-24 — Agentyx integration (Claude + Codex skills).** On `main`,
  uncommitted. `.agentyx.json` + `pnpm dlx @agentyx/cli install`: 37 skills into
  `.claude/skills` and `.agents/skills`, context7 added to
  `.codex/config.toml`; `.mcp.json`/`.claude/settings.json` reverted (the
  bootstrap hook resolves the wrong npm package). `.agentyx.lock.json` added to
  `.prettierignore`. Verified: `agentyx doctor` (77 managed files, 2 expected
  pending updates), `pnpm format:check` green. Details in WORKFLOWS › Agent
  tooling.
- **2026-09-24 — Spec 019: project resources (explicit ownership).** Branch
  `feature/project-resources` from `900ca8c`. Verified: `pnpm check` green
  (format, lint 13 projects, typecheck 10, test 10, build DevFlare + DevTools);
  unit tests DevFlare 191 (was 129 — migrations on `node:sqlite`, project API
  service over the real migrations, verification, grouping, UI components),
  core 19 (was 8), DevTools 23 unchanged; devflare-e2e 45/45 on chromium,
  firefox and webkit (new `project-resources.spec.ts`: link → dashboard count
  → unlink, multi-kind link, R2 permission). Migration 0005 applied on local
  D1 via wrangler/miniflare over legacy rows (links moved, trimmed, columns
  dropped, FKs on) and over a duplicate claim (fails, rolls back, nothing
  recorded). Not done: production migration (runs on merge), a signed-in
  browser walk against the live account. Found and fixed on the way: deleting
  a project with DevFlare-made deployments failed on the `deployments` FK;
  `aria-label` on `<volt-button>` does not reach the inner `<button>`.

- **2026-09-24 — Spec 018: DevTools split + DevFlare project-hub refocus.**
  See "Product split" above. Verified: `pnpm check` green (format, lint 13
  projects, typecheck 10, test 10, build DevFlare + DevTools);
  `nx run-many -t build` green for all 8 buildable projects; unit tests
  DevFlare 129, DevTools 23 (new), core 8; E2E cold, all three browsers,
  twice: devflare-e2e 36/36, devtools-e2e 60/60. Redirects checked on the
  built Worker with `wrangler dev` (dev env → :4300 paths; production env →
  `/`). Signed-in browser walk of Projects, a project detail with deployment
  history, and Cloud against the live account. Fixed on the way: the old nav's
  broken `/tools/converter|recorder|shortener` links (mapped in the redirect),
  unregistered `folder`/`file` icons in the R2 browser, a shared Vite
  `cacheDir` and late dependency discovery that made cold E2E runs flaky, an
  SSR crash in the palette page (colorthief's Node build). Still dev-only
  noise, predating this work: `NG0203 cdk-dir-doc` and ng-primitives
  `addEventListener` errors logged by the Vite dev SSR (not in builds).

- **2026-09-23 — Cloudflare-only hub inventory completion (Spec 017).** Queried
  the connected Cloudflare account read-only and reconciled its exact inventory:
  10 Pages projects, 16 Workers, and four Worker custom domains. The dashboard
  now keeps every Cloudflare resource exactly once, rejects saved projects that
  are not linked to a live Cloudflare resource, and removes Portfolio and Quartz
  from its watched list. Added regression coverage for the complete inventory
  and duplicate saved links. DevFlare has 117 passing tests; format, lint, all
  nine typecheck targets, the full test suite, and the production build pass.
  This is local, uncommitted work and has not been deployed.
