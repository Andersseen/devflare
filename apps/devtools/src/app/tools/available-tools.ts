import { TOOLS, toolsWithMode, type Tool } from './tool-registry';

/**
 * A deployment without DevAuth has no accounts, so it offers the local tools
 * alone. Set at build time by `pnpm deploy:configure` when deploy/config.json
 * has no `dev-auth`.
 */
export const LOCAL_ONLY =
  import.meta.env['VITE_DEVTOOLS_LOCAL_ONLY'] === 'true';

/** What this deployment lists. The registry itself always has every tool. */
export function availableTools(localOnly = LOCAL_ONLY): Tool[] {
  return localOnly ? toolsWithMode('local') : TOOLS;
}
