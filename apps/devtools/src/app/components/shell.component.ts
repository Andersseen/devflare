import {
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { AppSwitcher, CommandPalette, stored } from '@org/shell';
import { LucideAngularModule } from 'lucide-angular';
import { filter, map } from 'rxjs';
import { availableTools } from '../tools/available-tools';
import { rememberTool, toolCommands } from '../tools/tool-commands';
import { TOOL_CATEGORIES, toolForUrl } from '../tools/tool-registry';

/**
 * DevTools' own chrome: a slim header with a menu of every tool, searchable
 * and with the last ones used first (kept in this browser only). No sign-in UI here on purpose — auth appears only inside the
 * connected tools, so browsing local tools is never interrupted. Deliberately not DevFlare's navbar + resizable sidebar — this is
 * a separate product with a flat list of utilities, not a control plane.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterLink, LucideAngularModule, AppSwitcher, CommandPalette],
  template: `
    <div class="flex min-h-screen flex-col bg-background">
      <header
        class="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur"
      >
        <div
          class="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6"
        >
          <a
            routerLink="/"
            class="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground"
              aria-hidden="true"
            >
              &lt;/&gt;
            </span>
            <span class="text-lg font-bold tracking-tight">DevTools</span>
          </a>

          <span
            class="ml-auto hidden items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground sm:inline-flex"
          >
            @if (activeTool()?.mode === 'connected') {
              <lucide-icon name="cloud" class="h-3.5 w-3.5 text-primary" />
              Connected tool · sign-in required
            } @else {
              <lucide-icon
                name="shield-check"
                class="h-3.5 w-3.5 text-primary"
              />
              Local tools run in your browser · no account
            }
          </span>
          <org-command-palette
            class="ml-auto sm:ml-0"
            [commands]="commands()"
            label="Search tools"
            placeholder="Every tool, by name or purpose…"
          />
          <org-app-switcher current="devtools" />
        </div>
      </header>

      <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        @if (activeTool(); as tool) {
          <nav
            class="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground"
            aria-label="Breadcrumb"
          >
            <a routerLink="/" class="hover:text-primary">All tools</a>
            <span aria-hidden="true">/</span>
            <span>{{ categoryLabel(tool.category) }}</span>
            @if (tool.mode === 'connected') {
              <span aria-hidden="true">/</span>
              <span>Connected</span>
            }
          </nav>
        }
        <ng-content />
      </main>

      <footer class="border-t border-border">
        <div
          class="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6"
        >
          <p>
            Local tools keep what you paste in this tab — nothing is uploaded.
            Connected tools are marked and use DevTools' own server.
          </p>
          <p>Part of the DevFlare ecosystem.</p>
        </div>
      </footer>
    </div>
  `,
})
export class ShellComponent {
  readonly #router = inject(Router);

  readonly #recent = stored<string[]>('devtools.recent', [], (raw) =>
    Array.isArray(raw)
      ? raw.filter((path): path is string => typeof path === 'string')
      : null,
  );

  protected readonly commands = computed(() =>
    toolCommands(
      availableTools(),
      this.#recent.value(),
      (path) => void this.#router.navigate(['/', path]),
    ),
  );

  readonly #url = toSignal(
    this.#router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.#router.url },
  );

  protected readonly activeTool = computed(() => toolForUrl(this.#url()));

  constructor() {
    const injector = inject(Injector);
    // After `#recent` has read what was stored, or the first visit erases it.
    afterNextRender(() =>
      effect(
        () => {
          const tool = this.activeTool();
          if (!tool) return;
          untracked(() =>
            this.#recent.set(rememberTool(this.#recent.value(), tool.path)),
          );
        },
        { injector },
      ),
    );
  }

  protected categoryLabel(id: string): string {
    return TOOL_CATEGORIES.find((category) => category.id === id)?.label ?? id;
  }
}
