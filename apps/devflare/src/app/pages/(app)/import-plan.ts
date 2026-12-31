import {
  allInventoryRefs,
  ownershipIndex,
  resourceKey,
  type CloudInventory,
  type CloudResourceRef,
  type Project,
} from '@org/core';
import {
  buildProjectViews,
  matchesGroup,
  repoHref,
  resourceHosts,
} from './dashboard-projects';
import type { DiscoveryGroup } from './dashboard-projects.models';

/**
 * What the import screen proposes: every unowned resource sorted into projects,
 * by name and by domain. A proposal and nothing more. It is a pure function,
 * it writes nothing, and its owner corrects it before anything is created.
 */
export interface ImportProposal {
  id: string;
  name: string;
  /** Set when the resources would join a project that already exists. */
  projectId: string | null;
  repoUrl: string | null;
  refs: CloudResourceRef[];
}

export interface ImportPlan {
  proposals: ImportProposal[];
  /** Resources nothing suggests a project for (a lone database, say). */
  unassigned: CloudResourceRef[];
}

/**
 * Words that say what a deployment *is*, not which application it belongs to.
 * Only dropped from the end of a name, so "dev-auth" and "web-tools" survive.
 */
const ROLE_WORDS = new Set(
  (
    'admin api app assets backend backup backups bucket cache client cron ' +
    'dashboard database db demo dev docs edge files frontend images jobs kv ' +
    'landing mail media panel preview prod production proxy queue r2 server ' +
    'site stage staging static storage store test uploads web website worker ' +
    'workers www'
  ).split(' '),
);

const tokensOf = (value: string): string[] =>
  value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** "andersend-api-prod" → ["andersend"]. Always keeps at least one word. */
export function stemOf(name: string): string[] {
  const tokens = tokensOf(name);
  while (tokens.length > 1 && ROLE_WORDS.has(tokens[tokens.length - 1])) {
    tokens.pop();
  }
  return tokens;
}

/** Splits a host into its registrable domain and what comes before it. */
function splitHost(host: string): { site: string[]; labels: string[] } {
  const parts = host.split('.');
  const secondLevel =
    parts.length > 2 &&
    parts[parts.length - 1].length === 2 &&
    /^(co|com|org|net|gov|ac|edu)$/.test(parts[parts.length - 2]);
  const cut = Math.max(parts.length - (secondLevel ? 3 : 2), 0);
  return {
    site: parts.slice(cut),
    labels: parts.slice(0, cut).filter((label) => !ROLE_WORDS.has(label)),
  };
}

/**
 * The application a host belongs to: "api.shop.example.com" and
 * "shop.example.com" are both `shop`; "api.shop.com" is `shop` too. When a
 * domain carries several applications as subdomains, the bare domain says
 * nothing about which one a resource belongs to, so it gives null.
 */
function hostKey(host: string, shared: ReadonlySet<string>): string | null {
  const { site, labels } = splitHost(host);
  if (labels.length) return stemOf(labels[labels.length - 1]).join('-');
  return shared.has(site.join('.')) ? null : stemOf(site[0]).join('-');
}

const startsWith = (tokens: readonly string[], prefix: readonly string[]) =>
  prefix.length <= tokens.length &&
  prefix.every((token, index) => tokens[index] === token);

/** Too short to group by: "ui" or "my" would gather unrelated things. */
const meaningful = (tokens: readonly string[]) => tokens.join('').length >= 3;

const titleCase = (tokens: readonly string[]) =>
  tokens.map((token) => token[0].toUpperCase() + token.slice(1)).join(' ');

const isApp = (ref: CloudResourceRef) =>
  ref.type === 'pages' || ref.type === 'worker';

