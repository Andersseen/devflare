import { Injectable, signal } from '@angular/core';
import type { CloudInventory } from './project-resources';

/**
 * The browser half of the Cloud section.
 *
 * Every call is same-origin against DevFlare's own `/api/v1/cloud/*`, which
 * holds the account credential and talks to Cloudflare server-to-server. No
 * token, account id or upstream URL ever reaches this file — that is the whole
 * point of the arrangement (see apps/devflare/src/server/lib/cloudflare.ts).
 */

export type CloudStatusReason =
  | 'ok'
  | 'signed-out'
  | 'not-admin'
  | 'unavailable';

/**
 * How the server reaches Cloudflare: an OAuth grant the owner consented to
 * (spec 007), the older `CLOUDFLARE_API_TOKEN`, or nothing yet.
 */
export type CloudConnectionKind = 'oauth' | 'token' | 'none';

export interface CloudConnection {
  kind: CloudConnectionKind;
  accountId: string | null;
  accountName: string | null;
  /** Space-separated, as granted. Null when there is no OAuth grant. */
  scope: string | null;
  connectedAt: string | null;
  expiresAt: string | null;
  /** A grant that exists but can no longer be renewed. */
  needsReconnect: boolean;
}

export interface CloudStatus {
  admin: boolean;
  /** Whether a credential is wired up. False means "connect", not "broken". */
  configured: boolean;
  /** Whether this server can offer the Cloudflare consent flow at all. */
  canConnect: boolean;
  connection: CloudConnection;
  reason: CloudStatusReason;
}

/**
 * Where the OAuth client behind the connection is configured (spec 010): a row
 * an administrator saved from Settings, the deployment's environment
 * variables, or nowhere yet.
 */
export type CloudOAuthClientSource = 'database' | 'environment' | 'none';

/** How the OAuth client is configured. Never carries the client secret. */
export interface CloudOAuthClient {
  clientId: string | null;
  source: CloudOAuthClientSource;
  secretConfigured: boolean;
  /** A stored secret the server's current encryption key cannot open. */
  secretUnreadable: boolean;
  /** What must be registered on the Cloudflare client. Null when unset here. */
  redirectUri: string | null;
  encryptionKeyConfigured: boolean;
  updatedAt: string | null;
}

export interface CloudWorker {
  name: string;
  createdOn: string;
  modifiedOn: string;
  domains: string[];
}

export interface CloudDeployment {
  id: string;
  shortId: string;
  url: string;
  environment: string;
  createdOn: string;
  /** `github:push`, `ad_hoc` (direct upload), … */
  trigger: string | null;
  status: string;
  stage: string;
  branch: string | null;
  commit: string | null;
  commitMessage: string | null;
}

export interface CloudPagesProject {
  name: string;
  subdomain: string;
  domains: string[];
  productionBranch: string;
  createdOn: string;
  repo: string | null;
  /**
   * True only when Cloudflare builds this project from a connected repository.
   * A direct-upload project records branch and commit on every deployment, so
   * the history cannot be used to infer this.
   */
  gitConnected: boolean;
  latestDeployment: CloudDeployment | null;
}

export interface CloudWorkerVersion {
  id: string;
  number: number | null;
  createdOn: string | null;
  author: string | null;
  source: string | null;
  message: string | null;
  tag: string | null;
}

export interface CloudWorkerDetail {
  worker: CloudWorker;
  versions: CloudWorkerVersion[];
  versionsTruncated?: boolean;
}

export interface CloudPagesDetail {
  project: CloudPagesProject;
  deployments: CloudDeployment[];
}

/** Each product is a separate token permission, so each reports its own error. */
export interface CloudStorageSection<T> {
  items: T[];
  error: string | null;
  /** The account holds more than the server's safety cap let it list. */
  truncated?: boolean;
}

export interface CloudDatabase {
  id: string;
  name: string;
  createdAt: string | null;
  sizeBytes: number | null;
  tables: number | null;
}

export interface CloudNamespace {
  id: string;
  name: string;
}

export interface CloudBucket {
  name: string;
  createdAt: string;
  location: string | null;
}

export interface CloudStorage {
  d1: CloudStorageSection<CloudDatabase>;
  kv: CloudStorageSection<CloudNamespace>;
}

/**
 * A key prefix, which R2 does not have directories to explain. Cloudflare
 * groups them when the listing is asked for with a delimiter, so what looks
 * like a folder here is one level of the keys, computed upstream.
 */
export interface CloudFolder {
  /** Full prefix, ending in `/` — what to ask for to descend into it. */
  prefix: string;
  /** Just the last segment, which is what the row shows. */
  name: string;
}

export interface CloudObject {
  key: string;
  /** The key with the current prefix removed. */
  name: string;
  size: number;
  lastModified: string;
  storageClass: string | null;
}

/** One level of one bucket. */
export interface CloudObjectPage {
  prefix: string;
  folders: CloudFolder[];
  objects: CloudObject[];
  /** Non-null when Cloudflare cut the listing short. */
  cursor: string | null;
}

