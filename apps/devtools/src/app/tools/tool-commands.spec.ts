import { rememberTool, toolCommands } from './tool-commands';
import { TOOLS } from './tool-registry';

describe('the menu of tools', () => {
  it('lists every tool once, after the last ones used', () => {
    const commands = toolCommands(TOOLS, ['palette', 'gone'], () => undefined);
    expect(commands[0]).toMatchObject({ group: 'Recently used' });
    expect(commands[0].id).toBe('recent-palette');
    expect(commands.length).toBe(TOOLS.length + 1);
    expect(new Set(commands.map((command) => command.id)).size).toBe(
      commands.length,
    );
  });

  it('remembers four tools, the newest first and never twice', () => {
    let recent: string[] = [];
    for (const path of ['a', 'b', 'c', 'a', 'd', 'e']) {
      recent = rememberTool(recent, path);
    }
    expect(recent).toEqual(['e', 'd', 'a', 'c']);
  });
});
