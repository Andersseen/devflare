/**
 * Versions of the packages whose files the auth pages load. They are part of the
 * asset URLs, which are cached forever, and scripts/copy-assets.mjs refuses to
 * run when one differs from what is installed.
 */
export const ASSET_VERSIONS = {
  layout: '0.0.1',
  motion: '0.2.0',
} as const;
