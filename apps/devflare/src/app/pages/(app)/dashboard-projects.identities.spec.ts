import { describe, expect, it } from 'vitest';
import type { CloudInventory } from '@org/core';
import { GROUPS } from './dashboard-projects.fixture';
import {
  newIdentitySlug,
  parseAliasList,
  parseDomainList,
} from './dashboard-projects.identities';
import { buildProjectViews } from './dashboard-projects';

const inventory = (workers: Record<string, string[]>): CloudInventory => ({
  worker: {
    items: Object.entries(workers).map(([name, domains]) => ({
      name,
      createdOn: '2026-08-01T00:00:00.000Z',
      modifiedOn: '2026-08-24T00:00:00.000Z',
      domains,
    })),
    error: null,
  },
  pages: { items: [], error: null },
  d1: { items: [], error: null },
  kv: { items: [], error: null },
  r2: { items: [], error: null },
});

describe('helpers', () => {
  it('derives a unique slug and parses aliases', () => {
    expect(newIdentitySlug('My App!', new Set(['my-app']))).toBe('my-app-2');
    expect(newIdentitySlug('***', new Set())).toBe('group');
    expect(parseAliasList(' a1, b2 ,a1,, ')).toEqual(['a1', 'b2']);
  });

  it('reads domains as people paste them', () => {
    expect(
      parseDomainList(
        'https://Ally.example.com/docs?x=1, api.example.com:8443, ally.example.com,,',
      ),
    ).toEqual(['ally.example.com', 'api.example.com']);
  });
});

describe('matching uses the saved groups', () => {
  it('a group gathers by alias and by domain; without it each Worker stands alone', () => {
    const inv = inventory({
      'billing-service': [],
      ledger: ['billing.example.com'],
      'duplex-web': [],
      'duplex-worker': [],
    });
    const { discovered } = buildProjectViews({
      saved: [],
      inventory: inv,
      identities: [
        ...GROUPS.filter((group) => group.slug !== 'duplex'),
        {
          slug: 'billing',
          name: 'Billing',
          aliases: ['billing-service'],
          domains: ['billing.example.com'],
        },
      ],
    });
    const billing = discovered.find((v) => v.name === 'Billing');
    expect(billing?.resources.map((r) => r.name)).toEqual([
      'billing-service',
      'ledger',
    ]);
    expect(discovered.filter((v) => v.name.startsWith('duplex'))).toHaveLength(
      2,
    );
  });

  it('with no groups at all, nothing is grouped and nothing is invented', () => {
    const { discovered } = buildProjectViews({
      saved: [],
      inventory: inventory({ 'duplex-web': [], 'duplex-worker': [] }),
      identities: [],
    });
    expect(discovered.map((v) => v.name).sort()).toEqual([
      'duplex-web',
      'duplex-worker',
    ]);
  });
});
