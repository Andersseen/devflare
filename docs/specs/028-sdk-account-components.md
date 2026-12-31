# 028 — SDK components for sign-up and profile

| Field   | Value                           |
| ------- | ------------------------------- |
| Status  | Draft (proposal, nothing built) |
| Created | 2026-12-31                      |
| Updated | 2026-12-31                      |

## 1. Summary

`@dev-auth/elements` has two elements: `<dev-auth-sign-in>` and
`<dev-auth-user-button>`. This lists what an application still has to write
itself for registration and profile, and in which order it is worth adding.

## 2. Rule that decides what fits

A consumer application never sees a password: credentials are typed only on
DevAuth's own pages. An element may **send** somebody to DevAuth or **show** the
application's own session. It must not collect a password or call DevAuth's
account API from another origin.

## 3. Proposal

| Order | Element                     | What it does                                                  | Needs first                                                                    |
| ----- | --------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1     | `<dev-auth-sign-up>`        | Starts the same OAuth flow, landing on DevAuth's sign-up page | DevAuth honouring `prompt=create`; the client and `/login` route passing it on |
| 2     | `<dev-auth-profile>`        | Read-only card: name, email, picture, verified or not         | Nothing: the session already has it                                            |
| 3     | `<dev-auth-manage-account>` | Link to an account page in DevAuth                            | That page, which does not exist: name, password, sessions, delete account      |
| 4     | `<dev-auth-verify-notice>`  | Tells a user with an unverified email what to do              | Mail delivery in DevAuth (the session already carries `emailVerified`)         |

Not proposed: a password form or a password reset form inside applications (they
break the rule above), and organisation or role management.

## 4. Order of work

The profile card is the only one that depends on nothing. The account page in
DevAuth is the piece with most value and most risk, so it deserves its own spec.
