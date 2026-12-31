#!/usr/bin/env node
/**
 * Copies the browser files of @andersseen/layout and @andersseen/motion into
 * public/assets, which this Worker serves itself. Part of the [build] command in
 * wrangler.toml, so a deployment can never go out without them.
 */
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

const APP = join(import.meta.dirname, '..');
const OUT = join(APP, 'public/assets');

const FILES = {
  layout: ['layout.min.css'],
  motion: ['style.css', 'index.js', 'motion-controller.js', 'motion-player.js'],
};

const versions = readFileSync(join(APP, 'src/pages/asset-versions.ts'), 'utf8');

rmSync(OUT, { recursive: true, force: true });
for (const [name, files] of Object.entries(FILES)) {
  const root = join(APP, '../../node_modules/@andersseen', name);
  const { version } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  );
  if (!versions.includes(`${name}: '${version}'`)) {
    throw new Error(
      `@andersseen/${name} is ${version}; update src/pages/asset-versions.ts`,
    );
  }
  for (const file of files) {
    const target = join(OUT, `${name}-${version}`, file);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(root, 'dist', file), target);
  }
}
console.log('[assets] Copied layout and motion into public/assets');
