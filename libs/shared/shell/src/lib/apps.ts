/** The products a person moves between. DevAuth has no pages of its own to visit. */
export type AppId = 'devflare' | 'devtools' | 'devradar';

export interface AppLink {
  id: AppId;
  name: string;
  description: string;
  url: string;
}

/**
 * Where each app lives. Build-time, because the links are in the browser
 * bundle: `pnpm deploy:configure` writes them from deploy/config.json. In
 * development they are the local ports; in a production build an app without a
 * value is not offered — no domain is ever assumed.
 */
const env = import.meta.env;
const local = (port: number) => (env.DEV ? `http://localhost:${port}` : '');

const APPS: readonly AppLink[] = [
  {
    id: 'devflare',
    name: 'DevFlare',
    description: 'Projects and their Cloudflare resources',
    url: (env['VITE_DEVFLARE_URL'] as string | undefined) || local(4200),
  },
  {
    id: 'devradar',
    name: 'DevRadar',
    description: 'Repositories, pull requests and CI',
    url: (env['VITE_DEVRADAR_URL'] as string | undefined) || local(4400),
  },
  {
    id: 'devtools',
    name: 'DevTools',
    description: 'Small developer utilities',
    url: (env['VITE_DEVTOOLS_URL'] as string | undefined) || local(4300),
  },
];

/** The apps to list from `current`: itself, and every other one with an address. */
export function appLinks(
  current: AppId,
  apps: readonly AppLink[] = APPS,
): AppLink[] {
  return apps.filter((app) => app.id === current || app.url);
}
