import type { RouteMeta } from '@analogjs/router';
import {
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { VoltButton, VoltError } from '@voltui/components/quartz';
import {
  DashboardCustomization,
  ProjectHub,
  Projects,
  RESOURCE_TYPE_META,
  resourceKey,
  type CloudResourceRef,
} from '@org/core';
import { CloudGate } from './cloud/cloud-gate';
import { TruncatedNotice } from './cloud/truncated-notice';
import { DiscoveryGroups } from './discovery-groups';
import { resourceHosts } from './dashboard-projects';
import { buildImportPlan, type ImportProposal } from './import-plan';

interface Draft extends ImportProposal {
  include: boolean;
}

export const routeMeta: RouteMeta = {
  title: 'Import projects · DevFlare',
};

/**
 * Import and group: turns the account's unowned resources into projects in one
 * go. It opens with a proposal (./import-plan.ts), lets its owner rename,
 * regroup or leave things out, and creates the projects together once they
 * confirm. Until then nothing is written anywhere.
 */
@Component({
  selector: 'app-import-page',
  imports: [
    RouterLink,
    LucideAngularModule,
    VoltButton,
    VoltError,
    CloudGate,
    DiscoveryGroups,
    TruncatedNotice,
  ],
  template: `
    <div class="space-y-6">
      <a
        routerLink="/"
        class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <lucide-icon name="arrow-left" class="h-4 w-4" />
        All projects
      </a>
      <div>
        <h1 class="text-3xl font-bold tracking-tight">Import projects</h1>
        <p class="mt-1 max-w-3xl text-muted-foreground">
          Your unassigned Cloudflare resources, grouped into projects by name
          and domain. Correct what is wrong; nothing is created until you
          confirm.
        </p>
      </div>

      @if (hub.error() || loadError()) {
        <volt-error>{{ hub.error() || loadError() }}</volt-error>
      }

      @if (done().length || failures().length) {
        <div
          class="space-y-1 rounded-md border border-border bg-muted/40 p-3 text-sm"
          role="status"
          data-testid="import-result"
        >
          @for (line of done(); track $index) {
            <p>{{ line }}</p>
          }
          @for (line of failures(); track $index) {
            <p class="text-red-700 dark:text-red-400">{{ line }}</p>
          }
        </div>
      }

      <app-cloud-gate [status]="hub.status()">
        <app-truncated-notice
          [truncated]="hub.inventory()?.pages?.truncated"
          what="Pages projects"
        />
        @if (ready()) {
          <app-discovery-groups class="mb-4 block" (saved)="ready.set(false)" />
          <ul class="space-y-3" aria-label="Proposed projects">
            @for (draft of drafts(); track draft.id) {
              <li
                class="space-y-3 rounded-md border border-border bg-card p-4"
                [class.opacity-60]="!draft.include"
                data-testid="import-draft"
              >
                <div class="flex items-end gap-3">
                  <input
                    type="checkbox"
                    class="mb-2.5 h-4 w-4 shrink-0"
                    [checked]="draft.include"
                    [disabled]="busy()"
                    [attr.aria-label]="'Import ' + draft.name"
                    (change)="setIncluded(draft.id, $event)"
                  />
                  @if (draft.projectId) {
                    <div class="min-w-0 flex-1">
                      <p class="text-xs text-muted-foreground">
                        Add to your project
                      </p>
                      <h2 class="truncate text-lg font-semibold">
                        {{ draft.name }}
                      </h2>
                    </div>
                  } @else {
                    <label class="min-w-0 flex-1 text-xs text-muted-foreground">
                      <span class="block">New project</span>
                      <input
                        class="mt-1 h-9 w-full max-w-md rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground"
                        [value]="draft.name"
                        [disabled]="busy()"
                        maxlength="80"
                        autocomplete="off"
                        data-testid="import-name"
                        (input)="rename(draft.id, $event)"
                      />
                    </label>
                  }
                </div>
                @if (nameProblem(draft); as problem) {
                  <p class="text-sm text-amber-700 dark:text-amber-400">
                    {{ problem }}
                  </p>
                }
                <ul class="divide-y divide-border">
                  @for (ref of draft.refs; track key(ref)) {
                    <li
                      class="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 text-sm"
                      data-testid="import-resource"
                    >
                      <span
                        class="flex min-w-0 flex-1 basis-56 items-center gap-2"
                      >
                        <lucide-icon
                          [name]="meta[ref.type].icon"
                          class="h-4 w-4 shrink-0 text-muted-foreground"
                        />
                        <span class="min-w-0">
                          <span class="block truncate">{{ ref.name }}</span>
                          <span
                            class="block truncate text-xs text-muted-foreground"
                            >{{ describe(ref) }}</span
                          >
                        </span>
                      </span>
                      <select
                        class="h-9 w-full rounded-md border border-border bg-background px-2 text-sm sm:w-52"
                        [disabled]="busy()"
                        [attr.aria-label]="'Project for ' + ref.name"
                        (change)="move(ref, $event)"
                      >
                        @for (target of targets(); track target.value) {
                          <option
                            [value]="target.value"
                            [selected]="target.value === draft.id"
                          >
                            {{ target.label }}
                          </option>
                        }
                      </select>
                    </li>
                  }
                </ul>
              </li>
            } @empty {
              <li
                class="rounded-md border border-border p-6 text-muted-foreground"
              >
                Every Worker and Pages project already belongs to a project.
              </li>
            }
          </ul>

          @if (left().length) {
            <details
              class="rounded-md border border-border bg-card"
              data-testid="import-left"
            >
              <summary class="cursor-pointer p-4 text-sm font-medium">
                Left out ({{ left().length }})
              </summary>
              <ul class="divide-y divide-border border-t border-border px-4">
                @for (ref of left(); track key(ref)) {
                  <li
                    class="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 text-sm"
                  >
                    <span class="min-w-0 flex-1 basis-56">
                      <span class="block truncate">{{ ref.name }}</span>
                      <span class="block text-xs text-muted-foreground">{{
                        describe(ref)
                      }}</span>
                    </span>
                    <select
                      class="h-9 w-full rounded-md border border-border bg-background px-2 text-sm sm:w-52"
                      [disabled]="busy()"
                      [attr.aria-label]="'Project for ' + ref.name"
                      (change)="move(ref, $event)"
                    >
                      @for (target of targets(); track target.value) {
                        <option
                          [value]="target.value"
                          [selected]="target.value === ''"
                        >
                          {{ target.label }}
                        </option>
                      }
                    </select>
                  </li>
                }
              </ul>
            </details>
          }

          @if (drafts().length) {
            <div
              class="sticky -bottom-6 flex md:-bottom-8 flex-wrap items-center gap-3 border-t border-border bg-background py-3"
            >
              @if (busy()) {
                <p class="text-sm" role="status">Working on {{ working() }}…</p>
              } @else if (confirming()) {
                <p class="text-sm" data-testid="import-summary">
                  {{ summary() }}
                </p>
                <volt-button size="sm" (click)="run()" data-testid="import-run">
                  Confirm
                </volt-button>
                <volt-button
                  size="sm"
                  variant="outline"
                  (click)="confirming.set(false)"
                >
                  Go back
                </volt-button>
              } @else {
                <volt-button
                  size="sm"
                  [disabled]="!selected().length || blocked() || !hub.canLink()"
                  (click)="confirming.set(true)"
                  data-testid="import-review"
                >
                  Import {{ selected().length }}
                  {{ selected().length === 1 ? 'project' : 'projects' }}
                </volt-button>
                <volt-button size="sm" variant="ghost" (click)="toggleAll()">
                  {{ selected().length ? 'Select none' : 'Select all' }}
                </volt-button>
              }
            </div>
          }
        } @else if (hub.loading() || !loaded()) {
          <p
            class="flex items-center gap-2 py-8 text-muted-foreground"
            role="status"
          >
            <lucide-icon name="loader" class="h-5 w-5 animate-spin" />
            Reading your Cloudflare account…
          </p>
        } @else {
          <p class="rounded-md border border-border p-6 text-muted-foreground">
            Nothing to propose:
            {{ hub.unavailable() ?? 'the projects could not be loaded' }}.
          </p>
        }
      </app-cloud-gate>
    </div>
  `,
})
export default class ImportPage {
  protected readonly hub = inject(ProjectHub);
  readonly #projects = inject(Projects);
  readonly #custom = inject(DashboardCustomization);

  protected readonly meta = RESOURCE_TYPE_META;
  protected readonly loaded = signal(false);
  protected readonly loadError = signal('');
  protected readonly ready = signal(false);
  protected readonly drafts = signal<Draft[]>([]);
  protected readonly left = signal<CloudResourceRef[]>([]);

  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly working = signal('');
  protected readonly done = signal<string[]>([]);
  protected readonly failures = signal<string[]>([]);

  protected readonly selected = computed(() =>
    this.drafts().filter((draft) => draft.include && draft.refs.length),
  );
  protected readonly blocked = computed(() =>
    this.selected().some((draft) => !draft.name.trim()),
  );

  /** Where a resource can go: a proposal, a saved project, a new one, nowhere. */
  protected readonly targets = computed(() => {
    const drafts = this.drafts();
    const used = new Set(drafts.map((draft) => draft.projectId));
    return [
      ...drafts.map((draft) => ({
        value: draft.id,
        label: draft.name || 'Unnamed project',
      })),
      ...(this.hub.projects() ?? [])
        .filter((project) => !used.has(project.id))
        .map((project) => ({
          value: `project:${project.id}`,
          label: `${project.name} (yours)`,
        })),
      { value: 'new', label: 'A new project' },
      { value: '', label: 'Leave out' },
    ];
  });

  protected readonly summary = computed(() => {
    const drafts = this.selected();
    const created = drafts.filter((draft) => !draft.projectId).length;
    const resources = drafts.reduce((sum, draft) => sum + draft.refs.length, 0);
    return [
      created
        ? `Create ${created} ${created === 1 ? 'project' : 'projects'} and link`
        : 'Link',
      `${resources} ${resources === 1 ? 'resource' : 'resources'}?`,
      'Nothing changes on Cloudflare.',
    ].join(' ');
  });

  #newCount = 0;

  constructor() {
    afterNextRender(() => {
      void Promise.all([
        this.hub.load(),
        // Without the groups there is still a proposal by name and domain.
        this.#custom
          .load()
          .catch(() =>
            this.loadError.set('Your discovery groups could not be loaded.'),
          ),
      ]).then(() => this.loaded.set(true));
    });

    // One proposal per visit, and one more when the groups behind it change:
    // after that the drafts are the user's.
    effect(() => {
      const inventory = this.hub.inventory();
      const saved = this.hub.projects();
      if (!this.loaded() || !inventory || !saved || this.ready()) return;
      untracked(() => {
        const plan = buildImportPlan({
          saved,
          inventory,
          identities: this.#custom.identities() ?? [],
        });
        this.drafts.set(
          plan.proposals.map((proposal) => ({ ...proposal, include: true })),
        );
        this.left.set(plan.unassigned);
        this.ready.set(true);
      });
    });
  }

  protected key(ref: CloudResourceRef): string {
    return resourceKey(ref.type, ref.resourceId);
  }

  /** "Worker · api.example.com": the domain is what explains a grouping. */
  protected describe(ref: CloudResourceRef): string {
    return [RESOURCE_TYPE_META[ref.type].noun, ...resourceHosts(ref)].join(
      ' · ',
    );
  }

  protected nameProblem(draft: Draft): string {
    if (draft.projectId || !draft.include) return '';
    const name = draft.name.trim().toLowerCase();
    if (!name) return 'Give this project a name.';
    const twin = (this.hub.projects() ?? []).some(
      (project) => project.name.trim().toLowerCase() === name,
    );
    return twin ? 'You already have a project with this name.' : '';
  }

  protected setIncluded(id: string, event: Event): void {
    const include = (event.target as HTMLInputElement).checked;
    this.#edit(id, (draft) => ({ ...draft, include }));
  }

  protected toggleAll(): void {
    const include = !this.selected().length;
    this.confirming.set(false);
    this.drafts.update((drafts) =>
      drafts.map((draft) => ({ ...draft, include })),
    );
  }

  protected rename(id: string, event: Event): void {
    const name = (event.target as HTMLInputElement).value;
    this.#edit(id, (draft) => ({ ...draft, name }));
  }

  protected move(ref: CloudResourceRef, event: Event): void {
    const target = (event.target as HTMLSelectElement).value;
    const without = (refs: CloudResourceRef[]) =>
      refs.filter((other) => this.key(other) !== this.key(ref));

    this.confirming.set(false);
    this.left.update(without);
    let drafts = this.drafts().map((draft) => ({
      ...draft,
      refs: without(draft.refs),
    }));

    if (!target) {
      this.left.update((refs) => [...refs, ref]);
    } else {
      let id = target;
      if (target === 'new') {
        id = `added:${++this.#newCount}`;
        drafts.push(blank(id, ref.name, null));
      } else if (!drafts.some((draft) => draft.id === target)) {
        const project = this.hub
          .projects()
          ?.find((candidate) => `project:${candidate.id}` === target);
        if (!project) return;
        drafts.push(blank(target, project.name, project.id));
      }
      drafts = drafts.map((draft) =>
        draft.id === id
          ? { ...draft, include: true, refs: [...draft.refs, ref] }
          : draft,
      );
    }
    this.drafts.set(drafts.filter((draft) => draft.refs.length));
  }

  /**
   * Creates and links, one after another, each link checked by the server.
   * What succeeds leaves the list; what fails stays, attached to the project
   * that was created for it, so trying again never makes a duplicate.
   */
  protected async run(): Promise<void> {
    this.confirming.set(false);
    this.busy.set(true);
    this.done.set([]);
    this.failures.set([]);

    for (const draft of this.selected()) {
      const name = draft.name.trim();
      this.working.set(name);
      let projectId = draft.projectId;
      const isNew = !projectId;
      if (!projectId) {
        try {
          const project = await this.#projects.createProject(
            name,
            draft.repoUrl ?? undefined,
          );
          projectId = project.id;
          this.#edit(draft.id, (current) => ({ ...current, name, projectId }));
        } catch (error: unknown) {
          this.#fail(`${name} was not created`, error);
          continue;
        }
      }

      let linked = 0;
      for (const ref of draft.refs) {
        try {
          await this.#projects.linkResource(projectId, {
            type: ref.type,
            resourceId: ref.resourceId,
          });
          linked += 1;
          this.#edit(draft.id, (current) => ({
            ...current,
            refs: current.refs.filter(
              (other) => this.key(other) !== this.key(ref),
            ),
          }));
        } catch (error: unknown) {
          this.#fail(`${ref.name} was not linked to ${name}`, error);
        }
      }
      this.done.update((lines) => [
        ...lines,
        `${isNew ? 'Created' : 'Updated'} ${name}: ${linked} ${linked === 1 ? 'resource' : 'resources'} linked.`,
      ]);
    }

    this.drafts.update((drafts) => drafts.filter((draft) => draft.refs.length));
    this.busy.set(false);
  }

  #fail(what: string, error: unknown): void {
    const why = error instanceof Error ? error.message : 'unknown error';
    this.failures.update((lines) => [...lines, `${what}: ${why}`]);
  }

  #edit(id: string, change: (draft: Draft) => Draft): void {
    if (!this.busy()) this.confirming.set(false);
    this.drafts.update((drafts) =>
      drafts.map((draft) => (draft.id === id ? change(draft) : draft)),
    );
  }
}

function blank(id: string, name: string, projectId: string | null): Draft {
  return { id, name, projectId, repoUrl: null, refs: [], include: true };
}
