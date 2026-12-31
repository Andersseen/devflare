import { defineEventHandler, readBody } from 'h3';
import {
  getIdentities,
  parseIdentities,
  saveIdentities,
} from '../../../../lib/dashboard-store';
import { badInput, requireUserId } from '../../../../lib/dashboard-http';

/**
 * PUT /api/v1/dashboard/identities — replaces the caller's discovery groups with
 * the list sent.
 */
export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event);
  const body = await readBody(event);
  await badInput(async () => {
    await saveIdentities(userId, parseIdentities(body));
  });
  return { identities: await getIdentities(userId) };
});
