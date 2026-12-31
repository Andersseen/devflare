import type { RouteMeta } from '@analogjs/router';

/** Accounts are created at DevAuth, which the login page hands over to. */
export const routeMeta: RouteMeta = {
  redirectTo: '/login',
  pathMatch: 'full',
};
