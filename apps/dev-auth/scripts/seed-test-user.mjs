#!/usr/bin/env node
/**
 * Creates the local test user. DevAuth has to be running:
 *
 *   pnpm seed:user
 *
 * `pnpm local:setup` does this too, starting DevAuth if needed.
 */
import { pathToFileURL } from 'node:url';

export const TEST_USER = {
  email: 'test@devflare.com',
  password: 'TestPass123',
  name: 'Test User',
};

export async function seedTestUser(authUrl) {
  const response = await fetch(`${authUrl}/api/auth/sign-up/email`, {
    method: 'POST',
    // better-auth refuses a write that does not name its own origin.
    headers: { 'Content-Type': 'application/json', Origin: authUrl },
    body: JSON.stringify(TEST_USER),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const reason = body.message ?? body.error ?? `status ${response.status}`;
    if (!/already (exists|registered)|use another email/i.test(reason)) {
      throw new Error(`Could not create the test user: ${reason}`);
    }
  }
  return TEST_USER;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  seedTestUser(process.env.AUTH_URL ?? 'http://localhost:8787').then(
    (user) => console.log(`Test user ready: ${user.email} / ${user.password}`),
    (error) => {
      console.error(error.message);
      process.exitCode = 1;
    },
  );
}
