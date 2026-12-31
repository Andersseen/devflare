import { resolve } from 'node:path';
import analog from '@analogjs/platform';
import { doqPrerenderRoutes } from '@doqs/analog/config';
import { doqDeterministicMarkdown } from '@doqs/analog/vite';
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
import { defineConfig } from 'vite';
import { doqPaths } from './src/doq.paths';

/** Static files only: no server, database or secret. */
export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/docs',
  build: {
    outDir: '../../dist/apps/docs/client',
    emptyOutDir: true,
    target: ['es2022'],
  },
  plugins: [
    analog({
      workspaceRoot: resolve(import.meta.dirname, '../..'),
      ssr: true,
      static: true,
      content: { highlighter: 'prism' },
      prerender: { routes: async () => doqPrerenderRoutes(doqPaths) },
      // /deployment is deployment.html, so hosts serve the address as written.
      nitro: { prerender: { autoSubfolderIndex: false, failOnError: true } },
    }),
    doqDeterministicMarkdown(),
    nxViteTsPaths(),
  ],
});
