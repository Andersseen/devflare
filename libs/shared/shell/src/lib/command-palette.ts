import {
  Component,
  TemplateRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  VoltDialogContent,
  VoltDialogOverlay,
  VoltDialogService,
  VoltDialogTitle,
  VoltNativeButton,
  type VoltDialogRef,
} from '@voltui/components/quartz';
import { LucideAngularModule, Search } from 'lucide-angular';
import { MoveEnterDirective } from 'angular-movement';
import { groupCommands, searchCommands, type Command } from './commands';
import { Confirm } from './confirm';
import { OPENING, OPENING_MS } from './motion';

/**
 * The search button of an app and the palette it opens, also with Ctrl/⌘ K.
 * The app says what can be found; what changes production asks first.
 *
 * The keyboard stays in the text field (combobox with a listbox): arrows move
 * the highlighted line, Enter runs it, Escape closes.
 */
@Component({
  selector: 'org-command-palette',
  imports: [
    LucideAngularModule,
    MoveEnterDirective,
    VoltDialogContent,
    VoltDialogOverlay,
    VoltDialogTitle,
    VoltNativeButton,
  ],
  host: { '(document:keydown)': 'onShortcut($event)' },
  template: `
    <button
      type="button"
      voltButton
      variant="ghost"
      size="sm"
      class="h-9 gap-2 px-2.5 text-sm text-muted-foreground"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      (click)="open()"
    >
      <lucide-icon [img]="icon" class="h-4 w-4" aria-hidden="true" />
      <span class="sr-only md:not-sr-only">{{ label() }}</span>
      <kbd
        class="hidden rounded border border-border px-1.5 font-sans text-xs md:inline"
        aria-hidden="true"
        >Ctrl K</kbd
      >
    </button>

    <ng-template #panel let-close="close">
      <div voltDialogOverlay></div>
      <div
        voltDialogContent
        [moveEnter]="opening"
        [moveDuration]="openingMs"
        class="top-[10vh] flex max-h-[80vh] w-[calc(100%-2rem)] max-w-xl translate-y-0 flex-col overflow-hidden p-0"
        data-testid="palette"
      >
        <h2 voltDialogTitle class="sr-only">{{ label() }}</h2>
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls="palette-results"
          [attr.aria-activedescendant]="activeId()"
          [attr.aria-label]="label()"
          [placeholder]="placeholder()"
          autocomplete="off"
          spellcheck="false"
          class="w-full border-b border-border bg-transparent px-4 py-3.5 text-base outline-none placeholder:text-muted-foreground"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
          (keydown)="onKey($event)"
        />
        <div
          id="palette-results"
          role="listbox"
          [attr.aria-label]="label()"
          class="min-h-0 flex-1 overflow-y-auto p-2"
        >
          @for (group of groups(); track group.name) {
            <div role="group" [attr.aria-label]="group.name">
              <p
                class="px-2 pb-1 pt-2 text-xs font-medium text-muted-foreground"
                aria-hidden="true"
              >
                {{ group.name }}
              </p>
              @for (command of group.commands; track command.id) {
                <!-- The field owns the keyboard; a line only takes the pointer. -->
                <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -->
                <div
                  role="option"
                  [id]="optionId(command)"
                  [attr.aria-selected]="command === active()"
                  class="cursor-pointer rounded-md px-2 py-2 aria-selected:bg-accent"
                  (pointermove)="active.set(command)"
                  (click)="run(command)"
                >
                  <span class="block truncate text-sm font-medium">{{
                    command.label
                  }}</span>
                  @if (command.detail) {
                    <span
                      class="block truncate text-xs text-muted-foreground"
                      >{{ command.detail }}</span
                    >
                  }
                </div>
              }
            </div>
          }
        </div>
        @if (!results().length) {
          <p class="px-4 pb-4 text-sm text-muted-foreground" role="status">
            {{ loading() ? 'Loading…' : 'Nothing matches.' }}
          </p>
        }
      </div>
    </ng-template>
  `,
})
export class CommandPalette {
  readonly commands = input.required<readonly Command[]>();
  /** Says what can be found: "Search projects". */
  readonly label = input('Search');
  readonly placeholder = input('Type to search…');
  /** The app is still fetching what it lists. */
  readonly loading = input(false);
  /** Time to fetch what is not loaded yet. */
  readonly opened = output<void>();

  readonly #dialogs = inject(VoltDialogService);
  readonly #confirm = inject(Confirm);
  protected readonly panel = viewChild.required<TemplateRef<never>>('panel');
  #ref: VoltDialogRef | null = null;

  protected readonly icon = Search;
  protected readonly opening = OPENING;
  protected readonly openingMs = OPENING_MS;
  protected readonly query = signal('');
  protected readonly results = computed(() =>
    // The order on screen is by group, and the arrows must follow it.
    groupCommands(searchCommands(this.commands(), this.query())).flatMap(
      (group) => group.commands,
    ),
  );
  protected readonly groups = computed(() => groupCommands(this.results()));
  protected readonly active = linkedSignal<Command | undefined>(
    () => this.results()[0],
  );
  protected readonly activeId = computed(() => {
    const command = this.active();
    return command ? this.optionId(command) : null;
  });

  open(): void {
    if (this.#ref) return;
    this.query.set('');
    this.opened.emit();
    const ref = this.#dialogs.open(this.panel(), {
      initialFocus: 'input',
      closeOnNavigation: true,
    });
    this.#ref = ref;
    void ref.closed.then(() => (this.#ref = null));
  }

  protected optionId(command: Command): string {
    return `palette-${command.id}`;
  }

  protected onShortcut(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) {
      return;
    }
    if (event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (this.#ref) void this.#ref.close();
    else this.open();
  }

  protected onKey(event: KeyboardEvent): void {
    const list = this.results();
    const at = this.active() ? list.indexOf(this.active() as Command) : -1;
    const to: Record<string, number> = {
      ArrowDown: (at + 1) % list.length,
      ArrowUp: (at - 1 + list.length) % list.length,
    };
    if (event.key === 'Enter') {
      event.preventDefault();
      const command = this.active();
      if (command) void this.run(command);
    } else if (event.key in to && list.length) {
      event.preventDefault();
      const next = list[to[event.key]];
      this.active.set(next);
      (event.target as HTMLElement).ownerDocument
        .getElementById(this.optionId(next))
        ?.scrollIntoView({ block: 'nearest' });
    }
  }

  protected async run(command: Command): Promise<void> {
    await this.#ref?.close();
    if (command.confirm && !(await this.#confirm.ask(command.confirm))) return;
    await command.run();
  }
}
