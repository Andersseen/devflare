import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Theme } from '@org/shell';
import { VoltNativeSelect } from '@voltui/components/quartz';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, VoltNativeSelect],
  template: `
    <header
      class="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur"
    >
      <div class="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <a routerLink="/" class="font-semibold">DevFlare docs</a>
        <a
          href="https://github.com/Andersseen/devflare"
          class="ml-auto text-sm text-muted-foreground hover:text-foreground"
          >GitHub</a
        >
        <select
          voltNativeSelect
          size="sm"
          class="w-auto"
          aria-label="Theme"
          (change)="theme.set($any($event.target).value)"
        >
          @for (choice of choices; track choice.value) {
            <option
              [value]="choice.value"
              [selected]="choice.value === theme.choice()"
            >
              {{ choice.label }}
            </option>
          }
        </select>
      </div>
    </header>
    <router-outlet />
  `,
})
export class AppComponent {
  protected readonly theme = inject(Theme);
  protected readonly choices = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
}
