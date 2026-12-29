# CordKit Documentation Portal (`@cordkit/docs`)

Static documentation site built with **Astro Starlight** and **`@astrojs/react`**, featuring **CordKit Studio** (`/studio/`), live interactive `@cordkit/react` and `@cordkit/web` previews, a full Components V2 & Modals V2 Playground, built-in Pagefind search, `llms.txt`, and automated GitHub Pages deployment.

## Local development

```bash
# From repository root:
bun run build
bun run docs:dev
```

Open `http://localhost:4321/`.

## Production build & preview

```bash
bun run build
bun run docs:build
bun run docs:preview
```

## GitHub Pages deployment

The documentation is built at root `/` (`SITE_URL=https://cordkit.github.io`, `BASE_PATH=/`) and deployed automatically to `CordKit/cordkit.github.io` via `.github/workflows/docs.yml`.

```bash
SITE_URL=https://cordkit.github.io BASE_PATH=/ bun run docs:build
```

Legacy `/cordkit/*` URLs redirect automatically to the matching path at `https://cordkit.github.io/`.
