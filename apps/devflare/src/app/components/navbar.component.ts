import { Component, CUSTOM_ELEMENTS_SCHEMA, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DevAuth } from '@dev-auth/angular';
import { AppSwitcher, CommandPalette } from '@org/shell';
import { injectCommands } from './commands';
import { injectActiveSection, SHELL_SECTIONS } from './shell-navigation';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, AppSwitcher, CommandPalette],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <header
      class="flex h-14 shrink-0 items-center gap-1 border-b border-border bg-card px-4"
    >
      <a routerLink="/" class="flex items-center gap-2">
        <span
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
        >
          DF
        </span>
        <span class="hidden text-lg font-bold sm:inline">DevFlare</span>
        <span class="sr-only sm:hidden">DevFlare</span>
      </a>

      <nav class="ml-2 flex h-full items-center sm:ml-6" aria-label="Sections">
        @for (section of sections; track section.id) {
          <a
            [routerLink]="section.link"
            class="relative flex h-full items-center px-3 text-sm font-medium transition-colors"
            [class]="
              section.id === activeSection().id
                ? 'text-primary'
                : 'text-muted-foreground hover:text-foreground'
            "
            [attr.aria-current]="
              section.id === activeSection().id ? 'page' : null
            "
          >
            {{ section.label }}
            @if (section.id === activeSection().id) {
              <span
                class="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary"
              ></span>
            }
          </a>
        }
      </nav>

      <div class="ml-auto flex items-center gap-1">
        @if (auth.isAuthenticated()) {
          <org-command-palette
            [commands]="palette.commands()"
            [loading]="palette.loading()"
            label="Search projects"
            placeholder="Projects and their actions…"
            (opened)="palette.load()"
          />
        }
        <org-app-switcher current="devflare" />
        <dev-auth-user-button>
          <a slot="menu-actions" role="menuitem" routerLink="/settings">
            Settings
          </a>
        </dev-auth-user-button>
        @if (!auth.isLoading() && !auth.isAuthenticated()) {
          <a
            routerLink="/login"
            class="inline-flex h-8 items-center rounded-md px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Sign In
          </a>
        }
      </div>
    </header>
  `,
})
export class NavbarComponent {
  protected readonly auth = inject(DevAuth);
  protected readonly sections = SHELL_SECTIONS;
  protected readonly activeSection = injectActiveSection();
  protected readonly palette = injectCommands();
}
