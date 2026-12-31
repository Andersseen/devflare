import {
  allInventoryRefs,
  discoveredResource,
  ownershipIndex,
  resolveProjectResources,
  resourceActivity,
  resourceKey,
  type CloudInventory,
  type CloudPagesProject,
  type CloudResourceRef,
  type CloudWorker,
  type Project,
  type ResolvedResource,
} from '@org/core';
import type {
  LatestDeployment,
  ProjectView,
  ProjectViewKind,
  ProjectViews,
  DiscoveryGroup,
  FailedDeployment,
} from './dashboard-projects.models';

/**
 * The Projects dashboard's model (spec 019).
 *
 * Two kinds of project, never confused:
 *
 * - **Saved** projects are DevFlare's own rows. What they own is exactly their
 *   persisted `ProjectResource` links — resolved against Cloudflare so a link
 *   whose resource vanished shows as missing instead of disappearing.
 * - **Discovered** projects are Workers and Pages nobody owns yet, grouped by
 *   application name or a configured alias. They are suggestions: nothing is
 *   persisted until someone saves one.
 *
 * Name matching never creates ownership. It only (a) groups unowned resources
 * into discovered projects and (b) suggests unowned resources to a saved
 * project whose name they resemble, for its owner to link or ignore.
 */

export function buildProjectViews(input: {
  saved: readonly Project[];
  inventory: CloudInventory | null;
  /** Why `inventory` is null — shown on every saved link. */
  unavailable?: string;
  /** The user's discovery groups. */
  identities: readonly DiscoveryGroup[];
}): ProjectViews {
  const identities = input.identities;
  const owned = ownershipIndex(input.saved);
  const unowned = input.inventory
    ? allInventoryRefs(input.inventory).filter(
        (ref) => !owned.has(resourceKey(ref.type, ref.resourceId)),
      )
    : [];
  const claimed = new Set<string>();
  const slugs = new Set<string>();

  // Oldest first, so a suggestion two projects both resemble goes to the one
  // that existed first — deterministic, and still only a suggestion.
  const byAge = [...input.saved].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  const projects = byAge.map((project) => {
    const watched = watchedFor(project.name, identities);
    const suggestions = unowned.filter(
      (ref) =>
        !claimed.has(resourceKey(ref.type, ref.resourceId)) &&
        (watched
          ? matchesGroup(watched, ref)
          : matchesName(project.name, ref.name)),
    );
    for (const ref of suggestions) {
      claimed.add(resourceKey(ref.type, ref.resourceId));
    }

    return toView({
      kind: 'saved',
      name: project.name,
      slug: uniqueSlug(
        slugFromName(project.name) || project.id,
        slugs,
        () => `${slugFromName(project.name)}-${project.id.slice(0, 8)}`,
      ),
      project,
      resources: resolveProjectResources(
        project.resources,
        input.inventory,
        input.unavailable,
      ),
      suggestions,
      repoUrl: project.repoUrl,
      domains: watched?.domains ?? [],
    });
  });

  // Discovered projects are built only from the kinds the dashboard always
  // grouped. A lone bucket or namespace is not a project; it is found from the
  // Cloud section or suggested to a saved project.
  const remaining = unowned.filter(
    (ref) =>
      !claimed.has(resourceKey(ref.type, ref.resourceId)) &&
      (ref.type === 'pages' || ref.type === 'worker'),
  );
  const used = new Set<string>();
  const discovered: ProjectView[] = [];

  const savedWatched = new Set(
    input.saved.map((project) => watchedFor(project.name, identities)?.slug),
  );

  // Without the inventory nothing can be said to be discovered, not even a site
  // known only by its domain.
  for (const watched of input.inventory ? identities : []) {
    if (savedWatched.has(watched.slug)) continue;
    const refs = remaining.filter(
      (ref) =>
        !used.has(resourceKey(ref.type, ref.resourceId)) &&
        matchesGroup(watched, ref),
    );
    // A route-only site (known domain, no Pages/Worker the token can see)
    // is still a live project worth listing.
    if (!refs.length && !watched.domains?.length) continue;
    for (const ref of refs) used.add(resourceKey(ref.type, ref.resourceId));

    discovered.push(
      discoveredView(watched.name, watched.slug, refs, slugs, watched),
    );
  }

  for (const ref of remaining) {
    if (used.has(resourceKey(ref.type, ref.resourceId))) continue;
    used.add(resourceKey(ref.type, ref.resourceId));
    discovered.push(
      discoveredView(ref.name, slugFromName(ref.name), [ref], slugs),
    );
  }

  return {
    projects: byActivity(projects),
    discovered: byActivity(discovered),
  };
}

