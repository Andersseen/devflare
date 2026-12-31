import type { CloudPagesProject } from '@org/core';
import type { ProjectView } from '../pages/(app)/dashboard-projects.models';
import { projectCommands } from './commands';

const actions = {
  go: () => undefined,
  open: () => undefined,
  redeploy: () => undefined,
};

function view(pages: Partial<CloudPagesProject>[]): ProjectView {
  return {
    kind: 'saved',
    slug: 'shop',
    name: 'Shop',
    url: 'https://shop.example.com',
    repoUrl: null,
    pages,
  } as unknown as ProjectView;
}

describe('the palette of the hub', () => {
  it('asks before anything that changes production, and only that', () => {
    const commands = projectCommands(
      [view([{ name: 'shop', gitConnected: true, productionBranch: 'main' }])],
      actions,
    );
    const asked = commands.filter((command) => command.confirm);
    expect(asked.map((command) => command.label)).toEqual(['Redeploy shop']);
    expect(asked[0].confirm?.body).toContain('production');
  });

  it('does not offer to build what Cloudflare has no source for', () => {
    const commands = projectCommands(
      [view([{ name: 'shop', gitConnected: false }])],
      actions,
    );
    expect(commands.map((command) => command.label)).toEqual([
      'Shop',
      'Visit Shop',
      'Projects',
      'Cloud',
      'Import projects',
      'Settings',
    ]);
  });
});
