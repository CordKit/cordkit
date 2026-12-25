# @cordkit/react

[![npm version](https://img.shields.io/npm/v/@cordkit/react?color=6366f1)](https://www.npmjs.com/package/@cordkit/react)
[![Docs](https://img.shields.io/badge/docs-cordkit.github.io-0f172a?logo=astro)](https://cordkit.github.io/cordkit/)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e)](./LICENSE)

**CordKit** - React components for **Discord Components V2**. Create Discord messages with JSX, interactive previews, SSR, and React Server Components.

- **Plain semantic React DOM**: no Lit, custom elements, Shadow DOM, or Tailwind requirement.
- **Next.js App Router / RSC compatible**: `renderToComponents()` and `renderToModalComponents()` run directly inside Server Components (`"use client"` is isolated strictly to `dist/client-controls.js`).
- **Portaled overlays**: `UserPopout`, `MentionPopover`, `OverflowMenu`, and `DiscordCommand` tooltips render via `createPortal(..., document.body)` with theme inheritance and viewport collision positioning.
- **5 Discord-inspired preview themes**: `dark`, `ash`, `darker`, `onyx`, and `light` via scoped `.zdc-*` classes and `--zdc-*` variables.

> **Disclaimer:** CordKit is not affiliated with, endorsed, or sponsored by Discord Inc. Discord is a trademark of Discord Inc.

## Installation

```bash
bun add @cordkit/core @cordkit/react
# or
npm install @cordkit/core @cordkit/react
```

Import the stylesheet once at your app entry point:

```ts
import '@cordkit/react/styles.css';
```

## Quick Example

```tsx
import '@cordkit/react/styles.css';
import { ButtonStyle } from '@cordkit/core';
import {
	ActionRow,
	Button,
	Container,
	DiscordComponents,
	DiscordMessage,
	DiscordMessages,
	renderToComponents,
	TextDisplay,
} from '@cordkit/react';

const preview = (
	<Container accentColor={0x5865f2}>
		<TextDisplay>## Hello CordKit</TextDisplay>
		<ActionRow>
			<Button customId="confirm" style={ButtonStyle.Primary}>
				Confirm
			</Button>
		</ActionRow>
	</Container>
);

const components = renderToComponents(preview);

<DiscordMessages theme="darker">
	<DiscordMessage author="RelayBot" bot timestamp="Today at 12:00" verified>
		<DiscordComponents components={components} theme="darker" />
	</DiscordMessage>
</DiscordMessages>;
```

## Highlights

- **JSX Authoring & Serialization**: `renderToComponents()` and `renderToModalComponents()` validate via `@cordkit/core` by default and throw path-aware `ComponentSerializationError` on invalid trees.
- **Safe Runtime JSON Rendering**: `DiscordComponents`, `ComponentRenderer`, `DiscordModalComponents`, and `ModalComponentRenderer` validate unknown payloads at runtime and render a safe `fallback`.
- **Interactive Mentions & Controls**: pass `resolveMention` and `onMentionClick` for interactive `@user`, `#channel`, and `@role` popouts/popovers, plus interactive `ColorPicker`, drag-and-drop `FileUpload`, `OverflowMenu`, and `Collapsible`.
- **Preview Shell**: `DiscordMessages`, `DiscordMessage`, `DiscordModal`, `DiscordCommand`, `DiscordReply`, `DiscordDateDivider`, `DiscordSystemMessage`, `DiscordForwardedMessage`, `DiscordPoll`, `DiscordThreadCard`, `DiscordVoiceMessage`, `DiscordReactions`, `DiscordReaction`, and `DiscordEmbed` (with `authorUrl`).

## License

[MIT](./LICENSE)