export function findProjectView(
  slug: string,
  views: ProjectViews,
): ProjectView | null {
  return (
    views.projects.find((view) => view.slug === slug) ??
    // Links from elsewhere (the Cloud views) use the id, which never changes.
    views.projects.find((view) => view.project?.id === slug) ??
    views.discovered.find((view) => view.slug === slug) ??
    null
  );
}

/** Links whose resource is missing or unverifiable — worth flagging on a card. */
export function unresolvedCount(view: ProjectView): number {
  return view.resources.filter((resource) => resource.state !== 'available')
    .length;
}

/** The custom host names a resource serves, without Cloudflare's own ones. */
export function resourceHosts(ref: CloudResourceRef): string[] {
  const domains =
    ref.detail.type === 'pages'
      ? ref.detail.pages.domains
      : ref.detail.type === 'worker'
        ? ref.detail.worker.domains
        : [];
  return domains
    .map((domain) => domain.toLowerCase())
    .filter((domain) => !/\.(pages|workers)\.dev$/.test(domain));
}

export function resourceUrl(
  project: CloudPagesProject | null,
  worker: CloudWorker | null,
): string | null {
  return resourceUrls(project, worker)[0] ?? null;
}

/**
 * Every public URL Cloudflare reported for a resource, with its custom hostname
 * ahead of the generated Pages fallback. Cloudflare currently sends `.pages.dev`
 * first, but that is rarely the address an owner wants to share.
 */
export function resourceUrls(
  project: CloudPagesProject | null,
  worker: CloudWorker | null,
): string[] {
  const domains = [
    ...(project?.domains ?? []),
    ...(project?.subdomain ? [project.subdomain] : []),
    ...(worker?.domains ?? []),
  ];
  const unique = [...new Set(domains)];

  return unique
    .sort(
      (left, right) =>
        Number(left.endsWith('.pages.dev')) -
        Number(right.endsWith('.pages.dev')),
    )
    .map((domain) => `https://${domain}`);
}

export function repoHref(repoUrl: string | null, repo: string | null): string {
  if (repoUrl) return repoUrl;
  if (!repo) return '#';
  return repo.startsWith('http') ? repo : `https://github.com/${repo}`;
}

