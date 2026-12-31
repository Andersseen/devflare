import {
  afterNextRender,
  signal,
  type Signal,
  type WritableSignal,
} from '@angular/core';

export interface Stored<T> {
  readonly value: Signal<T>;
  set(value: T): void;
}

/**
 * A preference kept in this browser only. The server renders the default and
 * the browser corrects it after the first render, so hydration never differs.
 * `parse` receives whatever was stored and answers null when it is unusable.
 */
export function stored<T>(
  key: string,
  fallback: T,
  parse: (raw: unknown) => T | null,
): Stored<T> {
  const value: WritableSignal<T> = signal(fallback);
  afterNextRender(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return;
      value.set(parse(JSON.parse(raw)) ?? fallback);
    } catch {
      // Blocked storage or a damaged value: the default is fine.
    }
  });
  return {
    value: value.asReadonly(),
    set(next) {
      value.set(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Without storage the choice lasts until the page closes.
      }
    },
  };
}
