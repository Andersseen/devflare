# Documentation site (`apps/docs`)

Eight Markdown pages for people who run or deploy the apps, built into a static
site with [Doqs](https://www.npmjs.com/package/@doqs/analog) and Pagefind search.

```bash
pnpm dev:docs     # http://localhost:4500, without search
pnpm build:docs   # dist/apps/docs/analog/public
```

- Pages: `src/content/docs/*.md`. `group` and `order` in the frontmatter place
  them in the sidebar.
- The build also writes `<page>.md` next to each page and `llms.txt`, with
  `scripts/markdown-for-agents.mjs`. Set `DOCS_URL` for absolute links in it.
- `nx test docs` fails when a page names a command, a setting, a file or a page
  that does not exist.
- Keep it short and link: every secret and setting is explained in
  [DEPLOY.md](../../DEPLOY.md). Agents working on the code read `AGENTS.md` and
  `docs/ai`; those, the specs and `STATE.md` are not published here.
- It is not deployed anywhere yet. Any static host that serves `/page` from
  `page.html` works.
