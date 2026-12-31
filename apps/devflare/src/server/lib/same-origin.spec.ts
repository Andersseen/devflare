import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3';
import { describe, expect, it } from 'vitest';
import sameOrigin from '../middleware/same-origin';

const HOST = 'devflare.test';
const SELF = `http://${HOST}`;
const METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;

/**
 * Every route file that can change data, read from disk so a new one joins the
 * list by itself. A file with a method suffix answers that method; one without
 * answers any, so it is tried with all four.
 */
const files = Object.keys(
  import.meta.glob(['../routes/**/*.ts', '!../routes/**/*.spec.ts']),
);

const mutations = files.flatMap((file) => {
  const route = file.replace('../routes', '').replace(/\.ts$/, '');
  const suffix = route.match(/\.(get|head|post|put|patch|delete)$/)?.[1];
  const path = route
    .replace(/\.(get|head|post|put|patch|delete)$/, '')
    .replace(/\/index$/, '')
    .replace(/\[(?:\.\.\.)?\w+\]/g, 'x');
  const methods = suffix
    ? METHODS.filter((method) => method.toLowerCase() === suffix)
    : METHODS;
  return methods.map((method) => ({ method, path }));
});

/** The middleware in front of a route that reports it was reached. */
const app = createApp();
app.use(sameOrigin);
app.use(
  createRouter().use(
    '/**',
    defineEventHandler(() => 'reached'),
  ),
);
const handle = toWebHandler(app);

function send(
  method: string,
  path: string,
  headers: Record<string, string>,
): Promise<Response> {
  return handle(
    new Request(`${SELF}${path}`, {
      method,
      headers: { host: HOST, ...headers },
    }),
  );
}

describe('same-origin check', () => {
  it('finds the routes it has to protect', () => {
    expect(mutations).toContainEqual({
      method: 'DELETE',
      path: '/api/v1/projects/x',
    });
    expect(mutations).toContainEqual({
      method: 'POST',
      path: '/api/v1/cloud/pages/x/upload/assets',
    });
    expect(mutations.length).toBeGreaterThan(30);
  });

  it.each(mutations)(
    'refuses $method $path from another origin',
    async ({ method, path }) => {
      const foreign = await send(method, path, {
        origin: 'https://evil.andersseen.dev',
      });
      expect(foreign.status).toBe(403);
      expect(await foreign.text()).not.toContain('reached');

      // Our own page still gets through.
      expect((await send(method, path, { origin: SELF })).status).toBe(200);
    },
  );

  it('refuses an opaque origin and a request that declares nothing', async () => {
    const path = '/api/v1/projects';
    expect((await send('POST', path, { origin: 'null' })).status).toBe(403);
    expect((await send('POST', path, {})).status).toBe(403);
    expect(
      (await send('POST', path, { 'sec-fetch-site': 'same-site' })).status,
    ).toBe(403);
  });

  it('accepts a same-origin fetch without Origin, and an upload that is not JSON', async () => {
    const path = '/api/v1/cloud/pages/x/upload/assets';
    expect(
      (await send('POST', path, { 'sec-fetch-site': 'same-origin' })).status,
    ).toBe(200);
    expect(
      (
        await send('POST', path, {
          origin: SELF,
          'content-type': 'multipart/form-data; boundary=x',
        })
      ).status,
    ).toBe(200);
  });

  it('leaves reads alone, whoever asks', async () => {
    expect(
      (await send('GET', '/api/v1/projects', { origin: 'https://evil.test' }))
        .status,
    ).toBe(200);
  });
});
