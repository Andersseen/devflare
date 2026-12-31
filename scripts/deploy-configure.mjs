#!/usr/bin/env node
/**
 * Writes apps/<app>/wrangler.deploy.json from deploy/config.json.
 *
 *   pnpm deploy:configure [path/to/config.json]
 *
 * A configuration whose `environment` is "staging" writes wrangler.staging.json
 * instead, so the two never get mixed up. All of it is ignored by Git. In CI the
 * configuration arrives in the DEPLOY_CONFIG environment variable. Nothing here
 * prints a value.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'smol-toml';
import {
  APPS,
  buildEnv,
  crossCheck,
  privateValues,
  validate,
  workerConfig,
} from './deploy-config.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export class ConfigError extends Error {}

export function readConfig(file) {
  const path = resolve(file ?? join(ROOT, 'deploy/config.json'));
  const fromEnv = file ? '' : process.env.DEPLOY_CONFIG;
  if (!fromEnv && !existsSync(path)) {
    throw new ConfigError(
      `There is no ${file ?? 'deploy/config.json'} yet.\n` +
        'Copy deploy/config.example.json and fill in your values (see DEPLOY.md).',
    );
  }
  let config;
  try {
    config = JSON.parse(fromEnv || readFileSync(path, 'utf8'));
  } catch {
    // The parser's own message quotes the text around the mistake.
    throw new ConfigError(
      `${fromEnv ? 'DEPLOY_CONFIG' : path} is not valid JSON.`,
    );
  }
  const schema = JSON.parse(
    readFileSync(join(ROOT, 'deploy/config.schema.json'), 'utf8'),
  );
  const problems = validate(config, schema);
  if (problems.length === 0) problems.push(...crossCheck(config));
  if (problems.length > 0) {
    throw new ConfigError(
      ['The deployment configuration has problems:', ...problems].join('\n  '),
    );
  }
  return config;
}

export const configFile = (config) =>
  config.environment === 'staging'
    ? 'wrangler.staging.json'
    : 'wrangler.deploy.json';

export function writeConfigs(config) {
  const written = [];
  if (process.env.GITHUB_ACTIONS) {
    for (const value of privateValues(config)) {
      console.log(`::add-mask::${value}`);
    }
  }
  for (const app of APPS) {
    const target = join(ROOT, 'apps', app, configFile(config));
    if (!config.apps[app]) {
      // Left over from an earlier run, it would deploy an app you removed.
      rmSync(target, { force: true });
      continue;
    }
    const local = parse(
      readFileSync(join(ROOT, 'apps', app, 'wrangler.toml'), 'utf8'),
    );
    writeFileSync(
      target,
      `${JSON.stringify(workerConfig(config, app, local), null, 2)}\n`,
    );
    written.push(`apps/${app}/${configFile(config)}`);
  }
  for (const app of ['devflare', 'devtools', 'dev-radar']) {
    if (!config.apps[app] || config.environment === 'staging') continue;
    const file = `apps/${app}/.env.production.local`;
    writeFileSync(join(ROOT, file), buildEnv(config, app));
    written.push(file);
  }
  return written;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    for (const file of writeConfigs(readConfig(process.argv[2]))) {
      console.log(file);
    }
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
