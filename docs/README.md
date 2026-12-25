# CordKit Documentation Portal (`@cordkit/docs`)

Static documentation site built with **Astro Starlight** and **`@astrojs/react`**, featuring live interactive `@cordkit/react` component previews, a full Components V2 & Modals V2 Playground, built-in Pagefind search, `llms.txt`, and automated GitHub Pages deployment.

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

## GitHub Pages subpath configuration

By default, local builds serve at `/`. For GitHub Pages project repositories, set `SITE_URL` and `BASE_PATH`:

```bash
SITE_URL=https://cordkit.github.io BASE_PATH=/cordkit bun run docs:build
```

The GitHub Actions workflow in `.github/workflows/docs.yml` sets these automatically from the repository owner and name (and supports optional `DOCS_SITE_URL` / `DOCS_BASE_PATH` repository variables when switching to a custom domain).
