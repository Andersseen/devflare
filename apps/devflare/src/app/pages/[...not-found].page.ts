import { Component, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { RouteMeta } from '@analogjs/router';
import { injectResponse } from '@analogjs/router/tokens';

export const routeMeta: RouteMeta = {
  title: 'Page not found · DevFlare',
};

/** Any path no page claims. Rendered by the Worker, it answers a real 404. */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <main
      class="min-h-screen flex flex-col items-center justify-center p-6 text-center"
    >
      <h1 class="text-3xl font-bold tracking-tight">Page not found</h1>
      <p class="mt-2 text-muted-foreground">
        There is nothing at this address. It may have moved, or the link may be
        wrong.
      </p>
      <a
        routerLink="/"
        class="mt-6 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Go to DevFlare
      </a>
    </main>
  `,
})
export default class NotFoundPage {
  constructor() {
    // Null in the browser, where there is no response to mark.
    const response = injectResponse();
    if (response) response.statusCode = 404;
    inject(Meta).updateTag({ name: 'robots', content: 'noindex' });
  }
}
