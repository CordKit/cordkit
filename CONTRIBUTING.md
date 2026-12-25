# Contributing to CordKit

Thanks for your interest in contributing! This guide will help you get set up and familiar with the workflow.

## Prerequisites

- [Bun](https://bun.sh/) >= 1.3
- Node.js >= 22.23.4 (or Node 24 / 26 LTS)
- Git

## Getting Started

```bash
git clone <repo-url>
cd cordkit
bun install
```

This installs all workspace dependencies across `packages/`, `examples/`, `tests/`, and `docs/`.

## Development Workflow

### Common Commands

| Command              | Description                                                         |
| -------------------- | ------------------------------------------------------------------- |
| `bun test`           | Run the test suite (uses `bun:test`)                                |
| `bun run build`      | Build all packages via tsdown (produces `dist/` with ESM + `.d.ts`) |
| `bun run docs:dev`   | Start the Astro Starlight documentation portal locally              |
| `bun run docs:build` | Build the static documentation portal (`docs/dist`)                 |
| `bun run check`      | Run Biome lint and format checks                                    |
| `bun run lint`       | Run Biome linter only                                               |
| `bun run format`     | Auto-format code with Biome                                         |

### Package Structure

- `packages/core` - Framework-agnostic Discord Components V2 types, builders, and validators (`@cordkit/core`)
- `packages/react` - RSC-safe React primitives, JSON renderer, JSX serializer, and preview shell (`@cordkit/react`)
- `examples/nextjs` - Minimal Next.js App Router RSC starter
- `docs/` - Astro Starlight documentation portal (with Playground & Component Showcase)
- `tests/` - Test suite (runs against source, not `dist/`)

Keep `@cordkit/core` framework-independent. React-specific behavior belongs in `@cordkit/react`.

## Code Style

Code style is enforced by [Biome](https://biomejs.dev/). Run `bun run format` before committing to auto-fix formatting issues. Key conventions:

- Indentation: tabs
- Line width: 100
- Quotes: single
- Semicolons: always
- Trailing commas: all
- Arrow parentheses: always

The CI pipeline will reject PRs that fail `bun run check`.

## TypeScript Policy

This project follows a strict **zero-any** policy. The following are prohibited:

- `any` (use `unknown`, generics, or proper interfaces instead)
- `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck`

If the compiler rejects your code, improve the types until it accepts the implementation. Never weaken the type system.

## Adding a Changeset

Before submitting a PR, add a changeset to describe your changes:

```bash
bun run changeset
```

Follow the prompts to select the affected packages and describe the change. This generates a markdown file in `.changeset/` that should be committed alongside your code.

Changesets are required on pull requests. The CI will check for their presence using `changeset status`.

## Submitting a Pull Request

1. Create a feature branch from `main`.
2. Make your changes and ensure all checks pass:

   ```bash
   bun run check
   bun test
   bun run build
   ```
3. Add a changeset (`bun run changeset`).
4. Push your branch and open a PR against `main`.
5. Fill in the PR description with a summary of changes and what was tested.
6. Address any CI failures or review feedback.

## Reporting Issues

If you find a bug or have a feature request, open an issue with a clear description and reproduction steps where applicable.

## License of Contributions

By submitting a pull request or other contribution to CordKit, you confirm that:

- You have the legal right to submit the contribution.
- Your contribution is licensed to the project and its users under the [MIT License](./LICENSE) (inbound = outbound).
- You have not copied code or assets from third-party sources with incompatible licenses, and any permitted third-party material is clearly disclosed in the pull request.
