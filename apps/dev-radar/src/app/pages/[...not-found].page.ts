import { Component, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { RouteMeta } from '@analogjs/router';
import { injectResponse } from '@analogjs/router/tokens';
import { VoltNativeButton } from '@voltui/components/quartz';

export const routeMeta: RouteMeta = {
  title: 'Page not found · DevRadar',
};

/** Any path no page claims. Rendered by the Worker, it answers a real 404. */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, VoltNativeButton],
  template: `
    <div class="py-16 text-center">
      <h1 class="text-3xl font-bold tracking-tight">Page not found</h1>
      <p class="mt-2 text-muted-foreground">
        There is nothing at this address. It may have moved, or the link may be
        wrong.
      </p>
      <a routerLink="/" voltButton class="mt-6"> Go to DevRadar </a>
    </div>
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
