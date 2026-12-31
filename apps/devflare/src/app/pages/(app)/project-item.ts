import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import {
  VoltCard,
  VoltCardContent,
  VoltSkeleton,
} from '@voltui/components/quartz';
import { countLabel, formatRelative, resourceCounts } from '@org/core';
import { DeploymentStatus } from './cloud/deployment-status';
import { repoLabel, unresolvedCount } from './dashboard-projects';
import type { ProjectView } from './dashboard-projects.models';

export type ProjectsDisplay = 'list' | 'cards';

/**
 * A saved project on the dashboard, as a row or as a card. While `checking`,
 * what only Cloudflare knows (address, deployment, broken links) is a skeleton
 * instead of a guess.
 */
@Component({
  selector: 'app-project-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    LucideAngularModule,
    VoltCard,
    VoltCardContent,
    VoltSkeleton,
    DeploymentStatus,
  ],
  template: `
    <!-- While editing the item is not a link, so a drag or a stray click can
         never navigate away. -->
    <a
      [routerLink]="editing() ? null : ['/projects', view().slug]"
      [attr.role]="editing() ? 'group' : null"
      class="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      [class.pointer-events-none]="editing()"
      [class.h-full]="display() === 'cards'"
      data-testid="project-card"
    >
      @if (display() === 'list') {
        <div
          class="grid gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-muted/50 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_12rem_1rem] md:items-center"
        >
          <div class="flex min-w-0 items-center gap-2">
            <h2 class="truncate font-medium">{{ view().name }}</h2>
            @if (attention(); as count) {
              <span
                class="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400"
              >
                <lucide-icon name="alert-circle" class="h-3.5 w-3.5" />
                {{ count }}
                <span class="sr-only">{{
                  count === 1
                    ? 'resource needs attention'
                    : 'resources need attention'
                }}</span>
              </span>
            }
          </div>
          <p
            class="truncate text-sm text-muted-foreground"
            data-testid="resource-counts"
          >
            {{ counts() }}
          </p>
          @if (checking()) {
            <volt-skeleton class="hidden h-4 w-40 md:block" />
            <volt-skeleton class="h-4 w-32" />
          } @else {
            <p class="truncate text-sm text-muted-foreground">{{ host() }}</p>
            <div
              class="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"
            >
              @if (view().latestDeployment; as latest) {
                <app-deployment-status
                  [status]="latest.deployment.status"
                  [stage]="latest.deployment.stage"
                />
              }
              <span class="truncate">{{ activity() }}</span>
            </div>
          }
          <lucide-icon
            name="chevron-right"
            class="hidden h-4 w-4 text-muted-foreground md:block"
          />
        </div>
      } @else {
        <volt-card class="h-full transition-colors hover:border-primary/60">
          <volt-card-content class="flex h-full flex-col gap-4 p-5">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 space-y-1">
                <h2 class="truncate text-lg font-semibold">
                  {{ view().name }}
                </h2>
                <p
                  class="text-sm text-muted-foreground"
                  data-testid="resource-counts"
                >
                  {{ counts() }}
                </p>
                @if (attention(); as count) {
                  <p
                    class="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400"
                  >
                    <lucide-icon name="alert-circle" class="h-3.5 w-3.5" />
                    {{ count }}
                    {{ count === 1 ? 'resource needs' : 'resources need' }}
                    attention
                  </p>
                }
              </div>
              <lucide-icon
                name="chevron-right"
                class="h-5 w-5 shrink-0 text-muted-foreground"
              />
            </div>

            <div class="space-y-2 text-sm">
              @if (checking()) {
                <volt-skeleton class="h-5 w-3/4" />
              } @else if (host()) {
                <p class="flex min-w-0 items-center gap-2 text-primary">
                  <lucide-icon name="external-link" class="h-4 w-4 shrink-0" />
                  <span class="truncate">{{ host() }}</span>
                </p>
              }
              @if (view().repoUrl; as repoUrl) {
                <p
                  class="flex min-w-0 items-center gap-2 text-muted-foreground"
                >
                  <lucide-icon name="github" class="h-4 w-4 shrink-0" />
                  <span class="truncate">{{ repo(repoUrl) }}</span>
                </p>
              }
            </div>

            <div
              class="mt-auto flex min-w-0 flex-wrap items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground"
            >
              @if (checking()) {
                <volt-skeleton class="h-5 w-40" />
              } @else {
                @if (view().latestDeployment; as latest) {
                  <app-deployment-status
                    [status]="latest.deployment.status"
                    [stage]="latest.deployment.stage"
                  />
                }
                <span class="min-w-0 truncate">{{ activity() }}</span>
              }
            </div>
          </volt-card-content>
        </volt-card>
      }
    </a>
  `,
})
export class ProjectItem {
  readonly view = input.required<ProjectView>();
  readonly display = input<ProjectsDisplay>('list');
  readonly editing = input(false);
  /** Cloudflare has not answered yet. */
  readonly checking = input(false);

  protected readonly repo = repoLabel;

  /** Links that are missing or unreadable, once that can be known. */
  protected readonly attention = computed(() =>
    this.checking() ? 0 : unresolvedCount(this.view()),
  );

  protected readonly counts = computed(
    () =>
      resourceCounts(this.view().resources)
        .map((entry) => countLabel(entry.type, entry.count))
        .join(' · ') || 'No resources linked',
  );

  protected readonly host = computed(
    () => this.view().url?.replace(/^https?:\/\//, '') ?? '',
  );

  protected readonly activity = computed(() => {
    const { latestDeployment, lastActivity } = this.view();
    if (latestDeployment) {
      return formatRelative(latestDeployment.deployment.createdOn);
    }
    return lastActivity
      ? `active ${formatRelative(lastActivity)}`
      : 'No activity reported';
  });
}
