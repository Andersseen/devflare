/**
 * "Does this resource exist on the connected Cloudflare account?" — asked
 * before a project may claim it (spec 019).
 *
 * Three answers, never two. `not-found` means Cloudflare listed that product
 * and the resource was not in it. `unverifiable` means the listing itself was
 * refused or failed — a token without R2 permission knows nothing about
 * buckets, and treating that as "not found" (or, worse, as "fine") would be
 * making the answer up.
 *
 * No h3 here, so it stays unit-testable; the route maps outcomes to statuses.
 */

import {
  CloudflareApiError,
  listD1Databases,
  listKvNamespaces,
  listPagesProjects,
  listR2Buckets,
  listWorkers,
  type CloudflareConfig,
  type Listing,
} from './cloudflare';
import type { ProjectResourceType } from './project-rows';

/** One resource as the inventory knows it: stable id plus current label. */
export interface InventoryRef {
  resourceId: string;
  resourceName: string;
}

export type InventoryReader = (
  type: ProjectResourceType,
  refresh: boolean,
) => Promise<{ items: InventoryRef[]; truncated: boolean }>;

export type VerifyOutcome =
  | { status: 'found'; resourceId: string; resourceName: string }
  | { status: 'not-found' }
  | {
      status: 'unverifiable';
      reason: string;
      /** Upstream status: 401/403 is a permission problem, else availability. */
      httpStatus: number;
    };

function refs<T>(
  listing: Listing<T>,
  toRef: (item: T) => InventoryRef,
): { items: InventoryRef[]; truncated: boolean } {
  return { items: listing.items.map(toRef), truncated: listing.truncated };
}

/**
 * Maps each product's listing to the identifier this table stores. D1 and KV
 * have a stable id distinct from their (renamable) label, so the id is the
 * key; Workers, Pages and R2 are addressed by name everywhere in the API, and
 * the name is what cannot change.
 */
export function cloudflareInventoryReader(
  config: CloudflareConfig,
): InventoryReader {
  return async (type, refresh) => {
    switch (type) {
      case 'worker':
        return {
          items: (await listWorkers(config, refresh)).map((script) => ({
            resourceId: script.id,
            resourceName: script.id,
          })),
          truncated: false,
        };
      case 'pages':
        return refs(await listPagesProjects(config, refresh), (project) => ({
          resourceId: project.name,
          resourceName: project.name,
        }));
      case 'd1':
        return refs(await listD1Databases(config, refresh), (database) => ({
          resourceId: database.uuid,
          resourceName: database.name,
        }));
      case 'kv':
        return refs(await listKvNamespaces(config, refresh), (namespace) => ({
          resourceId: namespace.id,
          resourceName: namespace.title,
        }));
      case 'r2':
        return refs(await listR2Buckets(config, refresh), (bucket) => ({
          resourceId: bucket.name,
          resourceName: bucket.name,
        }));
    }
  };
}

export async function verifyCloudflareResource(
  type: ProjectResourceType,
  resourceId: string,
  read: InventoryReader,
): Promise<VerifyOutcome> {
  try {
    // The memoized listing first; a miss is re-asked fresh, because a resource
    // created in the last minute is exactly the one someone is about to link.
    const cached = await read(type, false);
    let match = cached.items.find((ref) => ref.resourceId === resourceId);
    let truncated = cached.truncated;
    if (!match) {
      const fresh = await read(type, true);
      match = fresh.items.find((ref) => ref.resourceId === resourceId);
      truncated = fresh.truncated;
    }

    if (match) {
      return {
        status: 'found',
        resourceId: match.resourceId,
        resourceName: match.resourceName,
      };
    }
    // Part of the listing was never read, so its absence proves nothing.
    if (truncated) {
      return {
        status: 'unverifiable',
        reason: 'The account has more resources than DevFlare could list',
        httpStatus: 502,
      };
    }
    return { status: 'not-found' };
  } catch (error) {
    if (error instanceof CloudflareApiError) {
      return {
        status: 'unverifiable',
        reason: error.message,
        httpStatus: error.status,
      };
    }
    return {
      status: 'unverifiable',
      reason: 'Cloudflare could not be asked',
      httpStatus: 502,
    };
  }
}

export const RESOURCE_TYPE_LABELS: Record<ProjectResourceType, string> = {
  worker: 'Worker',
  pages: 'Pages project',
  d1: 'D1 database',
  kv: 'KV namespace',
  r2: 'R2 bucket',
};
