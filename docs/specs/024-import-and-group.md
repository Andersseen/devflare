# 024 — Import and group projects; discovery groups as data

- **Status**: Done (production migration 0007 applies on deploy)
- **App**: DevFlare

## Problem

Turning an account into projects meant opening each discovered card and saving
it, one by one. The groups that joined several Workers into one card were a list
in the source, so only a commit could change them.

## Decisions

- **`/import`** proposes projects from every unowned resource and creates them
  together, after an explicit confirmation. Until then the page writes nothing.
- The proposal is a pure function (`import-plan.ts`), in this order: what the
  projects that exist already suggest, the user's discovery groups, then the
  remaining Workers and Pages by **name** (`andersend-api` and `andersend-www`
  share `andersend`) and by **domain** (`api.shop.example.com` and
  `shop.example.com`). A domain that carries several applications as subdomains
  does not join them. Databases, buckets and namespaces join the application
  whose name they start with; what fits nowhere is listed as "Left out".
- Creation reuses `POST /projects` and the verified link endpoint, one resource
  at a time. What fails stays on screen, tied to the project already created, so
  a retry never makes a duplicate.
- **Discovery groups live only in D1** (`discovery_identity`, now with
  `domains`). Migration 0007 writes, for every existing user, the groups they
  were seeing; edits and removals made before are kept. A new installation
  starts with none.
- A `PUT` of the groups is the whole list. A list without `domains` comes from a
  page opened before this change and is refused, because saving it would delete
  the groups it leaves out.

## Non-goals

Changing anything on Cloudflare; importing without confirmation.

## Verification

`import-plan.spec.ts`, `dashboard-store.spec.ts`, `migrations.spec.ts` and
`apps/devflare-e2e/src/import.spec.ts`.
