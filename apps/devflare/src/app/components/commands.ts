import { computed, inject, type Signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  CloudflareAccount,
  DashboardCustomization,
  ProjectHub,
  type CloudPagesProject,
} from '@org/core';
import type { Command, Question } from '@org/shell';
import { VoltToastService } from '@voltui/components/quartz';
import { buildProjectViews } from '../pages/(app)/dashboard-projects';
import type { ProjectView } from '../pages/(app)/dashboard-projects.models';

/** The one question asked before Cloudflare builds production again. */
export function redeployQuestion(project: CloudPagesProject): Question {
  return {
    title: `Redeploy ${project.name}?`,
    body: `Cloudflare builds ${project.productionBranch} again and puts it in production. The current version stays in the history.`,
    action: 'Redeploy',
  };
}

const PAGES = [
  { label: 'Projects', link: '/' },
  { label: 'Cloud', link: '/cloud' },
  { label: 'Import projects', link: '/import' },
  { label: 'Settings', link: '/settings' },
] as const;

interface Actions {
  go(link: string[]): unknown;
  open(url: string): unknown;
  redeploy(project: CloudPagesProject): unknown;
}

/** Every project first, then what can be done with each, then the pages. */
export function projectCommands(
  views: readonly ProjectView[],
  actions: Actions,
): Command[] {
  return [
    ...views.map((view) => ({
      id: `project-${view.slug}`,
      label: view.name,
      group: 'Projects',
      detail: view.kind === 'discovered' ? 'Not saved yet' : undefined,
      run: () => actions.go(['/projects', view.slug]),
    })),
    ...views.flatMap((view): Command[] => {
      const { url, repoUrl } = view;
      return [
        ...(url
          ? [
              {
                id: `visit-${view.slug}`,
                label: `Visit ${view.name}`,
                group: 'Actions',
                detail: url,
                run: () => actions.open(url),
              },
            ]
          : []),
        ...(repoUrl
          ? [
              {
                id: `repo-${view.slug}`,
                label: `Open ${view.name} on GitHub`,
                group: 'Actions',
                detail: repoUrl,
                run: () => actions.open(repoUrl),
              },
            ]
          : []),
        // Only a project connected to a repository can be built by Cloudflare.
        ...view.pages
          .filter((project) => project.gitConnected)
          .map((project) => ({
            id: `redeploy-${view.slug}-${project.name}`,
            label: `Redeploy ${project.name}`,
            group: 'Actions',
            detail: `Production, from ${project.productionBranch}`,
            keywords: `${view.name} deploy`,
            confirm: redeployQuestion(project),
            run: () => actions.redeploy(project),
          })),
      ];
    }),
    ...PAGES.map((page) => ({
      id: `page-${page.link}`,
      label: page.label,
      group: 'Pages',
      run: () => actions.go([page.link]),
    })),
  ];
}

/** What the palette of the hub finds, from the same data as the home. */
export function injectCommands(): {
  commands: Signal<Command[]>;
  loading: Signal<boolean>;
  load: () => void;
} {
  const hub = inject(ProjectHub);
  const custom = inject(DashboardCustomization);
  const cloud = inject(CloudflareAccount);
  const router = inject(Router);
  const toast = inject(VoltToastService);

  const actions: Actions = {
    go: (link) => router.navigate(link),
    open: (url) => window.open(url, '_blank', 'noopener'),
    async redeploy(project) {
      try {
        await cloud.deployPages(project.name);
        toast.success(`Redeploy started for ${project.name}.`);
        await hub.load(true);
      } catch (error: unknown) {
        toast.error(
          error instanceof Error ? error.message : 'Could not start redeploy',
        );
      }
    },
  };

  return {
    commands: computed(() => {
      const views = buildProjectViews({
        saved: hub.projects() ?? [],
        inventory: hub.inventory(),
        unavailable: hub.unavailable() ?? undefined,
        identities: custom.identities() ?? [],
      });
      return projectCommands([...views.projects, ...views.discovered], actions);
    }),
    loading: hub.loading,
    load: () => {
      // Another page may have loaded only half of it.
      if (!hub.loading() && (!hub.projects() || hub.checking())) {
        void hub.load();
      }
      if (!custom.identities()) void custom.load().catch(() => undefined);
    },
  };
}
