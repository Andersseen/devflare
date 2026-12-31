import type { DiscoveryGroup } from './dashboard-projects.models';

/**
 * Test-only: a realistic set of discovery groups, the shape a user's saved
 * groups have. The app itself carries no list (they live in D1).
 */
export const GROUPS = [
  {
    name: 'Strata',
    slug: 'strata',
    aliases: ['strata-www', 'strata-sc-qualification'],
  },
  {
    name: 'CV Builder',
    slug: 'cv-builder',
    aliases: ['cv-builder', 'cv-builder-pdf'],
  },
  {
    name: 'DevFlare',
    slug: 'devflare',
    aliases: [
      'dev-auth',
      'dev-auth-prod',
      'dev-auth-staging',
      'auth-devflare',
      'worker-devflare-hono',
      'devflare-worker',
      'control-bucket',
    ],
  },
  {
    name: 'Volt UI',
    slug: 'volt-ui',
    aliases: ['voltui'],
    domains: ['volt-ui.andersseen.dev'],
  },
  {
    name: 'Angular Movement',
    slug: 'angular-movement',
    aliases: ['angular movemnt'],
    domains: ['angular-movement.andersseen.dev'],
  },
  {
    name: 'Lumen Icons',
    slug: 'lumen-icons',
    aliases: ['lumen iconos'],
    domains: ['lumen-icons.andersseen.dev'],
  },
  { name: 'ForgeCMS', slug: 'forgecms', aliases: ['forge cms'] },
  { name: 'Etym', slug: 'etym', aliases: ['etyma'] },
  {
    name: 'Ally',
    slug: 'ally',
    domains: ['ally.andersseen.dev'],
  },
  {
    name: 'Duplex',
    slug: 'duplex',
    aliases: ['duplex-web', 'duplex-worker'],
  },
  { name: 'ImageryX', slug: 'imageryx', aliases: ['imageryx'] },
  {
    name: 'Andersseen Dev',
    slug: 'andersseen-dev',
    aliases: ['andersseen-dev', 'andersseen dev', 'my-blog'],
  },
] satisfies readonly DiscoveryGroup[];
