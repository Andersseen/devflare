import { provideHttpClient } from '@angular/common/http';
import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideContent, withMarkdownRenderer } from '@analogjs/content';
import { provideFileRouter, withExtraRoutes } from '@analogjs/router';
import { doqRoutes } from '@doqs/analog';
import { defineDoqConfig, provideDoq } from '@doqs/analog/config';
import { doqPaths } from '../doq.paths';

const doqConfig = defineDoqConfig({
  ...doqPaths,
  search: { enabled: true },
  presentation: {
    indexTitle: 'DevFlare documentation',
    indexDescription:
      'Run DevFlare, DevTools, DevRadar and DevAuth on your machine, then on your own Cloudflare account.',
    pageTitleSuffix: 'DevFlare',
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideFileRouter(withExtraRoutes(doqRoutes(doqConfig))),
    provideHttpClient(),
    provideClientHydration(withEventReplay()),
    provideContent(withMarkdownRenderer()),
    provideDoq(doqConfig),
  ],
};
