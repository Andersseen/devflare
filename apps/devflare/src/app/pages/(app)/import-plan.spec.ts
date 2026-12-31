import { describe, expect, it } from 'vitest';
import type { CloudInventory, Project } from '@org/core';
import { buildImportPlan, stemOf } from './import-plan';

const NOW = '2026-09-01T00:00:00.000Z';

function inventory(input: {
  workers?: Record<string, string[]>;
  pages?: Record<string, string[]>;
  d1?: string[];
  r2?: string[];
}): CloudInventory {
  return {
    worker: {
      items: Object.entries(input.workers ?? {}).map(([name, domains]) => ({
        name,
        createdOn: NOW,
        modifiedOn: NOW,
        domains,
      })),
      error: null,
    },
    pages: {
      items: Object.entries(input.pages ?? {}).map(([name, domains]) => ({
        name,
        subdomain: `${name}.pages.dev`,
        domains: [`${name}.pages.dev`, ...domains],
        productionBranch: 'main',
        createdOn: NOW,
        repo: `owner/${name}`,
        gitConnected: true,
        latestDeployment: null,
      })),
      error: null,
    },
    d1: {
      items: (input.d1 ?? []).map((name) => ({
        id: `id-${name}`,
        name,
        createdAt: NOW,
        sizeBytes: null,
        tables: null,
      })) as CloudInventory['d1']['items'],
      error: null,
    },
    kv: { items: [], error: null },
    r2: {
      items: (input.r2 ?? []).map((name) => ({
        name,
        createdAt: NOW,
        location: null,
      })),
      error: null,
    },
  };
}

const project = (id: string, name: string): Project => ({
  id,
  userId: 'u',
  name,
  repoUrl: null,
  createdAt: NOW,
  resources: [],
});

const plan = (
  inv: CloudInventory,
  saved: Project[] = [],
  identities: Parameters<typeof buildImportPlan>[0]['identities'] = [],
) => {
  const { proposals, unassigned } = buildImportPlan({
    saved,
    inventory: inv,
    identities,
  });
  return {
    proposals,
    groups: Object.fromEntries(
      proposals.map((p) => [p.name, p.refs.map((ref) => ref.name).sort()]),
    ),
    unassigned: unassigned.map((ref) => ref.name),
  };
};

describe('stemOf', () => {
  it('drops what a deployment is, never the whole name', () => {
    expect(stemOf('andersend-api-prod')).toEqual(['andersend']);
    expect(stemOf('dev-auth')).toEqual(['dev', 'auth']);
    expect(stemOf('api')).toEqual(['api']);
  });
});

describe('import plan', () => {
  it('turns four cards of one application, and its storage, into one project', () => {
    const { groups, unassigned } = plan(
      inventory({
        workers: {
          'andersend-api': ['api.andersend.example.com'],
          'andersend-worker': [],
        },
        pages: {
          'andersend-dashboard': ['mail.example.com'],
          'andersend-www': ['andersend.example.com'],
          other: ['other.example.com'],
        },
        d1: ['andersend-prod', 'leftover'],
        r2: ['andersend-attachments'],
      }),
    );
    expect(groups).toEqual({
      Andersend: [
        'andersend-api',
        'andersend-attachments',
        'andersend-dashboard',
        'andersend-prod',
        'andersend-worker',
        'andersend-www',
      ],
      Other: ['other'],
    });
    expect(unassigned).toEqual(['leftover']);
  });

  it('joins resources with unrelated names by their domain', () => {
    const { groups } = plan(
      inventory({
        workers: { 'billing-engine': ['api.shop.example.com'] },
        pages: {
          storefront: ['shop.example.com'],
          unrelated: ['blog.example.com'],
        },
      }),
    );
    expect(Object.values(groups)).toContainEqual([
      'billing-engine',
      'storefront',
    ]);
    expect(groups['Unrelated']).toEqual(['unrelated']);
  });

  it('a domain shared by several applications does not join them', () => {
    const { groups } = plan(
      inventory({
        workers: { 'cv-builder': ['app.example.com'] },
        pages: {
          'my-blog': ['example.com', 'www.example.com'],
          ally: ['ally.example.com'],
        },
      }),
    );
    expect(Object.keys(groups).sort()).toEqual([
      'Ally',
      'Cv Builder',
      'My Blog',
    ]);
  });

  it('offers look-alikes to the project that exists, not a second one', () => {
    const { proposals } = plan(
      inventory({ workers: { 'ally-api': [], 'ally-runner': [] } }),
      [project('p1', 'Ally')],
    );
    expect(proposals).toHaveLength(1);
    expect(proposals[0]).toMatchObject({ projectId: 'p1', name: 'Ally' });
  });

  it('uses the discovery groups first, by alias and by domain', () => {
    const { groups, proposals } = plan(
      inventory({
        workers: { 'control-panel': [], zeta: ['radar.example.com'] },
        pages: { radar: [] },
      }),
      [],
      [
        {
          name: 'My Radar',
          slug: 'my-radar',
          aliases: ['control-panel', 'radar'],
          domains: ['radar.example.com'],
        },
      ],
    );
    expect(groups).toEqual({ 'My Radar': ['control-panel', 'radar', 'zeta'] });
    expect(proposals[0].repoUrl).toBe('https://github.com/owner/radar');
  });

  it('leaves out what a project already owns and places the rest once', () => {
    const owned = project('p1', 'Shop');
    owned.resources.push({
      id: 'l',
      projectId: 'p1',
      provider: 'cloudflare',
      type: 'worker',
      resourceId: 'landing-a',
      resourceName: 'landing-a',
      createdAt: NOW,
    });
    const { proposals, unassigned } = plan(
      inventory({
        workers: { 'landing-a': [], 'landing-b': [], ui: [], 'ui-kit': [] },
        r2: ['ui'],
      }),
      [owned],
    );
    const placed = [
      ...proposals.flatMap((p) => p.refs.map((r) => `${r.type}:${r.name}`)),
      ...unassigned.map((name) => `r2:${name}`),
    ].sort();
    expect(placed).toEqual([
      'r2:ui',
      'worker:landing-b',
      'worker:ui',
      'worker:ui-kit',
    ]);
    // "ui" is too short to gather "ui-kit".
    expect(proposals).toHaveLength(3);
    expect(new Set(proposals.map((p) => p.id)).size).toBe(3);
  });
});
