import type { Command } from '@org/shell';
import { TOOL_CATEGORIES, type Tool } from './tool-registry';

const MAX_RECENT = 4;

/** The paths of the last tools opened, newest first. */
export function rememberTool(recent: readonly string[], path: string) {
  return [path, ...recent.filter((other) => other !== path)].slice(
    0,
    MAX_RECENT,
  );
}

/** The menu of tools: the last ones used, then every one by category. */
export function toolCommands(
  tools: readonly Tool[],
  recent: readonly string[],
  open: (path: string) => void,
): Command[] {
  const command = (tool: Tool, group: string, prefix: string): Command => ({
    id: `${prefix}-${tool.path}`,
    label: tool.title,
    group,
    detail: tool.description,
    keywords: `${tool.navLabel ?? ''} ${tool.path} ${tool.mode}`,
    run: () => open(tool.path),
  });
  return [
    ...recent.flatMap((path) => {
      const tool = tools.find((candidate) => candidate.path === path);
      return tool ? [command(tool, 'Recently used', 'recent')] : [];
    }),
    ...TOOL_CATEGORIES.flatMap((category) =>
      tools
        .filter((tool) => tool.category === category.id)
        .map((tool) => command(tool, category.label, 'tool')),
    ),
  ];
}
