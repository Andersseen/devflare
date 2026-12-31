import { defineEventHandler } from 'h3';
import { db } from '../../../../db';
import { guarded } from '../../../../lib/automation/http';
import { listAutomations } from '../../../../lib/automation/service';
import { lastDeliveryAt } from '../../../../lib/store/deliveries';
import { requireAllowedUser } from '../../../../lib/http';
import {
  describeConnection,
  resolveGitHubConfig,
} from '../../../../lib/github/runtime';

/** GET /api/v1/automations — the caller's rules (with derived state) and eligible repositories. */
export default defineEventHandler(async (event) => {
  const user = await requireAllowedUser(event);
  const connection = describeConnection(resolveGitHubConfig(event.context));
  return guarded(async () => ({
    ...(await listAutomations(db, user.id, connection.configured)),
    // An automation waits for a push webhook, so whether any has ever arrived
    // belongs next to the rules.
    webhook: {
      configured: connection.webhookConfigured,
      lastEventAt: await lastDeliveryAt(db),
    },
  }));
});
