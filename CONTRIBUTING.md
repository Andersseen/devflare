# Contributing to DevFlare

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Prerequisites

- **Node.js**: `>= 22` (see `.nvmrc`)
- **pnpm**: 10
- **Git**: latest stable

## Getting Started

1. Fork the repository
2. Clone your fork
3. Install dependencies:
   ```bash
   pnpm install
   pnpm local:setup   # local secrets, databases and test user
   ```

## Development Workflow

### Running Locally

```bash
# Run the four services
pnpm dev:all

# Or run separately
pnpm dev:auth  # Auth service on :8787
pnpm dev:app   # DevFlare on :4200
pnpm dev:tools # DevTools on :4300; needs nothing else for its local tools
pnpm dev:radar # DevRadar on :4400
```

### Test user

`pnpm local:setup` creates it; `pnpm check:local` signs it in to the three apps.

- Email: `test@devflare.com`
- Password: `TestPass123`

## Code Quality

Before submitting a PR, ensure all checks pass:

```bash
# Run the full CI pipeline locally
pnpm check

# Or run individual checks
pnpm format:check  # Prettier formatting
pnpm lint          # ESLint
pnpm typecheck     # TypeScript
pnpm test          # Unit tests
pnpm build         # Production build
```

### Pre-commit Hooks

This project uses Husky + lint-staged. On every commit:

- Changed files are auto-formatted with Prettier
- Changed files are auto-fixed with ESLint

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(auth): add OAuth providers
fix(proxy): resolve origin header issue
docs(readme): update setup instructions
test(e2e): add login flow tests
```

## Pull requests

1. Branch from `main` (`feature/*` or `fix/*`).
2. For a new feature, write a short spec first: [docs/specs](docs/specs/README.md).
   Open an issue before a large change.
3. A fix comes with a test that failed before it.
4. Run `pnpm check`, and `pnpm test:scripts` if you touched `scripts/`,
   `deploy/` or `.github/`.
5. Open the pull request against `main` and fill in the template. CI repeats the
   checks and adds the browser tests. From a fork it never deploys anything.

The repository is public. Never commit secrets, real domains, account ids or
emails: use `example.com`. A test enforces it.

## Project structure

The map is in the [README](README.md#repository-layout), and the rules between
apps and libraries in
[docs/ai/ARCHITECTURE.md](docs/ai/ARCHITECTURE.md). Two that surprise people:

- Apps never import each other.
- `*.flow.js` files are generated. Edit the `.flow` file and rebuild
  (`pnpm --filter @devflare/dev-auth build:flow`).

## Reporting issues

Use the [issue forms](https://github.com/Andersseen/devflare/issues/new/choose).
Vulnerabilities go through [SECURITY.md](SECURITY.md), never in a public issue.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
