#!/usr/bin/env node
/**
 * Creates the random secrets of a first deployment, with the ones two apps must
 * share already equal, in deploy/secrets/ (ignored by Git). The next
 * `pnpm deploy:all` uploads them together with the code.
 *
 * Only for Workers that have no secrets yet: replacing BETTER_AUTH_SECRET or
 * SECRET_ENCRYPTION_KEY of a running one would make its data unreadable.
 * Never prints a value.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { APPS, isLocalOnly } from './deploy-config.mjs';
import {
  ConfigError,
  configFile,
  readConfig,
  writeConfigs,
} from './deploy-configure.mjs';
import { planSecrets } from './local-setup.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** @returns app → its secrets, for every configured app that signs people in */
export function firstSecrets(config, generate) {
  const apps = APPS.filter((app) => config.apps[app]);
  if (!config.apps['dev-auth']) return {};
  const clients = Object.fromEntries(
    apps.filter((app) => app !== 'dev-auth').map((app) => [app, app]),
  );
  const { files } = planSecrets(
    Object.fromEntries(APPS.map((app) => [app, ''])),
    generate,
    clients,
  );
  return Object.fromEntries(
    apps.map((app) => [app, { ...parseEnv(files[app]) }]),
  );
}

/**
 * What `wrangler secret list` says about a Worker.
 * @returns 'empty' | 'has-secrets' | 'unknown'
 */
export function secretState({ status, stdout, stderr }) {
  if (status !== 0) {
    return /\b10007\b|does not exist/i.test(`${stdout}${stderr}`)
      ? 'empty'
      : 'unknown';
  }
  try {
    const list = JSON.parse(stdout.slice(stdout.indexOf('[')));
    return list.length === 0 ? 'empty' : 'has-secrets';
  } catch {
    return 'unknown';
  }
}

function main() {
  const config = readConfig();
  writeConfigs(config);
  const secrets = firstSecrets(config);
  if (Object.keys(secrets).length === 0) {
    const only = isLocalOnly(config, 'devtools') ? 'DevTools alone' : 'This';
    console.log(`${only} needs no secrets.`);
    return;
  }
  for (const app of Object.keys(secrets)) {
    const target = join(ROOT, 'deploy/secrets', `${app}.json`);
    if (existsSync(target)) {
      throw new ConfigError(
        `deploy/secrets/${app}.json already exists: run pnpm deploy:all.`,
      );
    }
    const result = spawnSync(
      'pnpm',
      [
        'exec',
        'wrangler',
        '--cwd',
        `apps/${app}`,
        '--config',
        configFile(config),
        'secret',
        'list',
      ],
      { cwd: ROOT, encoding: 'utf8' },
    );
    const state = secretState(result);
    if (state === 'has-secrets') {
      throw new ConfigError(
        `The Worker of ${app} already has secrets, so nothing was created.\n` +
          'Change them one by one: see "Secrets" in DEPLOY.md.',
      );
    }
    if (state === 'unknown') {
      throw new ConfigError(
        `Could not ask Cloudflare about the Worker of ${app}:\n${result.stderr.trim()}`,
      );
    }
  }
  const dir = join(ROOT, 'deploy/secrets');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const [app, values] of Object.entries(secrets)) {
    const file = join(dir, `${app}.json`);
    writeFileSync(file, `${JSON.stringify(values, null, 2)}\n`, {
      mode: 0o600,
    });
    chmodSync(file, 0o600);
    console.log(
      `deploy/secrets/${app}.json: ${Object.keys(values).join(', ')}`,
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
