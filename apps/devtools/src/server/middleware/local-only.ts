import { defineEventHandler, getRequestURL, setResponseStatus } from 'h3';
import { envVar } from '../lib/env';

/**
 * A deployment without DevAuth (`LOCAL_ONLY`) has no accounts and no database:
 * its API says so instead of failing on a missing binding.
 */
export default defineEventHandler((event) => {
  if (envVar(event.context, 'LOCAL_ONLY') !== 'true') return;
  if (!getRequestURL(event).pathname.startsWith('/api/')) return;

  setResponseStatus(event, 404);
  return { error: 'Connected tools are not part of this deployment' };
});