const BASE = '/api/v1/cloud';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers:
      init.body === undefined
        ? undefined
        : { 'Content-Type': 'application/json' },
    ...init,
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    // Cloudflare's own message ("Insufficient permissions (Cloudflare error
    // 10001)") tells the owner exactly which scope to add, so it is shown
    // rather than replaced with something generic.
    throw new Error(
      payload?.data?.error ??
        payload?.statusMessage ??
        payload?.error ??
        `Request failed with ${response.status}`,
    );
  }

  return payload as T;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong';
}

async function section<T>(
  load: Promise<{ items: T[]; truncated?: boolean }>,
): Promise<CloudStorageSection<T>> {
  try {
    const { items, truncated } = await load;
    return { items, truncated, error: null };
  } catch (error) {
    return { items: [], error: messageOf(error) };
  }
}

// ---------------------------------------------------------------------------
// Presentation helpers — pure, and the part worth testing.
// ---------------------------------------------------------------------------

export type DeploymentTone = 'success' | 'failure' | 'progress' | 'idle';

/**
 * Cloudflare reports a stage status, not a colour. Anything unrecognised stays
 * neutral: a new stage name should read as "unknown", never as a green tick.
 */
export function deploymentTone(status: string): DeploymentTone {
  switch (status) {
    case 'success':
      return 'success';
    case 'failure':
    case 'canceled':
    case 'skipped':
      return 'failure';
    case 'active':
    case 'building':
    case 'queued':
    case 'initializing':
      return 'progress';
    default:
      return 'idle';
  }
}