export function buildImportPlan(input: {
  saved: readonly Project[];
  inventory: CloudInventory;
  identities: readonly DiscoveryGroup[];
}): ImportPlan {
  const owned = ownershipIndex(input.saved);
  const all = allInventoryRefs(input.inventory);
  const pending = new Map(
    all
      .map((ref) => [resourceKey(ref.type, ref.resourceId), ref] as const)
      .filter(([key]) => !owned.has(key)),
  );
  const take = (refs: readonly CloudResourceRef[]) => {
    for (const ref of refs)
      pending.delete(resourceKey(ref.type, ref.resourceId));
    return [...refs];
  };
  const proposals: ImportProposal[] = [];

  // 1. What the project pages already suggest for projects that exist.
  for (const view of buildProjectViews(input).projects) {
    if (!view.project || !view.suggestions.length) continue;
    proposals.push({
      id: `project:${view.project.id}`,
      name: view.name,
      projectId: view.project.id,
      repoUrl: null,
      refs: take(view.suggestions),
    });
  }

  // 2. The user's own discovery groups.
  for (const group of input.identities) {
    const refs = [...pending.values()].filter((ref) =>
      matchesGroup(group, ref),
    );
    if (!refs.some(isApp)) continue;
    proposals.push(newProposal(group.name, take(refs)));
  }

  // 3. The rest of the Workers and Pages, by name and domain.
  const clusters = clusterApps([...pending.values()].filter(isApp), all);
  for (const cluster of clusters) take(cluster.refs);

  // 4. Databases, buckets and namespaces join the application whose name they
  //    start with, the most specific one first.
  const bySpecificity = [...clusters].sort(
    (a, b) => b.stem.length - a.stem.length,
  );
  for (const ref of [...pending.values()]) {
    const tokens = tokensOf(ref.name);
    const home = bySpecificity.find((cluster) =>
      startsWith(tokens, cluster.stem),
    );
    if (home && meaningful(home.stem)) home.refs.push(...take([ref]));
  }

  for (const cluster of clusters) {
    // A lone resource keeps its whole name: "todo-cron" is not a "Todo" app.
    const words =
      cluster.refs.length === 1 ? tokensOf(cluster.refs[0].name) : cluster.stem;
    proposals.push(newProposal(titleCase(words), cluster.refs));
  }

  const ids = new Map<string, number>();
  for (const proposal of proposals) {
    const seen = ids.get(proposal.id) ?? 0;
    ids.set(proposal.id, seen + 1);
    if (seen) proposal.id = `${proposal.id}~${seen + 1}`;
  }

  return {
    // Groups first: they are what this screen is for.
    proposals: proposals.sort(
      (a, b) =>
        Number(b.projectId !== null) - Number(a.projectId !== null) ||
        b.refs.length - a.refs.length ||
        a.name.localeCompare(b.name),
    ),
    unassigned: [...pending.values()],
  };
}

function newProposal(name: string, refs: CloudResourceRef[]): ImportProposal {
  const repo = refs
    .map((ref) => (ref.detail.type === 'pages' ? ref.detail.pages.repo : null))
    .find(Boolean);
  return {
    id: `new:${tokensOf(name).join('-')}`,
    name,
    projectId: null,
    repoUrl: repo ? repoHref(null, repo) : null,
    refs,
  };
}

interface Cluster {
  stem: string[];
  refs: CloudResourceRef[];
}

function clusterApps(
  apps: readonly CloudResourceRef[],
  all: readonly CloudResourceRef[],
): Cluster[] {
  // Domains with an application on a subdomain, across the whole account.
  const shared = new Set(
    all
      .flatMap(resourceHosts)
      .map(splitHost)
      .filter(({ labels }) => labels.length)
      .map(({ site }) => site.join('.')),
  );

  const nodes = apps.map((ref) => ({
    ref,
    stem: stemOf(ref.name),
    hosts: resourceHosts(ref),
  }));
  const parent = nodes.map((_, index) => index);
  const find = (index: number): number =>
    parent[index] === index ? index : (parent[index] = find(parent[index]));

  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      if (related(nodes[a], nodes[b], shared)) parent[find(b)] = find(a);
    }
  }

  const clusters = new Map<number, Cluster>();
  nodes.forEach((node, index) => {
    const root = find(index);
    const cluster = clusters.get(root);
    if (!cluster) {
      clusters.set(root, { stem: node.stem, refs: [node.ref] });
      return;
    }
    cluster.refs.push(node.ref);
    if (node.stem.length < cluster.stem.length) cluster.stem = node.stem;
  });
  return [...clusters.values()];
}

interface Node {
  stem: string[];
  hosts: string[];
}

function related(a: Node, b: Node, shared: ReadonlySet<string>): boolean {
  if (
    (meaningful(a.stem) && startsWith(b.stem, a.stem)) ||
    (meaningful(b.stem) && startsWith(a.stem, b.stem))
  ) {
    return true;
  }
  if (a.hosts.some((host) => b.hosts.includes(host))) return true;

  const keysOf = (node: Node) =>
    node.hosts
      .map((host) => hostKey(host, shared))
      .filter((key): key is string => key !== null && key.length >= 3);
  const aKeys = keysOf(a);
  const bKeys = keysOf(b);
  return (
    aKeys.some((key) => bKeys.includes(key)) ||
    aKeys.includes(b.stem.join('-')) ||
    bKeys.includes(a.stem.join('-'))
  );
}
