import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { formatRelative } from '@org/core';
import type { FailedDeployment } from './dashboard-projects.models';

/**
 * What broke, first thing on the dashboard: the sites whose last deployment
 * failed, each one a click away from the log that says why. Nothing when
 * nothing failed.
 */
@Component({
  selector: 'app-needs-attention',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LucideAngularModule],
  template: `
    @if (failures().length) {
      <section
        aria-labelledby="attention-heading"
        class="rounded-md border border-red-500/40 bg-red-500/5"
        data-testid="needs-attention"
      >
        <h2
          id="attention-heading"
          class="flex items-center gap-2 px-4 pt-3 text-sm font-semibold"
        >
          <lucide-icon
            name="alert-circle"
            class="h-4 w-4 text-red-700 dark:text-red-400"
          />
          Needs attention
        </h2>
        <ul class="divide-y divide-border px-4">
          @for (failure of failures(); track failure.pagesProject) {
            <li
              class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm"
            >
              <div class="min-w-0">
                <p>
                  <a
                    [routerLink]="
                      failure.project
                        ? ['/projects', failure.project.id]
                        : ['/cloud/pages', failure.pagesProject]
                    "
                    class="font-medium hover:underline"
                    >{{ failure.project?.name ?? failure.pagesProject }}</a
                  >
                  <span class="text-muted-foreground">
                    · {{ failure.deployment.stage }} failed
                    {{ relative(failure.deployment.createdOn) }}
                  </span>
                </p>
                <p class="truncate text-muted-foreground">
                  {{ failure.pagesProject }}
                  @if (failure.deployment.branch) {
                    · {{ failure.deployment.branch }}
                  }
                  @if (failure.deployment.commitMessage) {
                    · {{ failure.deployment.commitMessage }}
                  }
                </p>
              </div>
              <a
                [href]="failure.logUrl"
                target="_blank"
                rel="noreferrer"
                class="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
              >
                See the log<span class="sr-only"
                  >&#32;of {{ failure.pagesProject }} on Cloudflare</span
                >
                <lucide-icon name="external-link" class="h-3.5 w-3.5" />
              </a>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class NeedsAttention {
  readonly failures = input.required<FailedDeployment[]>();
  protected readonly relative = formatRelative;
}
