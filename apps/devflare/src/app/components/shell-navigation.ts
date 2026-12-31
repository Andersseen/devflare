import { computed, inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

/**
 * Single source of truth for the app shell's navigation.
 *
 * DevFlare is a personal project hub: Projects is the product, Cloud is the
 * raw infrastructure behind it. Settings (profile, integrations, identity
 * administration) is in the user menu rather than competing with either. The
 * navbar shows the sections; a section with several pages has tabs of its own.
 *
 * Browser utilities are not here on purpose — they are the separate DevTools
 * app (apps/devtools), reached through the single DEVTOOLS_LINK below.
 */

/**
 * Where the standalone DevTools app lives, for the one product-level link
 * DevFlare shows. Build-time (`VITE_DEVTOOLS_URL`) because the link is in the
 * client bundle; in development it defaults to the local `pnpm dev:tools`
 * port. With no value in a production build the link is simply not rendered —
 * no DevTools domain is assumed. The server-side `/tools/*` redirects read the
 * runtime `DEVTOOLS_URL` var instead (see server/lib/legacy-tools.ts).
 */
export const DEVTOOLS_LINK: string | null =
  (import.meta.env['VITE_DEVTOOLS_URL'] as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:4300' : null);

/**
 * Where the standalone DevRadar app (apps/dev-radar, spec 021) lives. Same
 * rules as DEVTOOLS_LINK: build-time `VITE_DEVRADAR_URL`, the local
 * `pnpm dev:radar` port in development, and no link at all in a production
 * build without a value — no DevRadar domain is assumed. DevFlare links out;
 * it shares no data or code with DevRadar.
 */
export const DEVRADAR_LINK: string | null =
  (import.meta.env['VITE_DEVRADAR_URL'] as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:4400' : null);

export interface ShellTab {
  label: string;
  link: string;
  /** Pages below this one that belong to the tab. */
  matches: string[];
}

export interface ShellSection {
  id: string;
  label: string;
  /** Where the top-nav tab navigates to. */
  link: string;
  /** URL prefixes that activate this section; longest match wins. */
  matches: string[];
}

export const SHELL_SECTIONS: ShellSection[] = [
  {
    id: 'projects',
    label: 'Projects',
    link: '/',
    matches: ['/', '/projects', '/import', '/deploy', '/settings'],
  },
  { id: 'cloud', label: 'Cloud', link: '/cloud', matches: ['/cloud'] },
];

export const CLOUD_TABS: ShellTab[] = [
  {
    label: 'Workers and Pages',
    link: '/cloud',
    matches: ['/cloud/workers/', '/cloud/pages/'],
  },
  { label: 'Buckets', link: '/cloud/buckets', matches: ['/cloud/buckets/'] },
  { label: 'Storage', link: '/cloud/storage', matches: [] },
];

/** The current address, without query or fragment. */
export function injectPath(): Signal<string> {
  const router = inject(Router);
  return toSignal(
    router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
    ),
    { initialValue: pathOf(router.url) },
  );
}

export function isTabActive(tab: ShellTab, path: string): boolean {
  return (
    path === tab.link || tab.matches.some((prefix) => path.startsWith(prefix))
  );
}

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

/** Signal of the section owning the current URL. */
export function injectActiveSection(): Signal<ShellSection> {
  const path = injectPath();
  return computed(() => sectionForUrl(path()));
}

/** Resolves which section owns a URL. Falls back to the first section. */
export function sectionForUrl(url: string): ShellSection {
  const path = pathOf(url);
  let best = SHELL_SECTIONS[0];
  let bestLength = -1;

  for (const section of SHELL_SECTIONS) {
    for (const prefix of section.matches) {
      const matches =
        prefix === '/'
          ? path === '/'
          : path === prefix || path.startsWith(`${prefix}/`);

      if (matches && prefix.length > bestLength) {
        best = section;
        bestLength = prefix.length;
      }
    }
  }

  return best;
}
