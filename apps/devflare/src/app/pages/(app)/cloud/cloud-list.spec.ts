import type { Project } from '@org/core';
import { filterCloud, type CloudEntry, type CloudFilter } from './cloud-list';

const ENTRIES: CloudEntry[] = [
  { type: 'worker', id: 'shop-api', name: 'shop-api', date: '2026-01-01' },
  {
    type: 'worker',
    id: 'blog',
    name: 'blog',
    date: '2026-03-01',
    keywords: ['news.example.com'],
  },
  { type: 'worker', id: 'cron', name: 'Cron', date: '2025-02-01' },
];
const OWNER = {
  id: 'p',
  name: 'Shop',
  resources: [{ id: 'l', type: 'worker', resourceId: 'shop-api' }],
} as unknown as Project;

const names = (filter: Partial<CloudFilter>) =>
  filterCloud(
    ENTRIES,
    (entry) => entry,
    { search: '', unassignedOnly: false, sort: 'recent', ...filter },
    [OWNER],
  ).map((entry) => entry.name);

describe('filterCloud', () => {
  it('sorts by the latest change, or by name whatever the case', () => {
    expect(names({})).toEqual(['blog', 'shop-api', 'Cron']);
    expect(names({ sort: 'name' })).toEqual(['blog', 'Cron', 'shop-api']);
    expect(names({ sort: 'name', search: 'o' })).toEqual([
      'blog',
      'Cron',
      'shop-api',
    ]);
  });

  it('finds an entry by name or by domain', () => {
    expect(names({ search: ' CRO ' })).toEqual(['Cron']);
    expect(names({ search: 'news.' })).toEqual(['blog']);
    expect(names({ search: 'nothing' })).toEqual([]);
  });

  it('leaves only what no project owns', () => {
    expect(names({ unassignedOnly: true })).toEqual(['blog', 'Cron']);
  });

  it('keeps the given order when nothing has a date', () => {
    const undated = ['b', 'a'].map((name) => ({
      type: 'kv' as const,
      id: name,
      name,
    }));
    const filter = { search: '', unassignedOnly: false, sort: 'recent' };
    expect(
      filterCloud(undated, (e) => e, filter as CloudFilter, []).map(
        (e) => e.name,
      ),
    ).toEqual(['b', 'a']);
  });
});
