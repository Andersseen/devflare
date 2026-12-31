import { describe, expect, it } from 'vitest';
import { availableTools } from './available-tools';
import { TOOLS } from './tool-registry';

describe('availableTools', () => {
  it('lists everything when DevAuth is part of the deployment', () => {
    expect(availableTools()).toEqual(TOOLS);
  });

  it('lists only what runs in the browser without it', () => {
    const tools = availableTools(true);
    expect(tools.length).toBeGreaterThan(0);
    expect(tools.every((tool) => tool.mode === 'local')).toBe(true);
  });
});
