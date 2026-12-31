import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './navbar.component';

/** App shell: the navbar stays put, only <main> scrolls. */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, NavbarComponent],
  template: `
    <div class="flex h-screen flex-col overflow-hidden bg-background">
      <app-navbar />
      <main class="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
        <div class="mx-auto max-w-7xl">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class LayoutComponent {}
