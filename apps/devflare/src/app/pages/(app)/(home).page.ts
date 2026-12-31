import type { RouteMeta } from '@analogjs/router';
import {
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import {
  VoltButton,
  VoltError,
  VoltFormField,
  VoltInput,
  VoltLabel,
  VoltSkeleton,
  VoltToggleGroup,
  VoltToggleGroupItem,
} from '@voltui/components/quartz';
import {
  DashboardBoard,
  LayoutEditor,
  type DashboardLayout,
} from '@org/dashboard-layout';
import {
  CloudflareAccount,
  DashboardCustomization,
  ProjectHub,
  Projects,
} from '@org/core';
import { stored } from '@org/shell';
import { CloudGate } from './cloud/cloud-gate';
import { TruncatedNotice } from './cloud/truncated-notice';
import {
  buildProjectViews,
  failedDeployments,
  slugFromName,
  unassignedCount,
} from './dashboard-projects';
import { NeedsAttention } from './needs-attention';
import { ProjectItem, type ProjectsDisplay } from './project-item';

export const routeMeta: RouteMeta = {
  title: 'Projects · DevFlare',
};

/**
 * Projects — where DevFlare starts (spec 019).
 *
 * What failed, then the saved projects, then one line for the resources no
 * project owns yet, which are grouped and saved from the import page.
 */
@Component({
  selector: 'app-projects-page',
  imports: [
    TruncatedNotice,
    RouterLink,
    LucideAngularModule,
    VoltButton,
    VoltError,
    VoltFormField,
    VoltInput,
    VoltLabel,
    VoltSkeleton,
    VoltToggleGroup,
    VoltToggleGroupItem,
    CloudGate,
    DashboardBoard,
    NeedsAttention,
    ProjectItem,
  ],
  template: `
    <div class="space-y-8">
      <div
        class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"
      >
        <div>
          <h1 class="text-3xl font-bold tracking-tight">Projects</h1>
          <p class="mt-1 text-muted-foreground">
            Your applications — what they own, where they run, and what shipped
            last.
          </p>
          @if (hub.projects()) {
            <p class="mt-2 text-sm text-muted-foreground">
              {{ views().projects.length }}
              {{ views().projects.length === 1 ? 'project' : 'projects' }}
              @if (!hub.checking()) {
                · {{ liveCount() }} live
              }
              @if (connectedAccount(); as account) {
                · on {{ account }}
              }
            </p>
          } @else if (!hub.error()) {
            <volt-skeleton class="mt-3 h-4 w-44" />
          }
        </div>

        <div class="flex flex-wrap items-center gap-2" data-testid="toolbar">
          @if (editor.editing()) {
            <volt-button
              variant="solid"
              size="sm"
              [disabled]="editor.saving()"
              (click)="saveEdit()"
              data-testid="save-layout"
            >
              @if (editor.saving()) {
                <lucide-icon name="loader" class="mr-1 h-4 w-4 animate-spin" />
              }
              Save layout
            </volt-button>
            <volt-button
              variant="outline"
              size="sm"
              [disabled]="editor.saving()"
              (click)="cancelEdit()"
              data-testid="cancel-layout"
            >
              Cancel
            </volt-button>
            <volt-button
              variant="outline"
              size="sm"
              [disabled]="editor.saving()"
              (click)="resetLayout()"
              data-testid="reset-layout"
            >
              {{
                confirmingReset()
                  ? 'Confirm: restore default'
                  : 'Restore default layout'
              }}
            </volt-button>
          } @else if (views().projects.length) {
            <volt-button
              variant="outline"
              size="sm"
              (click)="startEdit()"
              data-testid="edit-dashboard"
            >
              <lucide-icon name="pencil" class="mr-1 h-4 w-4" />
              Edit dashboard
            </volt-button>
          }
          @if (views().projects.length) {
            <volt-toggle-group
              type="single"
              [allowDeselection]="false"
              aria-label="Show projects as"
              [value]="[display.value()]"
              (valueChange)="setDisplay($event)"
            >
              <volt-toggle-group-item value="list" size="sm"
                >List</volt-toggle-group-item
              >
              <volt-toggle-group-item value="cards" size="sm"
                >Cards</volt-toggle-group-item
              >
            </volt-toggle-group>
          }
          @if (canConnect()) {
            <volt-button variant="outline" size="sm" (click)="connect()">
              <lucide-icon name="cloud" class="mr-1 h-4 w-4" />
              Connect
            </volt-button>
          }
          <volt-button variant="outline" size="sm" (click)="reload()">
            <lucide-icon
              name="refresh-cw"
              class="mr-1 h-4 w-4"
              [class.animate-spin]="hub.loading()"
            />
            Reload
          </volt-button>
        </div>
      </div>

      @if (hub.error()) {
        <volt-error>{{ hub.error() }}</volt-error>
      }
      @if (editor.error()) {
        <volt-error>{{ editor.error() }}</volt-error>
      }
      @if (notice()) {
        <p
          class="rounded-md border border-border bg-muted/40 p-3 text-sm"
          role="status"
          data-testid="notice"
        >
          {{ notice() }}
        </p>
      }
      @if (editor.editing()) {
        <p class="text-sm text-muted-foreground" data-testid="edit-hint">
          Editing the dashboard. Drag a card by its grip, or use the arrows,
          “Move to group” and Hide on each card. This only changes how cards are
          arranged — it never changes which Cloudflare resources a project owns.
          Nothing is saved until you choose Save layout.
        </p>
      }

      @if (failures().length) {
        <app-needs-attention class="block" [failures]="failures()" />
      }

      <!-- Creating a project asks for nothing about infrastructure. -->
      <details
        class="group rounded-md border border-border bg-card"
        [open]="creating()"
        (toggle)="onToggle($event)"
      >
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-medium"
        >
          <span class="inline-flex items-center gap-2">
            <lucide-icon name="plus" class="h-4 w-4" />
            New project
          </span>
          <lucide-icon
            name="chevron-right"
            class="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90"
          />
        </summary>
        <div class="space-y-4 border-t border-border p-4">
          <p class="text-sm text-muted-foreground">
            A name is enough. Link Workers, Pages, databases and buckets from
            the project page afterwards.
          </p>
          <form
            class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto]"
            (submit)="onCreate($event)"
          >
            <volt-form-field>
              <volt-label>Name</volt-label>
              <volt-input
                type="text"
                placeholder="My project"
                [(value)]="newName"
                autocomplete="off"
                ariaLabel="Project name"
              />
            </volt-form-field>
            <volt-form-field>
              <volt-label>Repository URL (optional)</volt-label>
              <volt-input
                type="text"
                placeholder="github.com/you/my-project"
                [(value)]="newRepoUrl"
                autocomplete="off"
                ariaLabel="Repository URL"
              />
            </volt-form-field>
            <div class="flex items-end">
              <volt-button
                type="submit"
                variant="solid"
                [disabled]="isCreating() || !newName().trim()"
              >
                @if (isCreating()) {
                  <lucide-icon
                    name="loader"
                    class="mr-1 h-4 w-4 animate-spin"
                  />
                  Creating
                } @else {
                  <lucide-icon name="plus" class="mr-1 h-4 w-4" />
                  Create project
                }
              </volt-button>
            </div>
          </form>
          @if (createError()) {
            <volt-error>{{ createError() }}</volt-error>
          }
        </div>
      </details>

      @if (hub.projects() && layoutSettled()) {
        @if (views().projects.length) {
          <dash-board
            aria-label="Projects"
            [layout]="editor.layout()"
            [editing]="editor.editing()"
            [stacked]="display.value() === 'list'"
            [itemTemplate]="savedCard"
            [labelOf]="savedLabel"
            (layoutChange)="editor.apply(setLayout($event))"
          />
        } @else {
          <p class="rounded-md border border-border p-6 text-muted-foreground">
            No projects yet. Create one above, or import the ones already in
            your Cloudflare account.
          </p>
        }
      } @else if (!hub.error()) {
        <div
          role="status"
          aria-label="Loading your projects"
          class="divide-y divide-border rounded-md border border-border bg-card"
          data-testid="projects-loading"
        >
          @for (row of [1, 2, 3, 4]; track row) {
            <div
              class="grid gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_12rem_1rem]"
            >
              <volt-skeleton class="h-5 w-32" />
              <volt-skeleton class="h-5 w-44" />
              <volt-skeleton class="hidden h-5 w-40 md:block" />
              <volt-skeleton class="h-5 w-32" />
            </div>
          }
        </div>
      }

      @if (!hub.checking() && hub.unavailable() && hasLinks()) {
        <p
          class="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
        >
          <lucide-icon name="lock" class="mt-0.5 h-4 w-4 shrink-0" />
          Resource states cannot be verified: {{ hub.unavailable() }}.
        </p>
      }

      @if (hub.checking()) {
        <p
          class="flex items-center gap-2 text-sm text-muted-foreground"
          role="status"
          data-testid="cloud-loading"
        >
          <lucide-icon name="loader" class="h-4 w-4 animate-spin" />
          Reading your Cloudflare account…
        </p>
      } @else if (hub.status(); as status) {
        <app-cloud-gate [status]="status">
          <app-truncated-notice
            [truncated]="hub.inventory()?.pages?.truncated"
            what="Pages projects"
          />
          @if (unassigned(); as count) {
            <p class="text-sm text-muted-foreground" data-testid="unassigned">
              {{ count }}
              {{ count === 1 ? 'resource' : 'resources' }} without a project.
              <a
                routerLink="/import"
                class="font-medium text-primary underline"
                data-testid="import-link"
                >Review and group</a
              >
            </p>
          }
        </app-cloud-gate>
      }
    </div>

    <ng-template #savedCard let-id let-editing="editing">
      @if (savedViewByKey().get(id); as view) {
        <app-project-item
          [view]="view"
          [display]="display.value()"
          [editing]="editing"
          [checking]="hub.checking()"
        />
      }
    </ng-template>
  `,
})
export default class ProjectsPage {
  protected readonly hub = inject(ProjectHub);
  readonly #cloud = inject(CloudflareAccount);
  readonly #projects = inject(Projects);
  readonly #custom = inject(DashboardCustomization);
  readonly #router = inject(Router);

  protected readonly editor = new LayoutEditor({
    save: (layout) => this.#custom.saveLayout(layout),
    reset: () => this.#custom.resetLayout(),
  });
  protected readonly confirmingReset = signal(false);
  protected readonly notice = signal('');

  protected readonly newName = signal('');
  protected readonly newRepoUrl = signal('');
  protected readonly creating = signal(false);
  protected readonly isCreating = signal(false);
  protected readonly createError = signal('');

  protected readonly display = stored<ProjectsDisplay>(
    'devflare.projects.display',
    'list',
    (raw) => (raw === 'list' || raw === 'cards' ? raw : null),
  );
  readonly #layoutFailed = signal(false);
  /** Known, or known not to load: drawing before that would reorder the list. */
  protected readonly layoutSettled = computed(
    () => this.#custom.layout() !== null || this.#layoutFailed(),
  );

  protected readonly views = computed(() =>
    buildProjectViews({
      saved: this.hub.projects() ?? [],
      inventory: this.hub.inventory(),
      unavailable: this.hub.unavailable() ?? undefined,
      identities: this.#custom.identities() ?? [],
    }),
  );

  protected readonly failures = computed(() =>
    failedDeployments(
      this.hub.inventory(),
      this.hub.projects() ?? [],
      this.hub.status()?.connection.accountId ?? null,
    ),
  );

  /** Resources no project owns; 0 until both lists are here. */
  protected readonly unassigned = computed(() => {
    const inventory = this.hub.inventory();
    const projects = this.hub.projects();
    return inventory && projects ? unassignedCount(inventory, projects) : 0;
  });

  /** Layout item keys: `saved:<project id>`. */
  protected readonly savedViewByKey = computed(
    () =>
      new Map(
        this.views()
          .projects.filter((view) => view.project)
          .map((view) => [`saved:${view.project?.id}`, view]),
      ),
  );
  protected readonly savedLabel = (id: string): string | null =>
    this.savedViewByKey().get(id)?.name ?? null;

  protected readonly liveCount = computed(
    () => this.views().projects.filter((view) => view.url).length,
  );

  protected readonly hasLinks = computed(() =>
    (this.hub.projects() ?? []).some((project) => project.resources.length),
  );

  protected readonly connectedAccount = computed(
    () => this.hub.status()?.connection.accountName ?? null,
  );

  protected readonly canConnect = computed(() => {
    const state = this.hub.status();
    return Boolean(state?.canConnect) && state?.connection.kind !== 'oauth';
  });

  constructor() {
    afterNextRender(() => {
      if (typeof window === 'undefined') return;
      void this.hub.load();
      void this.#custom.load().catch((error: unknown) => {
        this.#layoutFailed.set(true);
        this.notice.set(
          error instanceof Error
            ? `Could not load your saved layout: ${error.message}`
            : 'Could not load your saved layout.',
        );
      });
    });

    // Reconcile the stored layout with the saved projects that exist now.
    effect(() => {
      this.editor.setAvailable([...this.savedViewByKey().keys()]);
    });
    effect(() => {
      const layout = this.#custom.layout();
      if (layout) this.editor.setSource(layout);
    });
  }

  protected setDisplay([next]: string[]): void {
    if (next === 'list' || next === 'cards') this.display.set(next);
  }

  protected setLayout(next: DashboardLayout) {
    return () => next;
  }

  protected startEdit(): void {
    this.notice.set('');
    this.confirmingReset.set(false);
    this.editor.start();
  }

  protected cancelEdit(): void {
    this.editor.cancel();
    this.confirmingReset.set(false);
  }

  protected async saveEdit(): Promise<void> {
    if (await this.editor.save()) {
      this.notice.set('Dashboard saved.');
    }
  }

  protected async resetLayout(): Promise<void> {
    if (!this.confirmingReset()) {
      this.confirmingReset.set(true);
      return;
    }
    this.confirmingReset.set(false);
    if (await this.editor.reset()) {
      this.notice.set(
        'Default layout restored. Your projects and their resources are unchanged.',
      );
    }
  }

  protected connect(): void {
    window.location.href = this.#cloud.connectUrl;
  }

  protected async reload(): Promise<void> {
    await this.hub.load(true);
  }

  protected onToggle(event: Event): void {
    this.creating.set((event.target as HTMLDetailsElement).open);
  }

  protected async onCreate(event: Event): Promise<void> {
    event.preventDefault();
    this.isCreating.set(true);
    this.createError.set('');

    try {
      const project = await this.#projects.createProject(
        this.newName().trim(),
        this.newRepoUrl().trim() || undefined,
      );
      this.newName.set('');
      this.newRepoUrl.set('');
      this.creating.set(false);

      // Straight to the new project, where its resources get linked. The slug
      // is recomputed from the refreshed list, so a duplicate name still lands
      // on the right one.
      const view = this.views().projects.find(
        (candidate) => candidate.project?.id === project.id,
      );
      await this.#router.navigate([
        '/projects',
        view?.slug ?? slugFromName(project.name),
      ]);
    } catch (error: unknown) {
      this.createError.set(
        error instanceof Error ? error.message : 'Could not create the project',
      );
    } finally {
      this.isCreating.set(false);
    }
  }
}
