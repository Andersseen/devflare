import { defineConfig } from 'vite';

/**
 * Vitest for @org/shell's pure logic. Its components are tested in the browser,
 * through each app that uses them.
 */
export default defineConfig({
  root: __dirname,
  test: {
    name: 'shell',
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
  },
});
