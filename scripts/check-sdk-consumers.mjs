#!/usr/bin/env node
/**
 * Proves the DevAuth SDK works for somebody who only has npm: packs the four
 * packages exactly as they would be published, installs the tarballs in two
 * projects outside this repository and builds and runs them.
 *
 *   node scripts/check-sdk-consumers.mjs            # all
 *   node scripts/check-sdk-consumers.mjs vanilla    # one: vanilla | angular@21 | angular@22
 *
 * Path aliases and pnpm's links hide missing files, wrong `exports` and
 * undeclared dependencies inside the monorepo; this does not have them.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACKAGES = ['core', 'client', 'angular', 'elements'];
const consumers = process.argv.slice(2);
if (consumers.length === 0)
  consumers.push('vanilla', 'angular@21', 'angular@22');

const run = (command, args, cwd, stdio = 'inherit') =>
  execFileSync(command, args, { cwd, stdio, encoding: 'utf8' });

run(
  'pnpm',
  [
    'nx',
    'run-many',
    '-t',
    'build',
    '-p',
    PACKAGES.map((name) => `dev-auth-${name}`).join(),
  ],
  ROOT,
);

const work = mkdtempSync(join(tmpdir(), 'dev-auth-sdk-'));
const tarballs = {};
for (const name of PACKAGES) {
  const dist = join(ROOT, `dist/libs/shared/dev-auth-${name}`);
  const [packed] = JSON.parse(
    run('npm', ['pack', '--json', '--pack-destination', work], dist, 'pipe'),
  );
  const stray = packed.files.filter(({ path }) =>
    /\.spec\.|(?<!\.d)\.ts$|\.flow$/.test(path),
  );
  if (stray.length > 0) {
    throw new Error(`${packed.name} ships sources: ${stray[0].path}`);
  }
  for (const file of ['README.md', 'LICENSE']) {
    if (!packed.files.some(({ path }) => path === file)) {
      throw new Error(`${packed.name} has no ${file}`);
    }
  }
  tarballs[packed.name] = `file:${join(work, packed.filename)}`;
  console.log(`${packed.name}@${packed.version}: ${packed.files.length} files`);
}

/** Angular majors differ only in these versions. */
const TYPESCRIPT = { 21: '~5.9.3', 22: '~6.0.0' };

for (const consumer of consumers) {
  console.log(`\n== ${consumer}`);
  const [name, major] = consumer.split('@');
  const project = join(work, consumer.replace('@', '-'));
  cpSync(join(ROOT, 'scripts/sdk-consumers', name), project, {
    recursive: true,
  });
  const file = join(project, 'package.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  for (const dependency of Object.keys(manifest.dependencies)) {
    if (tarballs[dependency]) {
      manifest.dependencies[dependency] = tarballs[dependency];
    }
  }
  if (major) {
    for (const group of [manifest.dependencies, manifest.devDependencies]) {
      for (const dependency of Object.keys(group)) {
        if (dependency.startsWith('@angular/')) group[dependency] = `^${major}`;
      }
    }
    manifest.devDependencies.typescript = TYPESCRIPT[major];
  }
  // The packages depend on each other by version, which npm does not have yet.
  manifest.overrides = { '@dev-auth/client': tarballs['@dev-auth/client'] };
  writeFileSync(file, JSON.stringify(manifest, null, 2));
  run(
    'npm',
    ['install', '--no-audit', '--no-fund', '--loglevel=error'],
    project,
  );
  run('npm', ['run', 'check'], project);
}
console.log('\nThe SDK works outside the repository.');
