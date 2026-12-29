# @cordkit/core

[![npm version](https://img.shields.io/npm/v/@cordkit/core?color=22d3ee)](https://www.npmjs.com/package/@cordkit/core)
[![Docs](https://img.shields.io/badge/docs-cordkit.github.io-0f172a?logo=astro)](https://cordkit.github.io/)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e)](./LICENSE)

**CordKit** - TypeScript toolkit for **Discord Components V2**. Build type-safe messages, containers, sections, collapsibles, overflow menus, modals, and interactive Discord UI payloads with zero runtime dependencies.

- Runs in Node.js, Bun, Deno, Cloudflare Workers, and browsers.
- Zero runtime dependencies (no React, DOM, or `discord.js` required).
- Strict TypeScript types aligned with `discord-api-types` v10 and `@discordjs/builders` v1.16+.

> **Disclaimer:** CordKit is not affiliated with, endorsed, or sponsored by Discord Inc. Discord is a trademark of Discord Inc.

## Installation

```bash
bun add @cordkit/core
# or
npm install @cordkit/core
```

## Quick Example

```ts
import {
	actionRow,
	ButtonStyle,
	button,
	collapsible,
	collapsibleItem,
	componentsV2Message,
	container,
	textDisplay,
	validateMessageComponents,
} from '@cordkit/core';

const components = [
	container({
		accentColor: 0x5865f2,
		components: [
			textDisplay('## Hello CordKit'),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Details',
						expanded: true,
						components: [textDisplay('Nested collapsible body.')],
					}),
				],
			}),
			actionRow([button({ style: ButtonStyle.Primary, customId: 'confirm', label: 'Confirm' })]),
		],
	}),
] as const;

const payload = componentsV2Message(components);
const result = validateMessageComponents(payload.components);
```

## Included APIs

- **Message builders**: `container`, `section`, `textDisplay`, `thumbnail` (with `ThumbnailSize`), `mediaGallery`, `file`, `separator`, `collapsible`, `collapsibleItem`, `actionRow`, `button`, `overflowMenu`, `overflowMenuGroup`, `menuActionItem`, `stringSelect`, `userSelect`, `roleSelect`, `mentionableSelect`, `channelSelect`.
- **Modal builders**: `createModal`, `label`, `textInput`, `fileUpload`, `radioGroup`, `checkboxGroup`, `checkbox`, `colorPicker`, modal select menus, and `textDisplay`.
- **Component Embeds**: `componentEmbed()`, `validateComponentEmbed()`, `assertValidComponentEmbed()`, and `COMPONENT_EMBED_MAX_BYTES` (3,000-byte Link Component Embed check).
- **Custom themes**: `defineTheme()`, `themeContrast()`, `themeName()`, and `themeVariables()` shared across `@cordkit/react`, `@cordkit/web`, and `@cordkit/transcripts`.
- **Structured validation**: `validateMessageComponents`, `assertValidMessageComponents`, `validateModalComponents`, `assertValidModalComponents` throwing `ComponentValidationError` with exact issue codes and paths.

## License

[MIT](./LICENSE)
