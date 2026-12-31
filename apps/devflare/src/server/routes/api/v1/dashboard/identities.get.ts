import { defineEventHandler } from 'h3';
import { getIdentities } from '../../../../lib/dashboard-store';
import { requireUserId } from '../../../../lib/dashboard-http';

/** GET /api/v1/dashboard/identities — the caller's discovery groups. */
export default defineEventHandler(async (event) => {
  return { identities: await getIdentities(await requireUserId(event)) };
});
