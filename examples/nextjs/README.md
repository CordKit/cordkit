# CordKit Next.js App Router RSC Starter

Minimal reference integration demonstrating `@cordkit/react` inside a **Next.js App Router Server Component**:

- `app/page.tsx` (Server Component): calls `renderToComponents()` and `renderToModalComponents()` directly on the server with zero `"use client"` boundary on `@cordkit/react`.
- `app/ClientPreview.tsx` (`'use client'`): renders the validated payloads interactively across all 5 Discord Visual Refresh themes.

For the full multi-component interactive gallery (all Components V2 examples, Preview Shell, Modals V2, CordKit Studio, and Live Playground), run the Astro Starlight docs portal from the repo root:

```bash
bun run docs:dev
```

## Run this starter

```bash
bun run build
bun --cwd examples/nextjs run dev
```

Open `http://localhost:3058`.
