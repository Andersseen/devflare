import { Component, computed, inject, input } from '@angular/core';
import {
  VoltNativeButton,
  VoltPopoverContent,
  VoltPopoverTrigger,
  VoltToggleGroup,
  VoltToggleGroupItem,
} from '@voltui/components/quartz';
import { LayoutGrid, LucideAngularModule } from 'lucide-angular';
import { MoveEnterDirective } from 'angular-movement';
import { appLinks, type AppId } from './apps';
import { OPENING, OPENING_MS } from './motion';
import { Theme } from './theme';

/** The same button in every app: where else to go, and which theme to use. */
@Component({
  selector: 'org-app-switcher',
  imports: [
    LucideAngularModule,
    MoveEnterDirective,
    VoltNativeButton,
    VoltPopoverContent,
    VoltPopoverTrigger,
    VoltToggleGroup,
    VoltToggleGroupItem,
  ],
  template: `
    <button
      type="button"
      voltButton
      variant="ghost"
      size="sm"
      class="h-9 w-9 px-0 text-muted-foreground"
      aria-label="Apps and theme"
      [voltPopover]="panel"
      placement="bottom-end"
    >
      <lucide-icon [img]="icon" class="h-4 w-4" aria-hidden="true" />
    </button>

    <ng-template #panel>
      <volt-popover-content [moveEnter]="opening" [moveDuration]="openingMs">
        <nav aria-label="Apps">
          <ul class="space-y-1">
            @for (app of apps(); track app.id) {
              <li>
                <a
                  [href]="app.id === current() ? '/' : app.url"
                  [attr.aria-current]="app.id === current() ? 'true' : null"
                  class="block rounded-md px-2 py-1.5 hover:bg-accent aria-[current]:bg-accent"
                >
                  <span class="block text-sm font-medium">{{ app.name }}</span>
                  <span class="block text-xs text-muted-foreground">{{
                    app.description
                  }}</span>
                </a>
              </li>
            }
          </ul>
        </nav>
        <div
          class="mt-3 flex items-center justify-between gap-3 border-t border-border px-2 pt-3"
        >
          <span class="text-sm">Theme</span>
          <volt-toggle-group
            type="single"
            [allowDeselection]="false"
            aria-label="Theme"
            [value]="[theme.choice()]"
            (valueChange)="theme.set($event[0])"
          >
            <volt-toggle-group-item value="system" size="sm"
              >System</volt-toggle-group-item
            >
            <volt-toggle-group-item value="light" size="sm"
              >Light</volt-toggle-group-item
            >
            <volt-toggle-group-item value="dark" size="sm"
              >Dark</volt-toggle-group-item
            >
          </volt-toggle-group>
        </div>
      </volt-popover-content>
    </ng-template>
  `,
})
export class AppSwitcher {
  readonly current = input.required<AppId>();
  protected readonly apps = computed(() => appLinks(this.current()));
  protected readonly theme = inject(Theme);
  protected readonly icon = LayoutGrid;
  protected readonly opening = OPENING;
  protected readonly openingMs = OPENING_MS;
}