/** "github.com/you/my-project" — the part of a repository URL worth reading. */
export function repoLabel(href: string): string {
  return href.replace(/^https?:\/\//, '');
}

/**
 * Only Pages reports deployments in the overview payload; Workers expose
 * versions, which need a per-Worker request and are shown on the Worker page.
 */
export function latestDeployment(
  pages: readonly CloudPagesProject[],
): LatestDeployment | null {
  let newest: LatestDeployment | null = null;

  for (const project of pages) {
    const deployment = project.latestDeployment;
    if (!deployment) continue;

    const time = new Date(deployment.createdOn).getTime();
    if (!Number.isFinite(time)) continue;

    if (!newest || time > new Date(newest.deployment.createdOn).getTime()) {
      newest = { pagesProject: project.name, deployment };
    }
  }

  return newest;
}

/** Newest first. Only failures: a cancelled build is somebody's decision. */
export function failedDeployments(
  inventory: CloudInventory | null,
  saved: readonly Project[],
  accountId: string | null,
): FailedDeployment[] {
  const owned = ownershipIndex(saved);
  return (inventory?.pages.items ?? [])
    .flatMap(({ name, latestDeployment: deployment }) =>
      deployment?.status === 'failure'
        ? [
            {
              pagesProject: name,
              project: owned.get(resourceKey('pages', name))?.project ?? null,
              deployment,
              // Cloudflare fills in ":account" itself when the id is unknown.
              logUrl: `https://dash.cloudflare.com/?to=/${accountId ?? ':account'}/pages/view/${encodeURIComponent(name)}/${deployment.id}`,
            },
          ]
        : [],
    )
    .sort((a, b) =>
      b.deployment.createdOn.localeCompare(a.deployment.createdOn),
    );
}

/** How many resources of the account no project owns. */
export function unassignedCount(
  inventory: CloudInventory,
  saved: readonly Project[],
): number {
  const owned = ownershipIndex(saved);
  return allInventoryRefs(inventory).filter(
    (ref) => !owned.has(resourceKey(ref.type, ref.resourceId)),
  ).length;
}

export function slugFromName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function discoveredView(
  name: string,
  slug: string,
  refs: CloudResourceRef[],
  slugs: Set<string>,
  watched?: DiscoveryGroup,
): ProjectView {
  const resources = refs.map(discoveredResource);
  const pagesRepo =
    resources.find(
      (resource) =>
        resource.detail?.type === 'pages' && resource.detail.pages.repo,
    )?.detail ?? null;

  return toView({
    kind: 'discovered',
    name,
    slug: uniqueSlug(slug || 'project', slugs, () => `${slug}-cloud`),
    project: null,
    resources,
    suggestions: [],
    repoUrl:
      pagesRepo?.type === 'pages' && pagesRepo.pages.repo
        ? repoHref(null, pagesRepo.pages.repo)
        : null,
    domains: watched?.domains ?? [],
  });
}

function toView(input: {
  kind: ProjectViewKind;
  name: string;
  slug: string;
  project: Project | null;
  resources: ResolvedResource[];
  suggestions: CloudResourceRef[];
  repoUrl: string | null;
  domains: readonly string[];
}): ProjectView {
  const pages: CloudPagesProject[] = [];
  const workers: CloudWorker[] = [];
  for (const resource of input.resources) {
    if (resource.detail?.type === 'pages') pages.push(resource.detail.pages);
    if (resource.detail?.type === 'worker') {
      workers.push(resource.detail.worker);
    }
  }

  const groupUrls = input.domains.map((domain) => `https://${domain}`);
  const publicUrls = uniquePublicUrls([
    ...groupUrls,
    ...pages.flatMap((project) => resourceUrls(project, null)),
    ...workers.flatMap((worker) => resourceUrls(null, worker)),
  ]);

  const pagesRepo = pages.find((project) => project.repo)?.repo ?? null;

  return {
    kind: input.kind,
    name: input.name,
    slug: input.slug,
    project: input.project,
    resources: input.resources,
    suggestions: input.suggestions,
    pages,
    workers,
    repoUrl: input.repoUrl ?? (pagesRepo ? repoHref(null, pagesRepo) : null),
    url: publicUrls[0] ?? null,
    groupUrls,
    lastActivity: newest(
      input.resources.map((resource) => resourceActivity(resource.detail)),
    ),
    latestDeployment: latestDeployment(pages),
  };
}

function byActivity(views: ProjectView[]): ProjectView[] {
  const time = (view: ProjectView) =>
    new Date(view.lastActivity ?? view.project?.createdAt ?? 0).getTime() || 0;
  return [...views].sort((a, b) => time(b) - time(a));
}

function newest(dates: readonly (string | null)[]): string | null {
  const times = dates
    .filter((date): date is string => Boolean(date))
    .map((date) => new Date(date).getTime())
    .filter(Number.isFinite);
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
}

function uniqueSlug(
  preferred: string,
  taken: Set<string>,
  fallback: () => string,
): string {
  let slug = taken.has(preferred) ? fallback() : preferred;
  let counter = 2;
  while (taken.has(slug)) slug = `${preferred}-${counter++}`;
  taken.add(slug);
  return slug;
}

function uniquePublicUrls(urls: readonly string[]): string[] {
  return [...new Set(urls)].sort(
    (left, right) =>
      Number(left.endsWith('.pages.dev')) -
      Number(right.endsWith('.pages.dev')),
  );
}

/** The watched entry a saved project *is*, by exact name, slug or alias. */
function watchedFor(
  name: string,
  identities: readonly DiscoveryGroup[],
): DiscoveryGroup | null {
  const normalized = normalizeName(name);
  return (
    identities.find((watched) =>
      [watched.name, watched.slug, ...(watched.aliases ?? [])]
        .map(normalizeName)
        .includes(normalized),
    ) ?? null
  );
}

/** By name, slug or alias; or because it serves one of the group's domains. */
export function matchesGroup(
  target: DiscoveryGroup,
  ref: CloudResourceRef,
): boolean {
  if (resourceHosts(ref).some((host) => target.domains?.includes(host))) {
    return true;
  }
  return [target.name, target.slug, ...(target.aliases ?? [])].some((name) =>
    matchesName(name, ref.name),
  );
}

function matchesName(name: string, candidate: string): boolean {
  const accepted = normalizeName(name);
  // Too short to mean anything: "ui" would claim half the account.
  if (accepted.length < 3) return false;
  return normalizeName(candidate).includes(accepted);
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}
