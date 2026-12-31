import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { Command } from '@org/shell';
import { CI_STATE_LABEL } from '../../shared/ci-state';
import type { PullRequestDto, RepositoryDto } from '../../shared/dto';
import { RadarApi } from './radar-api.service';
import { Remote } from './remote';

interface Actions {
  go(link: (string | number)[]): unknown;
  open(url: string): unknown;
}

/** Followed repositories and their open pull requests. */
export function radarCommands(
  repositories: readonly RepositoryDto[],
  pullRequests: readonly PullRequestDto[],
  actions: Actions,
): Command[] {
  return [
    ...repositories.map((repo) => ({
      id: `repo-${repo.id}`,
      label: repo.fullName,
      group: 'Repositories',
      detail: [CI_STATE_LABEL[repo.ci.state], repo.description]
        .filter(Boolean)
        .join(' · '),
      run: () => actions.go(['/repositories', repo.id]),
    })),
    ...pullRequests.map((pr) => ({
      id: `pr-${pr.id}`,
      label: `#${pr.number} ${pr.title}`,
      group: 'Pull requests',
      detail: `${pr.repositoryFullName} · ${pr.author ?? 'unknown author'} · opens on GitHub`,
      keywords: pr.headRef,
      run: () => actions.open(pr.htmlUrl),
    })),
  ];
}

/** What the palette finds, read again every time it opens. */
export function injectCommands() {
  const api = inject(RadarApi);
  const router = inject(Router);
  const repositories = new Remote(() => api.repositories());
  const pullRequests = new Remote(() => api.pullRequests());

  return {
    commands: computed(() =>
      radarCommands(
        repositories.data()?.repositories ?? [],
        pullRequests.data()?.pullRequests ?? [],
        {
          go: (link) => router.navigate(link),
          open: (url) => window.open(url, '_blank', 'noopener'),
        },
      ),
    ),
    loading: computed(() => repositories.loading() || pullRequests.loading()),
    load: () => {
      void repositories.load();
      void pullRequests.load();
    },
  };
}