/** Coarse on purpose: for a deploy list, "3h ago" beats a timestamp. */
export function formatRelative(iso: string | null, now = Date.now()): string {
  if (!iso) return '—';

  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';

  const seconds = Math.round((now - then) / 1000);
  if (seconds < 60) return 'just now';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(iso).toLocaleDateString();
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;

  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

@Injectable({ providedIn: 'root' })
export class CloudflareAccount {
  private readonly statusSignal = signal<CloudStatus | null>(null);
  private readonly workersSignal = signal<CloudWorker[]>([]);
  private readonly projectsSignal = signal<CloudPagesProject[]>([]);
  private readonly projectsTruncatedSignal = signal(false);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal('');
  private readonly inventorySignal = signal<CloudInventory | null>(null);

  /** Null until asked, so the shell can stay quiet rather than flicker. */
  readonly status = this.statusSignal.asReadonly();
  readonly workers = this.workersSignal.asReadonly();
  readonly projects = this.projectsSignal.asReadonly();
  /** The account has more Pages projects than `projects` holds. */
  readonly projectsTruncated = this.projectsTruncatedSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  /** Null until `loadInventory` has run. */
  readonly inventory = this.inventorySignal.asReadonly();

  async loadStatus(): Promise<CloudStatus> {
    const status = await request<CloudStatus>('/status');
    this.statusSignal.set(status);
    return status;
  }

  /**
   * Where the connect flow starts. A plain navigation rather than a fetch: it
   * ends on Cloudflare's consent screen, which cannot be reached with XHR.
   */
  readonly connectUrl = `${BASE}/connect/start`;

  /**
   * Hands the grant back and re-reads the status, so the section immediately
   * shows what it is left with — which may still be a working environment
   * token rather than nothing at all.
   */
  async disconnect(): Promise<CloudStatus> {
    await request<{ disconnected: boolean }>('/connect', { method: 'DELETE' });
    return this.loadStatus();
  }

  // -------------------------------------------------------------------------
  // The OAuth client the connection is made with (spec 010)
  // -------------------------------------------------------------------------

  /**
   * Held in a signal because two cards read it: the connection card explains
   * *why* it cannot offer a connect button with it, and the client card edits
   * it.
   */
  private readonly oauthClientSignal = signal<CloudOAuthClient | null>(null);
  readonly oauthClient = this.oauthClientSignal.asReadonly();

  async loadOAuthClient(): Promise<CloudOAuthClient> {
    const client = await request<CloudOAuthClient>('/oauth-client');
    this.oauthClientSignal.set(client);
    return client;
  }

  /**
   * A blank `clientSecret` keeps the stored one — the secret is write-only, so
   * "unchanged" is the only thing an empty field can mean.
   *
   * The status is re-read afterwards because saving a client is what turns
   * `canConnect` on, and the connection card must not keep saying the server
   * has no OAuth client.
   */
  async saveOAuthClient(input: {
    clientId: string;
    clientSecret?: string;
  }): Promise<CloudOAuthClient> {
    const client = await request<CloudOAuthClient>('/oauth-client', {
      method: 'PUT',
      body: JSON.stringify({
        clientId: input.clientId,
        clientSecret: input.clientSecret ?? '',
      }),
    });

    this.oauthClientSignal.set(client);
    await this.loadStatus();
    return client;
  }

  /** Drops the stored client; the deployment's own variables take over. */
  async clearOAuthClient(): Promise<CloudOAuthClient> {
    const client = await request<CloudOAuthClient>('/oauth-client', {
      method: 'DELETE',
    });

    this.oauthClientSignal.set(client);
    await this.loadStatus();
    return client;
  }

  /** The R2 buckets. Not held in a signal: one page reads it, once. */
  loadBuckets(
    refresh = false,
  ): Promise<{ items: CloudBucket[]; truncated?: boolean }> {
    return request(`/buckets${refresh ? '?refresh=1' : ''}`);
  }

  /**
   * One level of one bucket. `prefix` is the folder being looked at ('' is the
   * root); `cursor` continues a listing Cloudflare cut short.
   */
  async loadObjects(
    bucket: string,
    prefix = '',
    cursor?: string,
  ): Promise<CloudObjectPage> {
    const query = new URLSearchParams();
    if (prefix) query.set('prefix', prefix);
    if (cursor) query.set('cursor', cursor);

    const search = query.toString();
    return request<CloudObjectPage>(
      `/buckets/${encodeURIComponent(bucket)}/objects${search ? `?${search}` : ''}`,
    );
  }

  /**
   * Workers and Pages are fetched together because the overview shows both, and
   * separately from storage because that page is reached on its own.
   */
  async loadOverview(refresh = false): Promise<void> {
    this.loadingSignal.set(true);
    this.errorSignal.set('');

    const query = refresh ? '?refresh=1' : '';

    try {
      const [workers, pages] = await Promise.all([
        request<{ workers: CloudWorker[] }>(`/workers${query}`),
        request<{ projects: CloudPagesProject[]; truncated?: boolean }>(
          `/pages${query}`,
        ),
      ]);
      this.workersSignal.set(workers.workers);
      this.projectsSignal.set(pages.projects);
      this.projectsTruncatedSignal.set(pages.truncated ?? false);
    } catch (error) {
      this.errorSignal.set(messageOf(error));
    } finally {
      this.loadingSignal.set(false);
    }
  }

  /**
   * Detail and storage return their payload rather than parking it in a signal:
   * they belong to one route each, so the page that asked owns the state and it
   * cannot go stale under a different route.
   */
  loadWorker(name: string, refresh = false): Promise<CloudWorkerDetail> {
    return request<CloudWorkerDetail>(
      `/workers/${encodeURIComponent(name)}${refresh ? '?refresh=1' : ''}`,
    );
  }

  loadPagesProject(name: string, refresh = false): Promise<CloudPagesDetail> {
    return request<CloudPagesDetail>(
      `/pages/${encodeURIComponent(name)}${refresh ? '?refresh=1' : ''}`,
    );
  }

  loadStorage(refresh = false): Promise<CloudStorage> {
    return request<CloudStorage>(`/storage${refresh ? '?refresh=1' : ''}`);
  }

  /**
   * The whole account, one section per product (spec 019): what project
   * resources are resolved against and what "Link resource" offers.
   *
   * Each product is fetched and fails on its own. A token that can read
   * Workers but not R2 yields Workers plus `r2.error`, never an empty R2 list —
   * "no buckets" and "cannot see buckets" must not look the same.
   *
   * Also refreshes the Workers/Pages signals the Cloud overview reads, so the
   * two views never disagree after a reload.
   */
  async loadInventory(refresh = false): Promise<CloudInventory> {
    const query = refresh ? '?refresh=1' : '';

    const [worker, pages, storage, r2] = await Promise.all([
      section(
        request<{ workers: CloudWorker[] }>(`/workers${query}`).then(
          (payload) => ({ items: payload.workers }),
        ),
      ),
      section(
        request<{ projects: CloudPagesProject[]; truncated?: boolean }>(
          `/pages${query}`,
        ).then(({ projects, truncated }) => ({ items: projects, truncated })),
      ),
      this.loadStorage(refresh).catch(
        (error: unknown): CloudStorage => ({
          d1: { items: [], error: messageOf(error) },
          kv: { items: [], error: messageOf(error) },
        }),
      ),
      section(this.loadBuckets(refresh)),
    ]);

    if (!worker.error) this.workersSignal.set(worker.items);
    if (!pages.error) {
      this.projectsSignal.set(pages.items);
      this.projectsTruncatedSignal.set(pages.truncated ?? false);
    }

    const inventory: CloudInventory = {
      worker,
      pages,
      d1: storage.d1,
      kv: storage.kv,
      r2,
    };
    this.inventorySignal.set(inventory);
    return inventory;
  }

  /**
   * Build and deploy the project's production branch again. Additive: the
   * previous deployment stays in the history and stays rollback-able.
   */
  async deployPages(name: string): Promise<CloudDeployment> {
    const result = await request<{ deployment: CloudDeployment }>(
      `/pages/${encodeURIComponent(name)}/deploy`,
      { method: 'POST' },
    );
    return result.deployment;
  }

  /** Put an earlier deployment back in production. Also additive. */
  async rollbackPages(
    name: string,
    deploymentId: string,
  ): Promise<CloudDeployment> {
    const result = await request<{ deployment: CloudDeployment }>(
      `/pages/${encodeURIComponent(name)}/rollback`,
      { method: 'POST', body: JSON.stringify({ deploymentId }) },
    );
    return result.deployment;
  }
}
