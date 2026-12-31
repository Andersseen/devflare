#!/usr/bin/env node
/**
 * Builds, migrates and deploys, using deploy/config.json.
 *
 *   node scripts/deploy.mjs                     # every app in the configuration
 *   node scripts/deploy.mjs devtools            # one of them
 *   node scripts/deploy.mjs --dry-run           # build and validate, ship nothing
 *   node scripts/deploy.mjs --config deploy/config.staging.json
 *
 * DevAuth goes first: the others sign in through it. An app is built before its
 * database is migrated, so a broken build leaves production untouched.
 */
import { spawn } from 'node:child_process';
import { existsSync, renameSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { APPS, isLocalOnly } from './deploy-config.mjs';
import {
  ConfigError,
  configFile,
  readConfig,
  writeConfigs,
} from './deploy-configure.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** `wrangler deploy` lists every variable with its value; CI logs are public. */
const isValueLine = (line) => /Environment Variable\s*$/.test(line);

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('pnpm', args, {
      cwd: ROOT,
      stdio: ['inherit', 'pipe', 'inherit'],
    });
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (!(process.env.CI && isValueLine(line))) console.log(line);
    });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new ConfigError(`pnpm ${args.join(' ')} failed (${code})`)),
    );
  });
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { 'dry-run': { type: 'boolean' }, config: { type: 'string' } },
  });
  const config = readConfig(values.config);
  const unknown = positionals.filter((app) => !config.apps[app]);
  if (unknown.length > 0) {
    throw new ConfigError(`Not in the configuration: ${unknown.join(', ')}`);
  }
  writeConfigs(config);

  for (const app of APPS) {
    if (!config.apps[app]) continue;
    if (positionals.length > 0 && !positionals.includes(app)) continue;
    console.log(`\n== ${app}`);
    const wrangler = [
      'exec',
      'wrangler',
      '--cwd',
      `apps/${app}`,
      '--config',
      configFile(config),
    ];
    if (app !== 'dev-auth') {
      await run(['nx', 'build', app, '--configuration', 'production']);
    }
    if (values['dry-run']) {
      await run([...wrangler, 'deploy', '--dry-run']);
    } else {
      if (!isLocalOnly(config, app)) {
        // The binding, not the database's name: the name is yours to choose.
        await run([...wrangler, 'd1', 'migrations', 'apply', 'DB', '--remote']);
      }
      // Left by `pnpm deploy:secrets`. Uploaded with the code, so the Worker is
      // never online without them, and only once: a later deploy must not undo
      // a secret you have changed since.
      const secrets = join(ROOT, 'deploy/secrets', `${app}.json`);
      if (existsSync(secrets) && config.environment !== 'staging') {
        await run([...wrangler, 'deploy', '--secrets-file', secrets]);
        renameSync(secrets, `${secrets}.uploaded`);
      } else {
        await run([...wrangler, 'deploy']);
      }
    }
  }
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
