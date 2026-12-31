---
title: Cloudflare
description: Connect the account whose projects DevFlare shows, and what it can do there.
group: Guides
order: 7
---

Deploying DevFlare to an account does not let it read that account. You connect it afterwards, in one of two ways.

## With the Connect button

Create an OAuth client in your Cloudflare account, once. The command needs an API token with the **OAuth Clients Write** permission, which you can delete afterwards:

```bash
CF_ADMIN_TOKEN=… ./scripts/create-cloudflare-oauth-client.sh <account-id> devflare.example.com
```

It prints an id and a secret. The id goes in `cloudflareOauthClientId` of `devflare`, in `deploy/config.json`. The secret goes to the Worker:

```bash
pnpm cf:app secret put CLOUDFLARE_OAUTH_CLIENT_SECRET
```

Deploy again, open DevFlare and connect the account under **Settings → Integrations**. The credentials are encrypted with `SECRET_ENCRYPTION_KEY` before they are stored.

## With a token

A read-only API token works without the button. Give it to DevFlare as a secret:

```bash
pnpm cf:app secret put CLOUDFLARE_API_TOKEN
```

With a read-only token you can see everything, but redeploying fails.

## Projects

DevFlare lists what the account has. A project is a group you make with those resources:

1. Open **Import projects** and choose the resources that belong together.
2. Give the project a name.
3. Open it to see its address, repository, resources and deployments.

Deleting a project in DevFlare removes the group, never the resources in Cloudflare.

## What changes production

Only two actions do, and both ask first: **Redeploy**, which builds the production branch again, and **Rollback**, which puts an earlier deployment back. Redeploy needs a Pages project connected to a repository.
