import type {
  CloudDeployment,
  CloudPagesProject,
  CloudResourceRef,
  CloudWorker,
  Project,
  ResolvedResource,
} from '@org/core';

export interface DiscoveryGroup {
  name: string;
  slug: string;
  aliases?: readonly string[];
  /**
   * Host names the application answers on, as its owner wrote them. Cloudflare
   * does not report every one (a Worker route, for example).
   */
  domains?: readonly string[];
}

export type ProjectViewKind = 'saved' | 'discovered';

export interface ProjectView {
  kind: ProjectViewKind;
  name: string;
  slug: string;
  /** The saved row. Null for a discovered project. */
  project: Project | null;
  /**
   * Saved: every persisted link, resolved (available / missing / unverifiable).
   * Discovered: the grouped resources, all available, none persisted.
   */
  resources: ResolvedResource[];
  /** Saved only: unowned resources whose names resemble this project. */
  suggestions: CloudResourceRef[];
  /** The available Pages projects and Workers — for URLs and deployments. */
  pages: CloudPagesProject[];
  workers: CloudWorker[];
  repoUrl: string | null;
  url: string | null;
  /** The group's own domains, listed besides what Cloudflare reports. */
  groupUrls: string[];
  lastActivity: string | null;
  /** Newest Pages deployment across the project, with the project it belongs to. */
  latestDeployment: LatestDeployment | null;
}

export interface LatestDeployment {
  pagesProject: string;
  deployment: CloudDeployment;
}

export interface ProjectViews {
  projects: ProjectView[];
  discovered: ProjectView[];
}

/** A Pages project whose newest deployment failed, and where to read why. */
export interface FailedDeployment {
  pagesProject: string;
  /** The saved project that owns it, if any. */
  project: Project | null;
  deployment: CloudDeployment;
  logUrl: string;
}
