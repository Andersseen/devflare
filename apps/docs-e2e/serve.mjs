/** Serves the built site the way a static host does: /page from page.html. */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../dist/apps/docs/analog/public');
const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};
const isFile = (path) =>
  statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const path = join(root, pathname === '/' ? 'index.html' : pathname);
  const file = [path, `${path}.html`].find(isFile);
  if (!file) return response.writeHead(404).end();
  response.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
  });
  createReadStream(file).pipe(response);
}).listen(4501);
