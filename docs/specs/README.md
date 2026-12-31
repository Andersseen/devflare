# Spec-Driven Development (SDD)

Every non-trivial change (new tool, new endpoint, schema change, refactor touching
3+ files) gets a spec **before** any code is written. Trivial fixes (typos, one-file
bugs) don't need one.

## Why

Specs let a human review the plan cheaply, keep AI agents on-rails across
sessions, and leave a record of _why_ something exists. The spec is the contract;
the code is the implementation of it.

## Workflow

1. **Create** `docs/specs/NNN-short-slug.md` from [\_TEMPLATE.md](_TEMPLATE.md).
   `NNN` = next free number (001, 002, …).
2. **Fill sections 1–6** (the _what_ and _how_). Stop. **Get the spec approved**
   by the owner before writing code — post it, ask, wait.
3. **Implement task by task** (section 7). Check off tasks as you complete them
   — the checklist is the cross-session progress tracker. Small commits,
   one logical step each.
4. **Verify** using section 8 — actually run the app/tests, don't just build.
5. **Close**: set Status to `Done` in the header, add a completion note in
   section 9, and update [../ai/STATE.md](../ai/STATE.md).

## Rules for agents

- If you're implementing and there is no spec: write one first (steps 1–2).
- If reality diverges from the spec mid-implementation: **update the spec**, note
  the change in section 9, then continue. Never let spec and code silently drift.
- One spec = one PR/branch (`feature/NNN-short-slug`) whenever possible.
- Keep specs short. A spec longer than ~150 lines usually means the change should
  be split into two specs.

## Index

| #   | Spec                                                                                                    | Status                                                        |
| --- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 001 | [Hybrid OAuth client registry](001-hybrid-client-registry.md)                                           | Done                                                          |
| 002 | [OAuth client admin API](002-client-admin-api.md)                                                       | Done                                                          |
| 003 | [Provider settings: GitHub + access](003-provider-settings.md)                                          | Done                                                          |
| 004 | [DevFlare admin UI for dev-auth](004-devflare-admin-ui.md)                                              | Done                                                          |
| 005 | [Cloudflare account](005-cloudflare-account.md)                                                         | Done                                                          |
| 006 | [Pages direct upload](006-pages-direct-upload.md)                                                       | In progress (code complete; awaiting live verification)       |
| 007 | [Cloudflare OAuth connect](007-cloudflare-oauth-connect.md)                                             | In progress (code complete; needs the OAuth client)           |
| 008 | [R2 bucket browser](008-r2-bucket-browser.md)                                                           | In progress (code complete; needs a browser check)            |
| 009 | [Resizable sidebar](009-resizable-sidebar.md)                                                           | In progress (code complete; needs a browser check)            |
| 010 | [Cloudflare account in Settings](010-cloudflare-settings.md)                                            | In progress (verified locally; needs a deploy)                |
| 011 | [Identity control plane: Users, Sessions, Providers](011-identity-control-plane.md)                     | In progress (verified locally; needs a deploy)                |
| 012 | DevAuth Angular UI (`@org/auth-ui`) — open PR #32, `feature/012-dev-auth-angular-ui`, not on `main` yet | In progress (unmerged)                                        |
| 013 | [DevAuth ecosystem: modular architecture foundation](013-dev-auth-modular-architecture.md)              | Done                                                          |
| 014 | [DevAuth Elements: framework-agnostic visual SDK](014-dev-auth-elements.md)                             | Done                                                          |
| 015 | [Publish the DevAuth SDK to npm](015-dev-auth-npm-publishing.md)                                        | In progress (packaging + CI done; first real publish pending) |
| 016 | [DevAuth SDK hardening](016-dev-auth-hardening.md)                                                      | In progress                                                   |
| 017 | [Prefer and expose custom deployment domains](017-custom-domain-links.md)                               | Done                                                          |
| 018 | [Split DevTools out of DevFlare; refocus DevFlare on projects](018-split-devtools-app.md)               | Done (DevTools deployment is follow-up)                       |
| 019 | [Project resources: explicit ownership of Cloudflare infrastructure](019-project-resources.md)          | Done                                                          |
| 020 | [DevTools: curated toolkit + connected tools foundation](020-devtools-connected-foundation.md)          | Done (verified locally; deployment is manual follow-up)       |
| 021 | [DevRadar v0.1.0: GitHub monitoring foundation](021-dev-radar-foundation.md)                            | Done (verified locally with a fake GitHub; needs owner setup) |
| 022 | [Persistent dashboard customization (DevFlare + DevRadar)](022-dashboard-customization.md)              | Done (verified locally; migrations to apply in production)    |
| 023 | [DevRadar v0.2.0: repository automation + Prompt Inbox](023-dev-radar-automation.md)                    | Done (verified locally with a fake GitHub; needs owner setup) |
| 024 | [Import and group projects; discovery groups as data](024-import-and-group.md)                          | Done                                                          |
| 025 | [The owner's account needs a one-time code](025-owner-signup-code.md)                                   | Draft (waiting for the owner)                                 |
| 026 | [DevRadar's GitHub App from a manifest](026-devradar-app-manifest.md)                                   | Draft (assessment)                                            |
| 027 | [Cloudflare Connect: installer or central service](027-cloudflare-connect-options.md)                   | Draft (comparison)                                            |
| 028 | [SDK components for sign-up and profile](028-sdk-account-components.md)                                 | Draft (proposal)                                              |

(Keep this table updated — it's how agents discover active work.)
