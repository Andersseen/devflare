import { inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

export interface QueryParam {
  readonly value: Signal<string>;
  set(value: string): void;
}

/**
 * A filter that lives in the address, so a view can be shared, reloaded and
 * undone with the browser's Back button. `fallback` is what a missing
 * parameter means; it is never written to the address.
 *
 * Refining a search replaces the last entry: Back leaves the search, it does
 * not delete it letter by letter.
 */
export function queryParam(
  name: string,
  fallback = '',
  options: { typed?: boolean } = {},
): QueryParam {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const read = () => route.snapshot.queryParamMap.get(name) ?? fallback;
  const value = signal(read());

  route.queryParamMap
    .pipe(takeUntilDestroyed())
    .subscribe((params) => value.set(params.get(name) ?? fallback));

  return {
    value: value.asReadonly(),
    set(next) {
      const previous = value();
      if (next === previous) return;
      value.set(next);
      void router.navigate([], {
        relativeTo: route,
        queryParams: { [name]: next === fallback ? null : next },
        queryParamsHandling: 'merge',
        replaceUrl: Boolean(options.typed && previous && next),
      });
    },
  };
}
