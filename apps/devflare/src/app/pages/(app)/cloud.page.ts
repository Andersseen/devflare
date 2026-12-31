import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  CLOUD_TABS,
  injectPath,
  isTabActive,
} from '../../components/shell-navigation';

/** The Cloud section: its tabs, over whichever of its pages is open. */
@Component({
  selector: 'app-cloud-layout',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav
      class="mb-6 flex gap-1 overflow-x-auto border-b border-border"
      aria-label="Cloud"
    >
      @for (tab of tabs; track tab.link) {
        <a
          [routerLink]="tab.link"
          class="-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          [class]="
            isActive(tab, path())
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          "
          [attr.aria-current]="isActive(tab, path()) ? 'page' : null"
        >
          {{ tab.label }}
        </a>
      }
    </nav>
    <router-outlet />
  `,
})
export default class CloudLayoutPage {
  protected readonly tabs = CLOUD_TABS;
  protected readonly isActive = isTabActive;
  protected readonly path = injectPath();
}
