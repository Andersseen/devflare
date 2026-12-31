import { DOCUMENT } from '@angular/common';
import { Injectable, afterNextRender, inject, signal } from '@angular/core';

export type ThemeChoice = 'system' | 'light' | 'dark';

const isChoice = (value: unknown): value is ThemeChoice =>
  value === 'system' || value === 'light' || value === 'dark';

/**
 * System, light or dark, remembered in this browser. Choosing is one attribute
 * on <html>, which the colours in theme.css and `dark:` utilities follow. Each
 * app's `public/theme.js` sets it again before the first paint.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  readonly #document = inject(DOCUMENT);
  readonly #choice = signal<ThemeChoice>('system');
  readonly choice = this.#choice.asReadonly();

  constructor() {
    afterNextRender(() => {
      const current = this.#document.documentElement.dataset['theme'];
      if (isChoice(current)) this.#choice.set(current);
    });
  }

  set(choice: string | undefined): void {
    if (!isChoice(choice)) return;
    this.#choice.set(choice);
    const root = this.#document.documentElement;
    if (choice === 'system') delete root.dataset['theme'];
    else root.dataset['theme'] = choice;
    try {
      localStorage.setItem('theme', choice);
    } catch {
      // Without storage the choice lasts until the page closes.
    }
  }
}
