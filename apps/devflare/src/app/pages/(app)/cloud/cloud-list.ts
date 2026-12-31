import {
  ownershipIndex,
  resourceKey,
  type Project,
  type ProjectResourceType,
} from '@org/core';

export type CloudSort = 'recent' | 'name';

export interface CloudFilter {
  /** Matches any of the texts an entry is known by. */
  search: string;
  unassignedOnly: boolean;
  sort: CloudSort;
}

/** What the filters need to know about an entry, whatever its product. */
export interface CloudEntry {
  type: ProjectResourceType;
  id: string;
  name: string;
  /** When it last changed, for "recent". KV has no date. */
  date?: string | null;
  /** Domains, repository: what else somebody would search it by. */
  keywords?: readonly string[];
}

/**
 * The entries of one list the filters leave, sorted. Entries without a date
 * keep the order Cloudflare gave them.
 */
export function filterCloud<T>(
  items: readonly T[],
  entryOf: (item: T) => CloudEntry,
  filter: CloudFilter,
  projects: readonly Project[],
): T[] {
  const search = filter.search.trim().toLowerCase();
  const owned = ownershipIndex(projects);
  const kept = items
    .map((item) => ({ item, entry: entryOf(item) }))
    .filter(
      ({ entry }) =>
        (!filter.unassignedOnly ||
          !owned.has(resourceKey(entry.type, entry.id))) &&
        [entry.name, entry.id, ...(entry.keywords ?? [])].some((text) =>
          text.toLowerCase().includes(search),
        ),
    );
  return kept
    .sort((a, b) =>
      filter.sort === 'name'
        ? a.entry.name.localeCompare(b.entry.name)
        : (b.entry.date ?? '').localeCompare(a.entry.date ?? ''),
    )
    .map(({ item }) => item);
}
