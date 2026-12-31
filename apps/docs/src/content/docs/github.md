---
title: GitHub
description: Connect DevRadar to your repositories with a read-only GitHub App, and sign in with GitHub.
group: Guides
order: 6
---

GitHub appears in two places, and they are independent: DevRadar reads your repositories through a **GitHub App**, and DevAuth can offer **Sign in with GitHub** through an OAuth App.

## DevRadar's GitHub App

The App belongs to your account and only reads. Create it in GitHub under **Settings → Developer settings → GitHub Apps → New GitHub App**.

| Field                     | Value                                |
| ------------------------- | ------------------------------------ |
| Callback URL, Setup URL   | Empty                                |
| Webhook                   | Active, with the address below       |
| Webhook secret            | The output of `openssl rand -hex 32` |
| Where can it be installed | Only on this account                 |

The webhook address is your DevRadar's:

```text
https://devradar.example.com/api/github/webhook
```

Give it these repository permissions, all **Read-only**: Metadata, Contents, Pull requests and Actions. Subscribe it to Push, Pull request, Workflow run and Release.

Generate a private key and give both secrets to DevRadar:

```bash
pnpm cf:radar secret put GITHUB_APP_PRIVATE_KEY < your-app.private-key.pem
pnpm cf:radar secret put GITHUB_WEBHOOK_SECRET
```

The App's id and its URL name go in `githubAppId` and `githubAppSlug` of `dev-radar`, in `deploy/config.json`. Then deploy, open DevRadar, choose **Settings → Install the GitHub App** and press **Sync now**.

Without the webhook secret DevRadar still works, but it only updates when you press **Sync now** and every six hours.

> [!TIP]
> GitHub cannot reach `localhost`. While you develop, use **Sync now** or a tunnel.

[DevRadar's README](https://github.com/Andersseen/devflare/blob/main/apps/dev-radar/README.md) explains each permission.

## Sign in with GitHub

Create an [OAuth App](https://github.com/settings/applications/new) with this callback:

```text
https://auth.example.com/api/auth/callback/github
```

Enter its id and secret in DevFlare, under **Settings → Identity**.

The list of allowed emails applies to GitHub accounts too.
