import type { Question } from './confirm';

/** One line of the palette. */
export interface Command {
  id: string;
  label: string;
  group: string;
  /** Second line: what it is, or where it goes. */
  detail?: string;
  /** Other words that should find it. */
  keywords?: string;
  /** Asked first. Every command that changes production has one. */
  confirm?: Question;
  run: () => unknown;
}

export const MAX_RESULTS = 60;

const text = (command: Command) =>
  [command.label, command.detail, command.keywords, command.group]
    .join(' ')
    .toLowerCase();

/** Every word must appear somewhere; names that start with the query go first. */
export function searchCommands(
  commands: readonly Command[],
  query: string,
): Command[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return commands.slice(0, MAX_RESULTS);
  const words = wanted.split(/\s+/);
  const seen = new Set<string>();
  const found = commands.filter((command) => {
    // "Recently used" repeats commands of other groups: one result is enough.
    const key = `${command.label}\n${command.detail ?? ''}`;
    if (seen.has(key)) return false;
    const haystack = text(command);
    if (!words.every((word) => haystack.includes(word))) return false;
    seen.add(key);
    return true;
  });
  const starts = (command: Command) =>
    command.label.toLowerCase().startsWith(wanted) ? 0 : 1;
  return found.sort((a, b) => starts(a) - starts(b)).slice(0, MAX_RESULTS);
}

/** Consecutive commands under their group's name, in the order given. */
export function groupCommands(
  commands: readonly Command[],
): { name: string; commands: Command[] }[] {
  const groups = new Map<string, Command[]>();
  for (const command of commands) {
    groups.set(command.group, [...(groups.get(command.group) ?? []), command]);
  }
  return [...groups].map(([name, list]) => ({ name, commands: list }));
}
