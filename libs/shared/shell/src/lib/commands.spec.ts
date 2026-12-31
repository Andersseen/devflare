import { appLinks } from './apps';
import { groupCommands, searchCommands, type Command } from './commands';

const command = (id: string, label: string, over: Partial<Command> = {}) => ({
  id,
  label,
  group: 'All',
  run: () => undefined,
  ...over,
});

describe('searchCommands', () => {
  const list = [
    command('1', 'Redeploy shop', { keywords: 'deploy production' }),
    command('2', 'Shop', { detail: 'example.com' }),
    command('3', 'Blog'),
  ];
  const ids = (query: string) => searchCommands(list, query).map((c) => c.id);

  it('finds every word anywhere, names that start with the query first', () => {
    expect(ids('shop')).toEqual(['2', '1']);
    expect(ids('shop production')).toEqual(['1']);
    expect(ids('EXAMPLE')).toEqual(['2']);
    expect(ids('nothing')).toEqual([]);
    expect(ids(' ')).toEqual(['1', '2', '3']);
  });

  it('shows once what is also under "Recently used"', () => {
    const repeated = [command('recent', 'Blog', { group: 'Recent' }), ...list];
    expect(searchCommands(repeated, 'blog').map((c) => c.id)).toEqual([
      'recent',
    ]);
    expect(searchCommands(repeated, '').length).toBe(4);
  });

  it('keeps the groups in the order they were given', () => {
    const groups = groupCommands([
      command('a', 'A', { group: 'One' }),
      command('b', 'B', { group: 'Two' }),
      command('c', 'C', { group: 'One' }),
    ]);
    expect(groups.map((g) => [g.name, g.commands.length])).toEqual([
      ['One', 2],
      ['Two', 1],
    ]);
  });
});

describe('appLinks', () => {
  const app = (id: 'devflare' | 'devtools' | 'devradar', url: string) => ({
    id,
    name: id,
    description: '',
    url,
  });

  it('leaves out an app without an address, never the one you are in', () => {
    const apps = [
      app('devflare', ''),
      app('devradar', ''),
      app('devtools', 'https://devtools.example.com'),
    ];
    expect(appLinks('devflare', apps).map((a) => a.id)).toEqual([
      'devflare',
      'devtools',
    ]);
  });
});
