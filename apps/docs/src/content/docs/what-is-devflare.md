---
title: What DevFlare is
description: Four apps you host on your own Cloudflare account, and what each one needs.
group: Start
order: 1
---

DevFlare is a dashboard over your own Cloudflare account. It groups your Workers, Pages, D1, KV and R2 into projects and shows, for each one, its address, its repository and its last deployment.

The repository holds three more apps. You can run them with it or without it.

| App          | What it does                                                                   | Needs                                     |
| ------------ | ------------------------------------------------------------------------------ | ----------------------------------------- |
| **DevFlare** | Projects, deployments and Cloudflare resources                                 | DevAuth and a Cloudflare connection       |
| **DevTools** | Eleven tools that run in the browser, plus short links and a domain inspector  | Nothing. DevAuth for the last two         |
| **DevRadar** | Pull requests, CI, releases and activity of the GitHub repositories you follow | DevAuth and your own read-only GitHub App |
| **DevAuth**  | The sign-in service the others use. Your own applications can use it too       | Nothing                                   |

Each app is one Cloudflare Worker with its own D1 database. No app reads another's database, and all of them sign in through DevAuth.

## What it is not

- **It is not a hosted service.** You deploy it, and your data stays in your account.
- **It has one owner.** There are no teams or roles, and it works with one Cloudflare account.
- It does not build your projects: Cloudflare or your CI does.
- It has no logs, health checks or alerts.
- DevRadar supports GitHub only and sends no notifications.

## Where to go next

- [Run it on your machine](/local-setup): three commands.
- [Deploy it](/deployment): you need a domain in Cloudflare, except for DevTools alone.
- [Use DevAuth in your own app](/use-devauth).
