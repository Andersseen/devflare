import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  cfFetch,
  clearCloudflareCache,
  CloudflareApiError,
  isCloudflareConfigured,
  listD1Databases,
  listKvNamespaces,
  listPagesProjects,
  listR2Buckets,
  listWorkersDevDomains,
  listWorkerVersions,
  MAX_PAGES,
  listR2Objects,
  resolveCloudflareConfig,
  toDeploymentSummary,
  type CloudflareConfig,
  type PagesDeployment,
  type WorkerScript,
} from './cloudflare';

/**
 * The properties worth pinning are about a credential that can see the whole
 * account: it belongs in a request header and nowhere else, the URL is built
 * from configuration rather than from anything a browser sent, and a refusal
 * upstream must arrive as a refusal rather than as a silent empty list.
 */

const CONFIG: CloudflareConfig = { accountId: 'acc-1', token: 'cf-token' };

const ENV = {
  CLOUDFLARE_ACCOUNT_ID: 'acc-1',
  CLOUDFLARE_API_TOKEN: 'cf-token',
};

function ok(result: unknown) {
  return new Response(JSON.stringify({ success: true, result }), {
    status: 200,
  });
}

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  clearCloudflareCache();
  // `resolveCloudflareConfig` falls back to process.env by design, for runtimes
  // that are not Cloudflare. The deploy workflow exports both of these to every
  // job, so on CI the "no credential" cases would read the runner's real ones
  // and assert the opposite of what they mean. Pinning them empty here keeps
  // these tests about the code rather than about where they happen to run.
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', undefined);
  vi.stubEnv('CLOUDFLARE_API_TOKEN', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('resolveCloudflareConfig', () => {
  it('reads the Cloudflare binding', () => {
    expect(resolveCloudflareConfig({ cloudflare: { env: ENV } })).toEqual(
      CONFIG,
    );
  });

  it('fails with 503 when the credential is incomplete', () => {
    // The caller is fine; this server is missing configuration.
    expect(() =>
      resolveCloudflareConfig({
        cloudflare: { env: { CLOUDFLARE_ACCOUNT_ID: 'acc-1' } },
      }),
    ).toThrow(CloudflareApiError);

    expect(() => resolveCloudflareConfig({ cloudflare: { env: {} } })).toThrow(
      /not configured/,
    );
  });

  it('reports configuration without throwing', () => {
    expect(isCloudflareConfigured({ cloudflare: { env: ENV } })).toBe(true);
    expect(isCloudflareConfigured({ cloudflare: { env: {} } })).toBe(false);
  });
});

describe('cfFetch', () => {
  it('sends the token as a bearer and scopes the path to the account', async () => {
    const fetchMock = stubFetch(ok([{ id: 'devflare' }]));

    await cfFetch(CONFIG, '/workers/scripts');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/acc-1/workers/scripts',
    );
    expect((init.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer cf-token',
    );
  });

  it('unwraps the result out of the envelope', async () => {
    stubFetch(ok([{ id: 'devflare' }]));

    expect(await cfFetch(CONFIG, '/workers/scripts')).toEqual([
      { id: 'devflare' },
    ]);
  });

  it('turns success:false into an error naming the upstream code', async () => {
    // A 200 with success:false is how Cloudflare reports several failures; it
    // must not reach a page as a valid empty payload.
    stubFetch(
      new Response(
        JSON.stringify({
          success: false,
          errors: [{ code: 10000, message: 'Authentication error' }],
        }),
        { status: 200 },
      ),
    );

    await expect(cfFetch(CONFIG, '/workers/scripts')).rejects.toMatchObject({
      message: 'Authentication error (Cloudflare error 10000)',
      status: 502,
    });
  });

  it('preserves the upstream status when the request is refused', async () => {
    stubFetch(
      new Response(
        JSON.stringify({
          success: false,
          errors: [{ code: 10001, message: 'Insufficient permissions' }],
        }),
        { status: 403 },
      ),
    );

    await expect(cfFetch(CONFIG, '/r2/buckets')).rejects.toMatchObject({
      status: 403,
    });
  });

  it('reports a non-JSON body rather than throwing a parse error', async () => {
    stubFetch(new Response('<html>gateway</html>', { status: 502 }));

    await expect(cfFetch(CONFIG, '/pages/projects')).rejects.toMatchObject({
      status: 502,
    });
  });

  it('reports an unreachable API without leaking the URL or the token', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new Error('connect ECONNRESET'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cfFetch(CONFIG, '/pages/projects')).rejects.toMatchObject({
      message: 'Could not reach the Cloudflare API',
      status: 504,
    });
  });

  it('serves a repeated GET from the memo', async () => {
    const fetchMock = stubFetch(ok(['first']));

    await cfFetch(CONFIG, '/pages/projects');
    const second = await cfFetch(CONFIG, '/pages/projects');

    expect(second).toEqual(['first']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('goes back to the API when asked to refresh', async () => {
    const fetchMock = stubFetch(ok(['first']), ok(['second']));

    await cfFetch(CONFIG, '/pages/projects');

    expect(await cfFetch(CONFIG, '/pages/projects', { refresh: true })).toEqual(
      ['second'],
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never serves a write from the memo, and drops it afterwards', async () => {
    // A deploy invalidates more listings than the one path it was posted to.
    const fetchMock = stubFetch(
      ok(['before']),
      ok({ id: 'd1' }),
      ok(['after']),
    );

    await cfFetch(CONFIG, '/pages/projects');
    await cfFetch(CONFIG, '/pages/projects/site/deployments', {
      method: 'POST',
    });

    expect(await cfFetch(CONFIG, '/pages/projects')).toEqual(['after']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe('paginated listings', () => {
  /** An account with `total` items, behaving like the v4 API. */
  function stubAccount(
    total: number,
    options: {
      pageSize: number;
      wrap?: (items: unknown[]) => unknown;
      info?: boolean;
    },
  ) {
    const everything = Array.from({ length: total }, (_, i) => ({
      name: `item-${i}`,
      id: `item-${i}`,
    }));
    const fetchMock = vi.fn(async (input: string) => {
      const query = new URL(input).searchParams;
      const size = Number(query.get('per_page') ?? options.pageSize);
      const page = Number(query.get('page') ?? 1);
      const start = query.has('cursor')
        ? Number(query.get('cursor'))
        : (page - 1) * size;
      const items = everything.slice(start, start + size);
      const next = start + size;
      return new Response(
        JSON.stringify({
          success: true,
          result: options.wrap ? options.wrap(items) : items,
          result_info:
            options.info === false
              ? undefined
              : options.wrap
                ? { cursor: next < total ? String(next) : '' }
                : { page, per_page: size, total_count: total },
        }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('lists every Pages project on an account with more than ten', async () => {
    const fetchMock = stubAccount(23, { pageSize: 10 });

    const listing = await listPagesProjects(CONFIG);

    expect(listing.items).toHaveLength(23);
    expect(new Set(listing.items.map((p) => p.name)).size).toBe(23);
    expect(listing.truncated).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // Pages refuses any per_page above 10 (error 8000024).
    for (const [url] of fetchMock.mock.calls) {
      expect(new URL(url).searchParams.has('per_page')).toBe(false);
    }
  });

  it('keeps going on full pages when the answer carries no totals', async () => {
    stubAccount(20, { pageSize: 10, info: false });
    expect((await listPagesProjects(CONFIG)).items).toHaveLength(20);
  });

  it('stops at the safety cap and says the list is incomplete', async () => {
    const fetchMock = stubAccount(MAX_PAGES * 10 + 1, { pageSize: 10 });

    const listing = await listPagesProjects(CONFIG);

    expect(fetchMock).toHaveBeenCalledTimes(MAX_PAGES);
    expect(listing.items).toHaveLength(MAX_PAGES * 10);
    expect(listing.truncated).toBe(true);
  });

  it('does not call an account that fits exactly in the cap incomplete', async () => {
    stubAccount(MAX_PAGES * 10, { pageSize: 10 });
    expect((await listPagesProjects(CONFIG)).truncated).toBe(false);
  });

  it('reads every KV namespace and D1 database past the first page', async () => {
    stubAccount(1500, { pageSize: 20 });
    expect((await listKvNamespaces(CONFIG)).items).toHaveLength(1500);
    expect((await listD1Databases(CONFIG)).items).toHaveLength(1500);
  });

  it('follows the R2 cursor', async () => {
    const fetchMock = stubAccount(1200, {
      pageSize: 20,
      wrap: (buckets) => ({ buckets }),
    });

    expect((await listR2Buckets(CONFIG)).items).toHaveLength(1200);
    expect(fetchMock.mock.calls.map(([url]) => new URL(url).search)).toEqual([
      '?per_page=1000',
      '?per_page=1000&cursor=1000',
    ]);
  });

  it('reads Worker versions past the first page', async () => {
    const versions = Array.from({ length: 13 }, (_, i) => ({ id: `v${i}` }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const page = Number(new URL(input).searchParams.get('page'));
        return ok({ items: versions.slice((page - 1) * 10, page * 10) });
      }),
    );

    const listing = await listWorkerVersions(CONFIG, 'api');
    expect(listing).toMatchObject({ truncated: false });
    expect(listing.items).toHaveLength(13);
  });

  it('does not loop on an endpoint that ignores the page number', async () => {
    const fetchMock = vi.fn(async () =>
      ok(Array.from({ length: 10 }, (_, i) => ({ name: `same-${i}` }))),
    );
    vi.stubGlobal('fetch', fetchMock);

    expect((await listPagesProjects(CONFIG)).items).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('serves a repeated listing from the memo and refreshes on request', async () => {
    const fetchMock = stubAccount(3, { pageSize: 10 });
    await listPagesProjects(CONFIG);
    await listPagesProjects(CONFIG);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await listPagesProjects(CONFIG, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('listWorkersDevDomains', () => {
  const SCRIPTS: WorkerScript[] = [
    {
      id: 'cv-builder',
      created_on: '2026-01-01T00:00:00Z',
      modified_on: '2026-01-01T00:00:00Z',
    },
    {
      id: 'buck-auth',
      created_on: '2026-01-01T00:00:00Z',
      modified_on: '2026-01-01T00:00:00Z',
    },
  ];

  it('returns a workers.dev hostname only for scripts enabled by Cloudflare', async () => {
    const fetchMock = stubFetch(
      ok({ subdomain: 'andriipap01' }),
      ok({ enabled: true, previews_enabled: true }),
      ok({ enabled: false, previews_enabled: false }),
    );

    await expect(listWorkersDevDomains(CONFIG, SCRIPTS)).resolves.toEqual(
      new Map([['cv-builder', 'cv-builder.andriipap01.workers.dev']]),
    );

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://api.cloudflare.com/client/v4/accounts/acc-1/workers/subdomain',
      'https://api.cloudflare.com/client/v4/accounts/acc-1/workers/scripts/cv-builder/subdomain',
      'https://api.cloudflare.com/client/v4/accounts/acc-1/workers/scripts/buck-auth/subdomain',
    ]);
  });

  it('keeps listing when a script subdomain cannot be read', async () => {
    stubFetch(
      ok({ subdomain: 'andriipap01' }),
      new Response(JSON.stringify({ success: false, errors: [] }), {
        status: 404,
      }),
      ok({ enabled: true, previews_enabled: true }),
    );

    await expect(listWorkersDevDomains(CONFIG, SCRIPTS)).resolves.toEqual(
      new Map([['buck-auth', 'buck-auth.andriipap01.workers.dev']]),
    );
  });
});

describe('listR2Objects', () => {
  function listing(result: unknown, resultInfo?: unknown) {
    return new Response(
      JSON.stringify({ success: true, result, result_info: resultInfo }),
      { status: 200 },
    );
  }

  it('asks for one level, not the whole bucket', async () => {
    const fetchMock = stubFetch(listing([], { delimited: ['dist/'] }));

    await listR2Objects(CONFIG, 'devflare');

    const url = new URL(fetchMock.mock.calls[0][0] as string);
    // Without the delimiter Cloudflare returns every key in the bucket and
    // leaves the hierarchy to be rebuilt here.
    expect(url.searchParams.get('delimiter')).toBe('/');
    expect(url.pathname).toBe(
      '/client/v4/accounts/acc-1/r2/buckets/devflare/objects',
    );
  });

  it('encodes a bucket name into the path', async () => {
    const fetchMock = stubFetch(listing([]));

    await listR2Objects(CONFIG, 'weird name/../etc');

    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.pathname).toContain('weird%20name%2F..%2Fetc');
    expect(url.pathname).not.toContain('/../');
  });

  it('sends prefix and cursor only when they have a value', async () => {
    const fetchMock = stubFetch(listing([]), listing([]));

    await listR2Objects(CONFIG, 'b', { prefix: '', cursor: undefined });
    await listR2Objects(CONFIG, 'b', { prefix: 'a/', cursor: 'c1' });

    const first = new URL(fetchMock.mock.calls[0][0] as string).searchParams;
    const second = new URL(fetchMock.mock.calls[1][0] as string).searchParams;

    // An empty prefix is the root, and the parameter's presence is meaningful.
    expect(first.has('prefix')).toBe(false);
    expect(first.has('cursor')).toBe(false);
    expect(second.get('prefix')).toBe('a/');
    expect(second.get('cursor')).toBe('c1');
  });

  it('reads the folders out of result_info, where the API puts them', async () => {
    stubFetch(
      listing(
        [{ key: 'deploybolt/index.html', size: 12, last_modified: 'x' }],
        {
          delimited: ['deploybolt/assets/'],
        },
      ),
    );

    const result = await listR2Objects(CONFIG, 'devflare', {
      prefix: 'deploybolt/',
    });

    expect(result.folders).toEqual(['deploybolt/assets/']);
    expect(result.objects.map((object) => object.key)).toEqual([
      'deploybolt/index.html',
    ]);
  });

  it('surfaces a cursor only when the listing was truncated', async () => {
    stubFetch(
      listing([], { cursor: 'more', is_truncated: true }),
      listing([], { cursor: 'stale', is_truncated: false }),
    );

    expect((await listR2Objects(CONFIG, 'b')).cursor).toBe('more');
    // A cursor left over on a complete listing would offer a "load more" that
    // repeats what is already on screen.
    expect((await listR2Objects(CONFIG, 'b')).cursor).toBeNull();
  });

  it('answers empty lists when the bucket has nothing in it', async () => {
    stubFetch(listing(null));

    await expect(listR2Objects(CONFIG, 'b')).resolves.toEqual({
      objects: [],
      folders: [],
      cursor: null,
    });
  });
});

describe('toDeploymentSummary', () => {
  const deployment = {
    id: 'deploy-1',
    short_id: 'deploy1',
    url: 'https://deploy1.site.pages.dev',
    environment: 'production',
    created_on: '2026-08-01T10:00:00Z',
    latest_stage: {
      name: 'deploy',
      status: 'success',
      started_on: null,
      ended_on: null,
    },
    deployment_trigger: {
      metadata: {
        branch: 'main',
        commit_hash: 'abc123',
        commit_message: 'feat: ship it\n\nlonger body',
      },
    },
  } satisfies PagesDeployment;

  it('flattens the stage and the trigger metadata', () => {
    expect(toDeploymentSummary(deployment)).toMatchObject({
      id: 'deploy-1',
      status: 'success',
      stage: 'deploy',
      branch: 'main',
      commit: 'abc123',
      commitMessage: 'feat: ship it',
    });
  });

  it('survives a deployment with no stage or trigger', () => {
    // Direct-upload projects have no git trigger at all.
    const summary = toDeploymentSummary({
      ...deployment,
      latest_stage: null,
      deployment_trigger: undefined,
    });

    expect(summary).toMatchObject({
      status: 'unknown',
      stage: 'unknown',
      branch: null,
      commit: null,
      commitMessage: null,
    });
  });
});
