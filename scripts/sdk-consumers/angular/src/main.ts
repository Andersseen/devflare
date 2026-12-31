import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  inject,
  provideZonelessChangeDetection,
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouterOutlet, provideRouter } from '@angular/router';
import { DevAuth, authGuard, provideDevAuth } from '@dev-auth/angular';
import { createAuthController } from '@dev-auth/client';
import {
  defineDevAuthElements,
  provideDevAuthElements,
} from '@dev-auth/elements';

const controller = createAuthController();
provideDevAuthElements(controller);
defineDevAuthElements();

@Component({ selector: 'app-private', template: 'Private' })
class PrivatePage {}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    @if (auth.user(); as user) {
      <p>{{ user.name }}</p>
    } @else {
      <dev-auth-sign-in></dev-auth-sign-in>
    }
    <router-outlet />
  `,
})
class App {
  protected readonly auth = inject(DevAuth);
}

void bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter([
      { path: 'private', component: PrivatePage, canActivate: [authGuard] },
    ]),
    provideDevAuth({ controller }),
  ],
});
