import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { VoltButton, VoltSkeleton } from '@voltui/components/quartz';
import {
  RESOURCE_TYPE_META,
  cloudResourcePath,
  formatBytes,
  formatRelative,
  groupResources,
  type CloudDeployment,
  type CloudPagesProject,
  type ResolvedResource,
} from '@org/core';
import { DeploymentStatus } from '../cloud/deployment-status';
import { resourceUrls } from '../dashboard-projects';

/** Enough to see what shipped recently; the rest is on the Pages page. */
const MAX_DEPLOYMENTS = 5;

/**
 * A project's resources, grouped Web / Compute / Storage (spec 019).
 *
 * Every persisted link is shown, whatever Cloudflare says about it: a resource
 * the account no longer lists reads "Missing from Cloudflare account", and one
 * whose product the token cannot read reads "Cannot verify" with Cloudflare's
 * own reason. Hiding either would let DevFlare's record and Cloudflare's drift
 * apart silently.
 *
 * A Pages project carries its recent deployments, and Redeploy when Cloudflare
 * can build it, so what a resource is and what shipped to it are read together.
 *
 * `mode="discovered"` renders a discovered project's resources: nothing is
 * persisted, so there is nothing to unlink.
 */
@Component({
  selector: 'app-resource-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    LucideAngularModule,
    VoltButton,
    VoltSkeleton,
    DeploymentStatus,
  ],
  template: `
    <div class="space-y-6">
      @for (group of groups(); track group.id) {
        <section [attr.aria-labelledby]="'resources-' + group.id">
          <h3
            [id]="'resources-' + group.id"
            class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            {{ group.label }}
          </h3>
          <ul
            class="divide-y divide-border rounded-md border border-border bg-card"
          >
            @for (
              resource of group.resources;
              track resource.type + ':' + resource.resourceId
            ) {
              <li
                class="p-4"
                data-testid="project-resource"
                [attr.data-resource-type]="resource.type"
                [attr.data-resource-state]="
                  checking() ? 'checking' : resource.state
                "
              >
                <div
                  class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div class="flex min-w-0 items-start gap-3">
                    <lucide-icon
                      [name]="meta[resource.type].icon"
                      class="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                    />
                    <div class="min-w-0 space-y-1">
                      <div class="flex min-w-0 flex-wrap items-center gap-2">
                        <span class="truncate font-medium">{{
                          resource.name
                        }}</span>
                        <span class="text-xs text-muted-foreground">{{
                          meta[resource.type].label
                        }}</span>
                        @if (!checking()) {
                          @switch (resource.state) {
                            @case ('missing') {
                              <span
                                class="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
                              >
                                <lucide-icon
                                  name="alert-circle"
                                  class="h-3 w-3"
                                />
                                Missing from Cloudflare account
                              </span>
                            }
                            @case ('unverifiable') {
                              <span
                                class="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                              >
                                <lucide-icon name="lock" class="h-3 w-3" />
                                Cannot verify
                              </span>
                            }
                          }
                        }
                        @if (resource.detail?.type === 'pages') {
                          @if (pagesDeployment(resource); as deployment) {
                            <app-deployment-status
                              [status]="deployment.status"
                              [stage]="deployment.stage"
                            />
                          }
                        }
                      </div>
                      @if (checking()) {
                        <volt-skeleton class="h-5 w-56" />
                      } @else {
                        <p class="truncate text-sm text-muted-foreground">
                          {{ summary(resource) }}
                        </p>
                      }
                    </div>
                  </div>

                  <div class="flex shrink-0 flex-wrap items-center gap-2">
                    @if (resource.state === 'available') {
                      @if (url(resource); as href) {
                        <a
                          [href]="href"
                          target="_blank"
                          rel="noreferrer"
                          class="text-sm text-primary hover:underline"
                          [attr.aria-label]="'Visit ' + resource.name"
                          >Visit</a
                        >
                      }
                      <a
                        [routerLink]="path(resource)"
                        [attr.aria-label]="
                          'Open ' + resource.name + ' in Cloud'
                        "
                      >
                        <volt-button size="sm" variant="outline">
                          <lucide-icon
                            name="external-link"
                            class="mr-1 h-4 w-4"
                          />
                          Open
                        </volt-button>
                      </a>
                    }
                    @if (redeployable(resource); as project) {
                      @if (confirming() === project.name) {
                        <span class="text-sm text-muted-foreground"
                          >Redeploy {{ project.productionBranch }}?</span
                        >
                        <volt-button
                          size="sm"
                          [disabled]="redeploying() === project.name"
                          (click)="confirm(project)"
                        >
                          Confirm
                        </volt-button>
                        <volt-button
                          size="sm"
                          variant="ghost"
                          (click)="confirming.set('')"
                        >
                          Cancel
                        </volt-button>
                      } @else {
                        <volt-button
                          size="sm"
                          variant="outline"
                          [disabled]="redeploying() === project.name"
                          (click)="confirming.set(project.name)"
                        >
                          <lucide-icon
                            name="rocket"
                            class="mr-1 h-4 w-4"
                            [class.animate-pulse]="
                              redeploying() === project.name
                            "
                          />
                          Redeploy<span class="sr-only"
                            >&#32;{{ project.name }}</span
                          >
                        </volt-button>
                      }
                    }
                    @if (mode() === 'owned' && resource.link; as link) {
                      <volt-button
                        size="sm"
                        variant="ghost"
                        [disabled]="busy() === link.id"
                        (click)="unlink.emit(resource)"
                      >
                        <lucide-icon
                          name="unlink"
                          class="mr-1 h-4 w-4"
                          [class.animate-pulse]="busy() === link.id"
                        />
                        Unlink<span class="sr-only"
                          >&#32;{{ resource.name }}</span
                        >
                      </volt-button>
                    }
                  </div>
                </div>
                @if (pagesOf(resource); as project) {
                  <details class="mt-3 sm:pl-7" data-testid="deployments">
                    <summary
                      class="cursor-pointer text-sm text-muted-foreground hover:text-foreground"
                    >
                      Recent deployments
                    </summary>
                    <ul class="mt-2 divide-y divide-border text-sm">
                      @for (
                        deployment of recent(project.name);
                        track deployment.id
                      ) {
                        <li
                          class="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                        >
                          <div class="flex min-w-0 items-center gap-2">
                            <app-deployment-status
                              [status]="deployment.status"
                              [stage]="deployment.stage"
                            />
                            <span class="truncate text-muted-foreground">
                              {{ describe(deployment) }}
                            </span>
                          </div>
                          <div
                            class="flex shrink-0 items-center gap-3 text-muted-foreground"
                          >
                            {{ relative(deployment.createdOn) }}
                            <a
                              [href]="deployment.url"
                              target="_blank"
                              rel="noreferrer"
                              class="text-primary hover:underline"
                              [attr.aria-label]="
                                'Preview ' + deployment.shortId
                              "
                              >Preview</a
                            >
                          </div>
                        </li>
                      } @empty {
                        <li class="py-2 text-muted-foreground">
                          @if (deploymentsLoading()) {
                            <volt-skeleton class="h-5 w-64" />
                          } @else {
                            No deployments reported yet.
                          }
                        </li>
                      }
                    </ul>
                    <a
                      [routerLink]="path(resource)"
                      class="mt-1 inline-block text-sm text-primary hover:underline"
                      >All deployments and rollback</a
                    >
                  </details>
                }
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class ResourceList {
  readonly resources = input.required<ResolvedResource[]>();
  readonly mode = input<'owned' | 'discovered'>('owned');
  /** The link id currently being unlinked. */
  readonly busy = input<string | null>(null);
  /** Cloudflare has not answered yet, so no state can be shown. */
  readonly checking = input(false);
  /** Newest first, by Pages project name. */
  readonly deployments = input<Record<string, CloudDeployment[]>>({});
  readonly deploymentsLoading = input(false);
  /** The Pages project being redeployed, or ''. */
  readonly redeploying = input('');
  readonly unlink = output<ResolvedResource>();
  readonly redeploy = output<CloudPagesProject>();

  protected readonly confirming = signal('');
  protected readonly relative = formatRelative;

  protected readonly meta = RESOURCE_TYPE_META;
  protected readonly groups = computed(() => groupResources(this.resources()));

  protected path(resource: ResolvedResource): string[] {
    return cloudResourcePath(resource.type, resource.resourceId);
  }

  protected url(resource: ResolvedResource): string | null {
    const detail = resource.detail;
    if (detail?.type === 'pages')
      return resourceUrls(detail.pages, null)[0] ?? null;
    if (detail?.type === 'worker') {
      return resourceUrls(null, detail.worker)[0] ?? null;
    }
    return null;
  }

  protected pagesDeployment(resource: ResolvedResource) {
    return resource.detail?.type === 'pages'
      ? resource.detail.pages.latestDeployment
      : null;
  }

  protected pagesOf(resource: ResolvedResource): CloudPagesProject | null {
    return resource.detail?.type === 'pages' ? resource.detail.pages : null;
  }

  /** Only a project connected to a repository can be built by Cloudflare. */
  protected redeployable(resource: ResolvedResource): CloudPagesProject | null {
    const project = this.pagesOf(resource);
    return project?.gitConnected ? project : null;
  }

  protected confirm(project: CloudPagesProject): void {
    this.confirming.set('');
    this.redeploy.emit(project);
  }

  protected recent(name: string): CloudDeployment[] {
    return (this.deployments()[name] ?? []).slice(0, MAX_DEPLOYMENTS);
  }

  /** "production · main · abcdef1 · Fix the cart" */
  protected describe(deployment: CloudDeployment): string {
    return [
      deployment.environment,
      deployment.branch,
      deployment.commit?.slice(0, 7) ?? deployment.shortId,
      deployment.commitMessage,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  /** One line of what Cloudflare says now — or why it cannot say. */
  protected summary(resource: ResolvedResource): string {
    if (resource.state !== 'available') {
      return resource.state === 'missing'
        ? `${resource.resourceId} is linked here but Cloudflare no longer lists it`
        : (resource.reason ?? 'Cloudflare could not be asked');
    }

    const detail = resource.detail;
    switch (detail?.type) {
      case 'pages':
        return `${
          detail.pages.latestDeployment
            ? `deployed ${formatRelative(detail.pages.latestDeployment.createdOn)}`
            : 'never deployed'
        } · production branch ${detail.pages.productionBranch}`;
      case 'worker':
        return `updated ${formatRelative(detail.worker.modifiedOn)}${
          detail.worker.domains.length
            ? ` · ${detail.worker.domains.join(', ')}`
            : ''
        }`;
      case 'd1':
        return `${formatBytes(detail.database.sizeBytes)} · ${detail.database.id}`;
      case 'kv':
        return detail.namespace.id;
      case 'r2':
        return detail.bucket.location
          ? `${detail.bucket.location} · created ${formatRelative(detail.bucket.createdAt)}`
          : `created ${formatRelative(detail.bucket.createdAt)}`;
      default:
        return resource.resourceId;
    }
  }
}
