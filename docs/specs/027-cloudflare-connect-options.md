# 027 — Cloudflare Connect: installer or central service

| Field   | Value                                   |
| ------- | --------------------------------------- |
| Status  | Draft (comparison; nothing implemented) |
| Branch  | —                                       |
| Created | 2026-12-31                              |
| Updated | 2026-12-31                              |

## 1. Summary

`apps/cloudflare-connect` is a placeholder for deploying things in **somebody
else's** Cloudflare account. Two ways to do it, compared.

- **A. Installer.** A command (or a **Deploy to Cloudflare** button) that the
  client runs with their own sign-in. We never see a credential.
- **B. Central service.** The client authorizes us with OAuth; we keep their
  refresh token and act on their account from our server.

## 2. Comparison

|                       | A. Installer in the client's account                                          | B. Central service                                                                      |
| --------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Credentials we hold   | None                                                                          | One refresh token per client, with write access                                         |
| If we are breached    | Nothing of theirs is reachable                                                | Every client's Workers and databases are                                                |
| Updates               | The client runs it again, or pulls                                            | We push them                                                                            |
| Seeing what they have | Only what they send us                                                        | Always                                                                                  |
| Stops working when    | The client loses their account                                                | A token expires or is revoked, our service is down, a scope changes                     |
| What we must build    | Little: `deploy/config.json` and the scripts of this repository already do it | Registry of grants, encryption and rotation of keys, revocation, audit, limits, support |
| Legal weight          | Software they run                                                             | We process their data: contract, incident notice                                        |
| Fits                  | People who self-host                                                          | Clients who pay so as not to touch Cloudflare                                           |

## 3. Recommendation

**A**, and only when there is somebody to install it. It reuses the work of the
deployment guide and holds nothing that can be stolen. B only makes sense as a
managed product with paying clients; it needs its own spec and threat model.

Meanwhile the placeholder has no code worth keeping. Removing it was already
proposed (pull request 63).
