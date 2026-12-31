#!/usr/bin/env node
/**
 * One command from a clean clone to a working local sign-in.
 *
 *   pnpm local:setup
 *
 * Safe to repeat. It checks the toolchain, writes the secrets each app is
 * missing to `apps/<app>/.dev.vars` (gitignored), applies the local D1 migrations
 * and creates the test user. A secret that exists is never replaced, and none is
 * ever printed.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { seedTestUser } from '../apps/dev-auth/scripts/seed-test-user.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const AUTH_URL = 'http://localhost:8787';
const START_TIMEOUT_MS = 120_000;

/** Local OAuth client id → the app that signs in with it. */
export const CLIENTS = {
  'devflare-dev': 'devflare',
  'devtools-dev': 'devtools',
  'dev-radar-dev': 'dev-radar',
};

/** Values two apps must agree on: [app, key] pairs. */
const SHARED = [
  [
    ['dev-auth', 'ADMIN_API_TOKEN'],
    ['devflare', 'DEV_AUTH_ADMIN_TOKEN'],
  ],
];

/** Values one app keeps to itself. */
const OWN = [
  ['dev-auth', 'BETTER_AUTH_SECRET'],
  ['dev-auth', 'SECRET_ENCRYPTION_KEY'],
  ['devflare', 'SECRET_ENCRYPTION_KEY'],
];

const newSecret = () => randomBytes(32).toString('base64');

/**
 * Decides what to write, given the current `.dev.vars` texts. Pure, so every
 * case can be tested without touching anybody's files.
 *
 * @param {Record<string, string>} files app → current text ('' when absent)
 * @param clients OAuth client id → the app it belongs to
 * @returns {{ files: Record<string, string>, added: string[], conflicts: string[] }}
 *   `added` and `conflicts` carry names only, never a value.
 */
export function planSecrets(files, generate = newSecret, clients = CLIENTS) {
  const next = { ...files };
  const added = [];
  const conflicts = [];
  const read = (app) => parseEnv(next[app] ?? '');

  const append = (app, key, value) => {
    // Drop an empty `KEY=` left by an example file, or the last one would win.
    const kept = (next[app] ?? '')
      .split('\n')
      .filter((line) => !new RegExp(`^\\s*${key}\\s*=\\s*$`).test(line))
      .join('\n')
      .trimEnd();
    next[app] = `${kept ? `${kept}\n` : ''}${key}=${value}\n`;
    added.push(`${app}: ${key}`);
  };

  for (const [app, key] of OWN) {
    if (!read(app)[key]) append(app, key, generate());
  }

  for (const pair of SHARED) {
    const values = pair.map(([app, key]) => read(app)[key]);
    const present = values.filter(Boolean);
    if (new Set(present).size > 1) {
      conflicts.push(pair.map(([app, key]) => `${app}: ${key}`).join(' ≠ '));
      continue;
    }
    const value = present[0] ?? generate();
    pair.forEach(([app, key], i) => {
      if (!values[i]) append(app, key, value);
    });
  }

  const raw = read('dev-auth').OAUTH_CLIENT_SECRETS;
  let registry = {};
  if (raw) {
    try {
      registry = JSON.parse(raw);
    } catch {
      conflicts.push('dev-auth: OAUTH_CLIENT_SECRETS is not valid JSON');
      return { files: next, added, conflicts };
    }
  }

  const missing = {};
  for (const [clientId, app] of Object.entries(clients)) {
    const own = read(app).DEV_AUTH_CLIENT_SECRET;
    const registered = registry[clientId];
    if (own && registered && own !== registered) {
      conflicts.push(
        `${app}: DEV_AUTH_CLIENT_SECRET ≠ dev-auth: OAUTH_CLIENT_SECRETS["${clientId}"]`,
      );
      continue;
    }
    const value = own || registered || generate();
    if (!own) append(app, 'DEV_AUTH_CLIENT_SECRET', value);
    if (!registered) missing[clientId] = value;
  }

  if (Object.keys(missing).length > 0) {
    const line = `OAUTH_CLIENT_SECRETS='${JSON.stringify({ ...registry, ...missing })}'`;
    const lines = (next['dev-auth'] ?? '').split('\n');
    const at = lines.findIndex((l) => /^\s*OAUTH_CLIENT_SECRETS\s*=/.test(l));
    if (at === -1) {
      next['dev-auth'] = `${(next['dev-auth'] ?? '').trimEnd()}\n${line}\n`;
    } else if (raw && !lines[at].includes('}')) {
      conflicts.push(
        'dev-auth: OAUTH_CLIENT_SECRETS spans several lines; put it on one',
      );
      return { files: next, added, conflicts };
    } else {
      lines[at] = line;
      next['dev-auth'] = lines.join('\n');
    }
    for (const id of Object.keys(missing)) {
      added.push(`dev-auth: OAUTH_CLIENT_SECRETS["${id}"]`);
    }
  }

  return { files: next, added, conflicts };
}

