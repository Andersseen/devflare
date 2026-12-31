# 025 — The owner's account needs a one-time code

| Field   | Value                              |
| ------- | ---------------------------------- |
| Status  | Draft (waiting for the owner's OK) |
| Branch  | `feature/025-owner-signup-code`    |
| Created | 2026-12-31                         |
| Updated | 2026-12-31                         |

## 1. Summary

Creating a DevAuth account with an address in `ADMIN_EMAILS` will require a
code that only somebody with access to the deployment's Cloudflare account can
produce. It works once and expires in 30 minutes.

## 2. Problem / Motivation

DevAuth sends no email, so it cannot check that an address belongs to whoever
types it. An administrator is simply the account whose address is in
`ADMIN_EMAILS`. Between the first deploy and the owner's sign-up, anybody who
finds `https://auth.example.com/signup` and guesses the owner's address becomes
the administrator: they choose where the authorization codes of every app are
delivered. The sign-up allowlist does not help, because that address is in it.

The same happens later, whenever a second administrator is added to the list
before they have an account.

An installation whose administrators already have accounts is not exposed.

## 3. Goals & Non-goals

- **Goals**
  - Nobody can create an administrator's account with a password without a valid
    code, on the first day or later.
  - The owner gets the code with one command and needs no email provider.
  - Existing accounts and ordinary sign-ups notice nothing.
- **Non-goals**: email verification, invitations for ordinary users, password
  recovery, roles in the database.

## 4. Design

**User flow**

1. `pnpm owner:code` creates a random code of 128 bits, stores
   `<expiry>.<SHA-256 of the code>` in the Worker secret `OWNER_CODE`, and prints
   a link: `https://auth.example.com/signup#code=…`.
2. The owner opens it and signs up. The page takes the code from the fragment
   (which browsers do not send to servers, so it reaches no log) and posts it in
   a header with the sign-up.
3. The account exists, so the code is spent: another sign-up with that address is
   refused as a duplicate. The command's last line suggests deleting the secret.

**Rule.** In `databaseHooks.user.create.before`, which every way of creating an
account goes through: if the address is in `ADMIN_EMAILS`, then

| How it is created | Decision                                                            |
| ----------------- | ------------------------------------------------------------------- |
| Password          | A valid, unexpired code, compared in constant time. Otherwise `403` |
| GitHub            | Allowed: GitHub only hands over addresses it has verified           |

With no `OWNER_CODE`, no administrator can sign up with a password: it fails
closed, and the error names the command.

**Files**

| File                                  | Change                                                    |
| ------------------------------------- | --------------------------------------------------------- |
| `apps/dev-auth/src/lib/owner-code.ts` | Parse, expire and compare                                 |
| `apps/dev-auth/src/auth.config.ts`    | Call it from the hook                                     |
| `apps/dev-auth/src/pages/signup.flow` | Send the code from the fragment; explain the error        |
| `scripts/owner-code.mjs`              | Create the code and put the secret through standard input |
| `scripts/local-setup.mjs`             | Give the seeded administrator a code                      |

No migration: "used" is the fact that the account exists.

**Alternatives considered**

- _A row in D1 with a `used` flag_: needs a migration and a transaction for
  something the unique address already guarantees.
- _A code printed in the Worker's logs on first start_: logs are read by more
  people and kept longer than a terminal.
- _Create the account from the command line_: the owner's password would pass
  through a shell and its history.

## 5. Risks

| Risk                                                         | Answer                                                                                                   |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| The code is guessed                                          | 128 bits, 30 minutes and the existing limit of 10 attempts a minute per IP                               |
| It leaks from the terminal or the browser's history          | It expires, and it is worthless once the account exists                                                  |
| The administrator's account is deleted within the 30 minutes | The code works again until it expires. Deleting the secret closes it                                     |
| The owner is locked out                                      | They run the command again; it needs their Cloudflare account, which already controls everything         |
| A GitHub account with that address is taken over             | It would sign in today as well. Not made worse                                                           |
| Somebody already holds the owner's address                   | The code cannot undo it. The guide says to check Settings → Identity → Users, and to delete the intruder |
| `ADMIN_EMAILS` differs in case or spaces                     | Reuse `parseAdminEmails`, which already normalises both                                                  |

Until this exists, the guide asks the owner to sign up right after deploying.

## 6. Test plan

`apps/dev-auth`: an administrator's address without a code, with a wrong one,
with an expired one and with a valid one; the second use; an ordinary address
without a code; GitHub; no `OWNER_CODE`. In a browser: the link signs the owner
up and the code is in no request URL. `pnpm local:setup` on a clean clone.

## 7. Tasks

- [ ] 1. The owner approves this spec
- [ ] 2. `owner-code.ts`, the hook and their tests
- [ ] 3. The sign-up page
- [ ] 4. The command, `local:setup` and `DEPLOY.md`
- [ ] 5. Quality gates, `docs/ai/STATE.md` and the index

## 8. Verification results

## 9. Log / Deviations
