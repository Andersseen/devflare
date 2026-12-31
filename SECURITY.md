# Security

## Report a vulnerability

Report it in private through
[GitHub's form](https://github.com/Andersseen/devflare/security/advisories/new),
not in a public issue or pull request. Say which app it affects, how to
reproduce it and what somebody could do with it. Leave out real tokens and other
people's data.

One person maintains this project. Expect a first answer within a week and,
once it is confirmed, a fix before the details are published.

## Versions

Only the latest commit on `main` receives fixes. There are no maintained older
versions.

## What counts

Most useful: signing in as somebody else, reading or changing another user's
data, getting a secret or Cloudflare token out of a Worker, an OAuth flow that
sends a code to the wrong place, webhooks accepted without a valid signature,
and a local DevTools tool that sends data anywhere.

Test on your own copy ([local setup](README.md#quick-start)), never on somebody
else's deployment. Load tests and automated scan reports with no demonstrated
effect do not count.

## If you deploy it

- Secrets go in Cloudflare (`pnpm deploy:secrets`), never in
  `deploy/config.json` or in the repository.
- Leaving `signupAllowlist` empty lets anybody create an account.
- Early history of this repository contains a local development file of DevAuth.
  Never reuse a value from it.