export function toolchainProblem(nodeVersion = process.versions.node) {
  const major = Number(nodeVersion.split('.')[0]);
  return major >= 22 ? null : `Node.js 22 or newer is needed (${nodeVersion})`;
}

const varsPath = (app) => join(ROOT, 'apps', app, '.dev.vars');

function writeSecrets() {
  const apps = ['dev-auth', ...Object.values(CLIENTS)];
  const current = Object.fromEntries(
    apps.map((app) => [
      app,
      existsSync(varsPath(app)) ? readFileSync(varsPath(app), 'utf8') : '',
    ]),
  );
  const plan = planSecrets(current);
  for (const app of apps) {
    if (plan.files[app] === current[app]) continue;
    writeFileSync(varsPath(app), plan.files[app], { mode: 0o600 });
    chmodSync(varsPath(app), 0o600);
  }
  for (const name of plan.added) console.log(`  created ${name}`);
  if (plan.added.length === 0) console.log('  nothing missing');
  return plan.conflicts;
}

const authAnswers = () =>
  fetch(`${AUTH_URL}/login`, { signal: AbortSignal.timeout(3000) }).then(
    (response) => response.ok,
    () => false,
  );

/** Uses the DevAuth that is running, or starts one for as long as it takes. */
async function withDevAuth(work) {
  if (await authAnswers()) return work();

  const child = spawn('pnpm', ['exec', 'wrangler', 'dev', '--local'], {
    cwd: join(ROOT, 'apps/dev-auth'),
    // Its own process group: wrangler starts workerd, and both have to stop.
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let exited = false;
  child.on('exit', () => (exited = true));
  child.on('error', () => (exited = true));
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => (output = (output + chunk).slice(-4000)));
  }

  try {
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (!(await authAnswers())) {
      if (exited || Date.now() > deadline) {
        throw new Error(`DevAuth did not start:\n${output}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return await work();
  } finally {
    if (!exited && child.pid) {
      const stopped = new Promise((resolve) => child.once('exit', resolve));
      process.kill(-child.pid, 'SIGTERM');
      await Promise.race([
        stopped,
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    }
  }
}

async function main() {
  const problem = toolchainProblem();
  if (problem) {
    console.error(problem);
    return 1;
  }

  console.log('Local secrets (apps/*/.dev.vars)');
  const conflicts = writeSecrets();
  if (conflicts.length > 0) {
    console.error('\nThese do not match, and nothing was overwritten:');
    for (const conflict of conflicts) console.error(`  ${conflict}`);
    console.error('Make them equal, or delete one side and run this again.');
    return 1;
  }

  console.log('\nLocal databases');
  const migrated = spawnSync('pnpm', ['db:migrate:local'], {
    cwd: ROOT,
    env: { ...process.env, CI: 'true' },
    encoding: 'utf8',
  });
  if (migrated.status !== 0) {
    console.error(migrated.stdout, migrated.stderr);
    return 1;
  }
  console.log('  migrations applied');

  console.log('\nTest user');
  const user = await withDevAuth(() => seedTestUser(AUTH_URL));
  console.log(`  ${user.email} / ${user.password}`);

  console.log(
    '\nReady. Run `pnpm dev:all`, then open http://localhost:4200 (DevFlare),',
  );
  console.log(
    'http://localhost:4300 (DevTools) or http://localhost:4400 (DevRadar).',
  );
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().then(
    (code) => (process.exitCode = code),
    (error) => {
      console.error(error.message);
      process.exitCode = 1;
    },
  );
}
