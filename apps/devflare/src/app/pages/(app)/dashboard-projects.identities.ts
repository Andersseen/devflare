/**
 * Discovery groups: the named groups that suggest which unowned Cloudflare
 * resources belong together. They are the user's own data (D1), edited on the
 * dashboard. This is *matching* only: it never decides ownership (that is
 * `project_resource`) and has nothing to do with where a card sits on the
 * dashboard (that is the layout).
 */

const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/** A slug for a new group that collides with nothing taken. */
export function newIdentitySlug(
  name: string,
  taken: ReadonlySet<string>,
): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'group';
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export function parseAliasList(text: string): string[] {
  return [
    ...new Set(
      text
        .split(',')
        .map((alias) => alias.trim())
        .filter(Boolean),
    ),
  ].slice(0, 20);
}

/** Accepts what people paste: "https://Ally.example.com/docs" is a host too. */
export function parseDomainList(text: string): string[] {
  return parseAliasList(
    text
      .split(',')
      .map((entry) =>
        entry
          .trim()
          .toLowerCase()
          .replace(/^[a-z]+:\/\//, '')
          .replace(/[/?#:].*$/, ''),
      )
      .join(','),
  );
}

/**
 * Names too short to match safely ("ui" would claim half the account) are
 * kept but flagged, so the editor can tell the user why they do nothing.
 */
export const isMatchable = (alias: string): boolean => norm(alias).length >= 3;
