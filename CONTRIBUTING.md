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

### Quality checks

Build the packages and documentation, then install Playwright engines with
`bun run --cwd tests browsers`. The checks below run without a Discord login.

- `bun run test:quality` exercises the Web Component, the buffered and streamed archives, and the HTML, Vue, Svelte and Astro examples in Chromium, Firefox and WebKit. Chromium also runs automated WCAG A and AA checks with axe. Manual testing is still needed for accessibility.
- `bun run test:parity` compares React and Web screenshots in Chromium for every preset across five themes and two widths. CI uploads mismatched pairs from `dist/parity/`. This detects differences between renderers. Shared visual regressions require separate review.
- `bun run pack:local` followed by `bun run check:sizes` checks the four npm archives and both gzip-compressed standalone scripts against the budgets in `scripts/check-sizes.ts`.
- `bun run check:components` checks installed Discord API v10 component names and IDs. A weekly workflow compares against the latest `discord-api-types`. The only allowed additions are the legacy `SelectMenu` alias (3) and `ContentInventoryEntry` (16). Review changes before updating the exception list.

### Package Structure

- `packages/core` - Framework-agnostic Discord Components V2 types, builders, and validators (`@cordkit/core`)
- `packages/react` - RSC-safe React primitives, JSON renderer, JSX serializer, and preview shell (`@cordkit/react`)
- `examples/nextjs` - Minimal Next.js App Router RSC starter
- `docs/` - Astro Starlight documentation portal (with Playground & Component Showcase)
- `packages/transcripts` - Exporter for HTML channel and ticket archives
- `docs/src/studio` - Browser editor hosted at /studio/ in the docs
- `packages/web` - DOM renderer, Web Component and React playground (`@cordkit/web`)
- `tests/` - Tests for the built packages, archive viewer and an isolated package consumer

Run `bun run build` first. Use `bun run typecheck` to check the packages, examples,
TypeScript tests, scripts and build configurations. Run `bun run test:viewer` with
Playwright Chromium installed to verify the HTML viewer. Run `bun run docs:check`
and `bun run docs:build` for the Starlight portal.

Use `bun run pack:local` followed by `bun run test:packed` to test the pending
Changesets versions in an isolated npm project. Local packing leaves source
versions and changesets untouched. The release script refuses to publish
while the version plan is pending. All four workspaces share a fixed Changesets group. The pending release is 0.2.0.

All four packages use the npm tag `latest`. The release script validates each
planned version and rejects prereleases or a conflicting tag before publishing.
The CI job reports new Web and Transcripts packages that still need a manual
first publication before Trusted Publishing can take over on subsequent releases.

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
