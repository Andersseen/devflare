import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

/**
 * Documentation for coding assistants, next to the pages of a static site:
 * `/page.md` for each `/page`, and `/llms.txt` (https://llmstxt.org) listing
 * them. It knows nothing about DevFlare, so it can move to Doqs.
 *
 * node markdown-for-agents.mjs --content <dir> --out <dir> [--origin <url>]
 */

/** `key: value` lines between `---` marks, which is all Doqs pages use. */
export function readPage(source, slug) {
  const match = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`${slug}: no frontmatter`);
  const data = Object.fromEntries(
    match[1].split('\n').map((line) => {
      const at = line.indexOf(':');
      return [
        line.slice(0, at).trim(),
        line
          .slice(at + 1)
          .trim()
          .replace(/^(['"])(.*)\1$/, '$2'),
      ];
    }),
  );
  if (!data.title) throw new Error(`${slug}: no title`);
  return {
    slug,
    title: data.title,
    description: data.description ?? '',
    group: data.group ?? 'Documentation',
    order: Number(data.order ?? 0),
    body: match[2],
  };
}

/** The page without frontmatter: its title becomes the heading. */
export const pageMarkdown = ({ title, description, body }) =>
  `# ${title}\n\n${description ? `> ${description}\n\n` : ''}${body.trim()}\n`;

export function llmsText(site, pages, origin = '') {
  const groups = Map.groupBy(
    [...pages].sort((a, b) => a.order - b.order),
    (page) => page.group,
  );
  const sections = [...groups].map(
    ([group, list]) =>
      `## ${group}\n\n${list
        .map(
          ({ title, slug, description }) =>
            `- [${title}](${origin}/${slug}.md)${description ? `: ${description}` : ''}`,
        )
        .join('\n')}\n`,
  );
  return `# ${site.title}\n\n> ${site.description}\n\n${sections.join('\n')}`;
}

async function siteOf(out) {
  const html = await readFile(join(out, 'index.html'), 'utf8');
  const text = (pattern) => pattern.exec(html)?.[1]?.trim() ?? '';
  return {
    title: text(/<h1[^>]*>([^<]+)</),
    description: text(/<meta\s+name="description"\s+content="([^"]+)"/),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      content: { type: 'string' },
      out: { type: 'string' },
      origin: { type: 'string', default: process.env.DOCS_URL ?? '' },
    },
  });
  const { content, out } = values;
  if (!content || !out) throw new Error('--content and --out are required');

  const files = (await readdir(content, { recursive: true })).filter((file) =>
    file.endsWith('.md'),
  );
  const pages = await Promise.all(
    files.map(async (file) =>
      readPage(
        await readFile(join(content, file), 'utf8'),
        file.replaceAll('\\', '/').slice(0, -3),
      ),
    ),
  );
  for (const page of pages) {
    const target = join(out, `${page.slug}.md`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, pageMarkdown(page));
  }
  const origin = values.origin.replace(/\/$/, '');
  await writeFile(
    join(out, 'llms.txt'),
    llmsText(await siteOf(out), pages, origin),
  );
  console.log(
    `${pages.length} Markdown pages and llms.txt in ${relative('.', out)}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
