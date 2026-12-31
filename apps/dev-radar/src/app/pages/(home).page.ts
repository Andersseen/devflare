import type { RouteMeta } from '@analogjs/router';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import {
  VoltCard,
  VoltCardContent,
  VoltCardHeader,
  VoltCardTitle,
  VoltNativeButton,
} from '@voltui/components/quartz';
import { DOMAIN_EVENT_LABEL } from '../../shared/domain-events';
import type { OverviewDto } from '../../shared/dto';
import { CiBadgeComponent } from '../components/ci-badge.component';
import { DisconnectedNoticeComponent } from '../components/disconnected-notice.component';
import { PageStateComponent } from '../components/page-state.component';
import { timeAgo } from '../radar/format';
import { RadarApi } from '../radar/radar-api.service';
import { Remote } from '../radar/remote';

export const routeMeta: RouteMeta = {
  title: 'Overview · DevRadar',
};

@Component({
  selector: 'app-overview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    LucideAngularModule,
    VoltNativeButton,
    VoltCard,
    VoltCardContent,
    VoltCardHeader,
    VoltCardTitle,
    CiBadgeComponent,
    DisconnectedNoticeComponent,
    PageStateComponent,
  ],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-3xl font-bold tracking-tight">Overview</h1>
        <p class="mt-1 text-muted-foreground">
          What needs attention across the repositories you follow.
        </p>
      </div>

      @if (overview.loading()) {
        <app-page-state kind="loading" />
      } @else if (overview.status() === 'error') {
        <app-page-state
          kind="error"
          [message]="overview.error() ?? ''"
          (retry)="overview.load()"
        />
      } @else if (overview.data(); as data) {
        <app-disconnected-notice
          [connection]="data.connection"
          [empty]="data.totals.availableRepositories === 0"
        />

        @if (
          data.connection.configured &&
          data.totals.repositories === 0 &&
          data.totals.availableRepositories > 0
        ) {
          <div
            class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center"
            data-testid="not-following"
          >
            <p class="font-medium">You are not following any repositories</p>
            <p class="max-w-md text-sm text-muted-foreground">
              GitHub has {{ data.totals.availableRepositories }} available.
              Select the ones you care about and this page will summarise
              exactly those.
            </p>
            <a
              routerLink="/repositories"
              [queryParams]="{ manage: 1 }"
              voltButton
              data-testid="select-repositories"
              >Select repositories</a
            >
          </div>
        } @else if (data.totals.availableRepositories > 0) {
          <p class="text-sm text-muted-foreground" data-testid="scope-note">
            Showing {{ data.totals.repositories }} followed of
            {{ data.totals.availableRepositories }} available repositories.
            <a
              routerLink="/repositories"
              [queryParams]="{ manage: 1 }"
              class="font-medium text-primary underline"
              >Manage repositories</a
            >
          </p>
        }

        <section
          class="grid grid-cols-2 gap-3 lg:grid-cols-5"
          aria-label="Totals"
          data-testid="totals"
        >
          @for (stat of stats(data); track stat.label) {
            <a
              [routerLink]="stat.link"
              [queryParams]="stat.query"
              class="rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <p
                class="text-xs font-medium uppercase tracking-wide text-muted-foreground"
              >
                {{ stat.label }}
              </p>
              <p
                class="mt-1 text-3xl font-bold tabular-nums"
                [attr.data-stat]="stat.key"
              >
                {{ stat.value }}
              </p>
            </a>
          }
        </section>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <volt-card>
            <volt-card-header>
              <volt-card-title>Needs attention</volt-card-title>
            </volt-card-header>
            <volt-card-content>
              @if (data.attention.length === 0) {
                <p class="text-sm text-muted-foreground">
                  @if (data.totals.repositories === 0) {
                    No followed repositories.
                  } @else {
                    No repository has failing or running CI.
                  }
                </p>
              } @else {
                <ul class="divide-y divide-border" data-testid="attention">
                  @for (repo of data.attention; track repo.id) {
                    <li class="flex items-start justify-between gap-3 py-2">
                      <div class="min-w-0">
                        <a
                          [routerLink]="['/repositories', repo.id]"
                          class="block truncate font-medium hover:text-primary"
                        >
                          {{ repo.fullName }}
                        </a>
                        <p class="text-sm text-muted-foreground">
                          {{
                            repo.ci.state === 'failure' ? 'Failed' : 'Running'
                          }}:
                          @for (run of repo.runs; track run.id) {
                            <a
                              [href]="run.htmlUrl"
                              target="_blank"
                              rel="noreferrer"
                              class="text-primary underline"
                              >{{ run.name }} #{{ run.runNumber }}</a
                            >{{ $last ? '' : ', ' }}
                          } @empty {
                            the run is no longer stored; see the repository.
                          }
                        </p>
                      </div>
                      <app-ci-badge [state]="repo.ci.state" />
                    </li>
                  }
                </ul>
              }
            </volt-card-content>
          </volt-card>

          <volt-card>
            <volt-card-header>
              <volt-card-title>Recent releases</volt-card-title>
            </volt-card-header>
            <volt-card-content>
              @if (data.recentReleases.length === 0) {
                <p class="text-sm text-muted-foreground">
                  No releases synced yet.
                </p>
              } @else {
                <ul class="divide-y divide-border">
                  @for (release of data.recentReleases; track release.id) {
                    <li
                      class="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span class="min-w-0 truncate">
                        <a
                          [href]="release.htmlUrl"
                          target="_blank"
                          rel="noreferrer"
                          class="font-medium hover:text-primary"
                          >{{ release.tag }}</a
                        >
                        <span class="text-muted-foreground">
                          · {{ release.repositoryFullName }}</span
                        >
                      </span>
                      <span class="shrink-0 text-xs text-muted-foreground">{{
                        ago(release.publishedAt)
                      }}</span>
                    </li>
                  }
                </ul>
              }
            </volt-card-content>
          </volt-card>
        </div>

        <volt-card>
          <volt-card-header>
            <volt-card-title>Recent activity</volt-card-title>
          </volt-card-header>
          <volt-card-content>
            @if (data.recentActivity.length === 0) {
              <p class="text-sm text-muted-foreground">
                Events appear here as GitHub delivers webhooks.
              </p>
            } @else {
              <ul class="divide-y divide-border">
                @for (item of data.recentActivity; track item.id) {
                  <li
                    class="flex flex-wrap items-baseline justify-between gap-x-3 py-2 text-sm"
                  >
                    <span class="min-w-0">
                      <span class="font-medium">{{ label(item.type) }}</span>
                      <span class="text-muted-foreground">
                        · {{ item.repositoryFullName ?? 'GitHub App' }} —
                        {{ item.summary }}
                      </span>
                    </span>
                    <span class="shrink-0 text-xs text-muted-foreground">{{
                      ago(item.occurredAt)
                    }}</span>
                  </li>
                }
              </ul>
              <a
                routerLink="/activity"
                class="mt-3 inline-block text-sm font-medium text-primary"
              >
                All activity
              </a>
            }
          </volt-card-content>
        </volt-card>

        <p class="text-xs text-muted-foreground" data-testid="freshness">
          Last synchronized {{ ago(data.lastSyncedAt) }}.
          @if (data.oldestSync; as oldest) {
            Oldest data:
            <a
              [routerLink]="['/repositories', oldest.repositoryId]"
              class="font-medium text-primary underline"
              >{{ oldest.fullName }}</a
            >, {{ ago(oldest.at) }}.
          }
          @if (data.neverSynced > 0) {
            {{ data.neverSynced }} followed
            {{ data.neverSynced === 1 ? 'repository' : 'repositories' }} not
            synchronized yet.
          }
          Dashboards read stored state; webhooks and scheduled syncs keep it
          current.
        </p>
      }
    </div>
  `,
})
export default class OverviewPage {
  readonly #api = inject(RadarApi);
  protected readonly overview = new Remote<OverviewDto>(() =>
    this.#api.overview(),
  );

  protected readonly ago = (iso: string | null) => timeAgo(iso);
  protected readonly label = (type: keyof typeof DOMAIN_EVENT_LABEL) =>
    DOMAIN_EVENT_LABEL[type];

  constructor() {
    void this.overview.load();
  }

  protected stats(data: OverviewDto) {
    const t = data.totals;
    return [
      {
        key: 'repositories',
        label: 'Followed repositories',
        value: t.repositories,
        link: '/repositories',
        query: {},
      },
      {
        key: 'pull-requests',
        label: 'Open PRs',
        value: t.openPullRequests,
        link: '/pull-requests',
        query: {},
      },
      {
        key: 'failing',
        label: 'Failing CI',
        value: t.failing,
        link: '/repositories',
        query: { ci: 'failure' },
      },
      {
        key: 'pending',
        label: 'Running CI',
        value: t.pending,
        link: '/repositories',
        query: { ci: 'pending' },
      },
      {
        key: 'no-ci',
        label: 'No CI',
        value: t.noCi,
        link: '/repositories',
        query: { ci: 'none' },
      },
    ];
  }
}
