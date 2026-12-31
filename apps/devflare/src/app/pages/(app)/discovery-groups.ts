import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { VoltButton, VoltError } from '@voltui/components/quartz';
import { DashboardCustomization, type DiscoveryIdentity } from '@org/core';
import {
  isMatchable,
  newIdentitySlug,
  parseAliasList,
  parseDomainList,
} from './dashboard-projects.identities';

/**
 * The user's discovery groups (spec 022), next to the proposal they shape.
 * They only suggest what belongs together; saving them links nothing.
 */
@Component({
  selector: 'app-discovery-groups',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule, VoltButton, VoltError],
  template: `
    @if (draft()) {
      <details
        class="rounded-md border border-border bg-card"
        data-testid="identities-panel"
      >
        <summary class="cursor-pointer p-4 text-sm font-medium">
          Discovery groups ({{ draft()?.length ?? 0 }})
        </summary>
        <div class="space-y-4 border-t border-border p-4">
          <p class="text-sm text-muted-foreground">
            Discovery groups suggest which unowned Workers and Pages belong
            together, by name, alias or domain. They are suggestions only —
            nothing here links a resource to a project.
          </p>
          <ul class="space-y-3">
            @for (identity of draft(); track identity.slug) {
              <li
                class="grid gap-2 rounded-md border border-border p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1.5fr)_auto]"
                [attr.data-identity]="identity.slug"
              >
                <label class="text-xs text-muted-foreground">
                  Name
                  <input
                    class="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    [value]="identity.name"
                    maxlength="60"
                    (change)="renameIdentity(identity.slug, $event)"
                  />
                </label>
                <label class="text-xs text-muted-foreground">
                  Aliases (comma separated)
                  <input
                    class="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    [value]="identity.aliases.join(', ')"
                    data-testid="identity-aliases"
                    (change)="setAliases(identity.slug, $event)"
                  />
                  @if (shortAliases(identity); as short) {
                    <span class="mt-1 block text-amber-700 dark:text-amber-400"
                      >{{ short }} too short to match anything.</span
                    >
                  }
                </label>
                <label class="text-xs text-muted-foreground">
                  Domains (comma separated)
                  <input
                    class="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                    [value]="identity.domains.join(', ')"
                    placeholder="app.example.com"
                    data-testid="identity-domains"
                    (change)="setDomains(identity.slug, $event)"
                  />
                </label>
                <div class="flex items-end gap-2">
                  <volt-button
                    variant="outline"
                    size="sm"
                    (click)="removeIdentity(identity.slug)"
                  >
                    <lucide-icon name="trash-2" class="h-4 w-4" />
                    <span class="sr-only"
                      >Remove group {{ identity.name }}</span
                    >
                  </volt-button>
                </div>
              </li>
            }
          </ul>
          <form
            class="flex flex-wrap items-end gap-2"
            (submit)="addIdentity($event, identityName)"
          >
            <label class="text-xs text-muted-foreground">
              New discovery group
              <input
                #identityName
                class="mt-1 h-9 w-56 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                maxlength="60"
                placeholder="Billing"
                data-testid="new-identity-name"
              />
            </label>
            <volt-button type="submit" variant="outline" size="sm">
              <lucide-icon name="plus" class="mr-1 h-4 w-4" />
              Add group
            </volt-button>
          </form>
          @if (error()) {
            <volt-error>{{ error() }}</volt-error>
          }
          @if (dirty()) {
            <div class="flex flex-wrap items-center gap-2">
              <volt-button
                size="sm"
                [disabled]="saving()"
                data-testid="save-groups"
                (click)="save()"
              >
                Save groups and propose again
              </volt-button>
              <volt-button
                size="sm"
                variant="ghost"
                [disabled]="saving()"
                (click)="discard()"
              >
                Discard
              </volt-button>
            </div>
          }
        </div>
      </details>
    }
  `,
})
export class DiscoveryGroups {
  readonly #custom = inject(DashboardCustomization);

  /** The groups changed on the server, so a proposal made with them is old. */
  readonly saved = output<void>();

  /** Null while the groups could not be loaded: never overwrite the unseen. */
  protected readonly draft = linkedSignal<DiscoveryIdentity[] | null>(() =>
    this.#custom.identities(),
  );
  protected readonly dirty = computed(
    () =>
      JSON.stringify(this.draft()) !==
      JSON.stringify(this.#custom.identities()),
  );
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected async save(): Promise<void> {
    const draft = this.draft();
    if (!draft) return;
    this.saving.set(true);
    this.error.set('');
    try {
      await this.#custom.saveIdentities(draft);
      this.saved.emit();
    } catch (error: unknown) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Could not save the discovery groups.',
      );
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    this.draft.set(this.#custom.identities());
  }

  protected renameIdentity(slug: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value.trim();
    if (!value) return;
    this.#editIdentity(slug, (identity) => ({ ...identity, name: value }));
  }

  protected setAliases(slug: string, event: Event): void {
    const aliases = parseAliasList((event.target as HTMLInputElement).value);
    this.#editIdentity(slug, (identity) => ({ ...identity, aliases }));
  }

  protected setDomains(slug: string, event: Event): void {
    const domains = parseDomainList((event.target as HTMLInputElement).value);
    this.#editIdentity(slug, (identity) => ({ ...identity, domains }));
  }

  protected removeIdentity(slug: string): void {
    this.draft.update((list) =>
      (list ?? []).filter((identity) => identity.slug !== slug),
    );
  }

  protected addIdentity(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    const list = this.draft() ?? [];
    const slug = newIdentitySlug(name, new Set(list.map((i) => i.slug)));
    this.draft.set([...list, { name, slug, aliases: [], domains: [] }]);
    input.value = '';
  }

  protected shortAliases(identity: DiscoveryIdentity): string {
    return identity.aliases.filter((alias) => !isMatchable(alias)).join(', ');
  }

  #editIdentity(
    slug: string,
    change: (identity: DiscoveryIdentity) => DiscoveryIdentity,
  ): void {
    this.draft.update((list) =>
      (list ?? []).map((identity) =>
        identity.slug === slug ? change(identity) : identity,
      ),
    );
  }
}
