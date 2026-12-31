import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  VoltCheckbox,
  VoltInput,
  VoltNativeSelect,
} from '@voltui/components/quartz';
import { Projects } from '@org/core';
import { queryParam } from '@org/shell';
import { filterCloud, type CloudEntry, type CloudFilter } from './cloud-list';

/**
 * Search, "without a project" and order for any Cloud list, kept in the
 * address: ?q=, ?unassigned=1, ?sort=name. Call it in a page's field.
 */
export function injectCloudFilter() {
  const projects = inject(Projects);
  const search = queryParam('q', '', { typed: true });
  const unassigned = queryParam('unassigned');
  const sort = queryParam('sort', 'recent');

  const filter = computed(
    (): CloudFilter => ({
      search: search.value(),
      // Without the project list nobody can say what is unassigned.
      unassignedOnly: unassigned.value() === '1' && projects.loaded(),
      sort: sort.value() === 'name' ? 'name' : 'recent',
    }),
  );

  return {
    search,
    unassigned,
    sort,
    active: computed(
      () => Boolean(filter().search.trim()) || filter().unassignedOnly,
    ),
    apply: <T>(items: readonly T[], entryOf: (item: T) => CloudEntry): T[] =>
      filterCloud(items, entryOf, filter(), projects.list() ?? []),
  };
}

export type CloudFilterState = ReturnType<typeof injectCloudFilter>;

/** The controls of an `injectCloudFilter()`. */
@Component({
  selector: 'app-cloud-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VoltCheckbox, VoltInput, VoltNativeSelect],
  template: `
    <div
      class="flex flex-wrap items-center gap-x-4 gap-y-3"
      role="search"
      aria-label="Filter resources"
    >
      <volt-input
        class="w-full sm:w-72"
        type="search"
        placeholder="Search by name or domain"
        ariaLabel="Search by name or domain"
        autocomplete="off"
        [value]="filter().search.value()"
        (valueChange)="filter().search.set($event ?? '')"
      />
      <div class="flex items-center gap-2 text-sm">
        <volt-checkbox
          id="cloud-unassigned"
          [checked]="filter().unassigned.value() === '1'"
          (checkedChange)="filter().unassigned.set($event ? '1' : '')"
        />
        <label for="cloud-unassigned">Without a project</label>
      </div>
      <select
        voltNativeSelect
        class="w-auto"
        aria-label="Order"
        (change)="onSort($event)"
      >
        <option value="recent" [selected]="filter().sort.value() !== 'name'">
          Latest first
        </option>
        <option value="name" [selected]="filter().sort.value() === 'name'">
          By name
        </option>
      </select>
    </div>
  `,
})
export class CloudFilters {
  readonly filter = input.required<CloudFilterState>();

  protected onSort(event: Event): void {
    this.filter().sort.set((event.target as HTMLSelectElement).value);
  }
}
