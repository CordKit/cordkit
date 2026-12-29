<p align="center">
  <img src="./assets/logo-256.png" alt="CordKit logo" width="128" height="128" />
</p>

<h1 align="center">CordKit</h1>

<p align="center">
  <strong>The Modern Discord Components Toolkit.</strong><br />
  Discord Components V2 builders, React &amp; Web Component previews, HTML transcripts, and visual Studio.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@cordkit/core"><img src="https://img.shields.io/npm/v/@cordkit/core?label=%40cordkit%2Fcore&color=22d3ee" alt="@cordkit/core on npm" /></a>
  <a href="https://www.npmjs.com/package/@cordkit/react"><img src="https://img.shields.io/npm/v/@cordkit/react?label=%40cordkit%2Freact&color=6366f1" alt="@cordkit/react on npm" /></a>
  <a href="https://www.npmjs.com/package/@cordkit/web"><img src="https://img.shields.io/npm/v/@cordkit/web?label=%40cordkit%2Fweb&color=14b8a6" alt="@cordkit/web on npm" /></a>
  <a href="https://www.npmjs.com/package/@cordkit/transcripts"><img src="https://img.shields.io/npm/v/@cordkit/transcripts?label=%40cordkit%2Ftranscripts&color=f59e0b" alt="@cordkit/transcripts on npm" /></a>
  <a href="https://github.com/CordKit/cordkit/actions/workflows/ci.yml"><img src="https://github.com/CordKit/cordkit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://cordkit.github.io/"><img src="https://img.shields.io/badge/docs-cordkit.github.io-0f172a?logo=astro" alt="Documentation" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e" alt="MIT License" /></a>
</p>

<p align="center">
  <code>Discord API</code> &middot;
  <code>Components V2</code> &middot;
  <code>TypeScript</code> &middot;
  <code>React</code> &middot;
  <code>Web Components</code> &middot;
  <code>Transcripts</code> &middot;
  <code>Studio</code>
</p>

---

Build modern **Discord Components V2** interfaces with type-safe builders, React components, framework-agnostic Web Components, standalone HTML channel transcripts, and a visual Studio editor.

- **Zero runtime dependencies** in `@cordkit/core` (runs in Node.js, Bun, Deno, Cloudflare Workers, and browsers).
- **100% SSR & React Server Components (RSC) safe**: main entry exports in `@cordkit/react` have no `"use client"` directive, so `renderToComponents()` and `renderToModalComponents()` execute directly inside Next.js App Router Server Components.
- **Framework-agnostic Web Component**: `@cordkit/web` provides `<cordkit-preview>` for plain HTML, Vue, Svelte, Astro, and Angular with no React dependency required.
- **Standalone HTML Transcripts**: `@cordkit/transcripts` archives Discord channels, threads, and tickets with Components V2, local search, timeline navigation, privacy anonymization, streaming exports, offline media embedding, and S3/local storage adapters.
- **5 Discord-inspired themes + custom themes**: `dark`, `ash`, `darker`, `onyx`, and `light` plus typed custom themes (`defineTheme`, `themeContrast`) shared across React, Web Components, and Transcripts.
- **Strict Zero-Any TypeScript**: aligned with `discord-api-types` v10 and `@discordjs/builders` v1.16+.

> **Disclaimer:** CordKit is an independent open-source project and is not affiliated with, endorsed, or sponsored by Discord Inc. Discord is a trademark of Discord Inc.

---

## Packages

| Package                                          | Status           | Purpose                                                                                                                      |
| ------------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [`@cordkit/core`](./packages/core)               | Published on npm | Zero-dependency Discord Components V2 types, payload builders, custom themes, Link Component Embeds, and runtime validators  |
| [`@cordkit/react`](./packages/react)             | Published on npm | React JSX primitives, JSON renderers, JSX-to-JSON serializers, interactive controls, and 5-theme message/modal preview shell |
| [`@cordkit/web`](./packages/web)                 | Published on npm | `<cordkit-preview>` Web Component for HTML/Vue/Svelte/Astro, direct DOM rendering, optional JSON playground, and React entry |
| [`@cordkit/transcripts`](./packages/transcripts) | Published on npm | Export Discord channels, threads, and support tickets as searchable standalone HTML archives with Components V2              |

**[CordKit Studio](https://cordkit.github.io/studio/)** is a free visual editor hosted in the docs with drag-and-drop editing, Discord API JSON import, classic embed migration, templates, and code generation (no install required).

---

## Documentation

Full interactive documentation is hosted at **[cordkit.github.io](https://cordkit.github.io/)** (live `@cordkit/react` and `@cordkit/web` previews, CordKit Studio, interactive Playground, Pagefind search, and `llms.txt`):

- [**Installation**](https://cordkit.github.io/getting-started/installation/) & [**Quick Start**](https://cordkit.github.io/getting-started/quick-start/) - setup for Bun, npm, pnpm, and Discord.js
- [**CordKit Studio**](https://cordkit.github.io/studio/) - visual drag-and-drop Components V2 & Modals V2 builder with code export
- [**Message Components V2**](https://cordkit.github.io/core/components-v2/) - builders, `ThumbnailSize`, `MediaGallery`, `Collapsible`, and `OverflowMenu`
- [**Modals V2**](https://cordkit.github.io/core/modals-v2/) - `Label`, `ColorPicker`, `RadioGroup`, `CheckboxGroup`, `Checkbox`, and `FileUpload`
- [**Validation & Limits**](https://cordkit.github.io/core/validation-limits/) - 40-component budget, 4,000-character limit, and 3,000-byte Link Component Embeds
- [**React & Preview Shell**](https://cordkit.github.io/react/preview-shell/) - 5 preview themes, custom themes, Server Tag previews, Voice Messages, Reply Jump, and Thread Cards
- [**SSR & Server Components**](https://cordkit.github.io/react/ssr-rsc/) - Next.js App Router integration and unbundled `"use client"` boundaries
- [**Web Components (`@cordkit/web`)**](https://cordkit.github.io/web/) - `<cordkit-preview>` for HTML, Vue, Svelte, and Astro
- [**HTML Transcripts (`@cordkit/transcripts`)**](https://cordkit.github.io/transcripts/) - offline HTML archives, search, timeline, anonymization, and streaming
- [**Live Playground**](https://cordkit.github.io/playground/) & [**Component Showcase**](https://cordkit.github.io/showcase/) - interactive presets and full component gallery
- [**Changelog**](https://cordkit.github.io/reference/changelog/) - release history across all CordKit packages

---

## Installation

Install only the packages you need:

```bash
# Builders & validation only (bots, workers, APIs)
bun add @cordkit/core

# React JSX authoring & interactive previews
bun add @cordkit/core @cordkit/react

# Framework-agnostic Web Component (HTML, Vue, Svelte, Astro)
bun add @cordkit/web

# Standalone HTML channel & ticket transcripts (Node.js / Bun)
bun add @cordkit/transcripts
```

When using `@cordkit/react`, import the stylesheet once at your application root (for example in Next.js `app/layout.tsx`):

```ts
import '@cordkit/react/styles.css';
```

---

## Quick Start

### 1. Type-Safe Discord Components V2 Builders (`@cordkit/core`)

```ts
import {
	actionRow,
	button,
	ButtonStyle,
	collapsible,
	collapsibleItem,
	componentsV2Message,
	container,
	menuActionItem,
	MenuActionItemStyle,
	overflowMenu,
	overflowMenuGroup,
	section,
	textDisplay,
	thumbnail,
	ThumbnailSize,
	validateMessageComponents,
} from '@cordkit/core';

const payload = componentsV2Message([
	container({
		accentColor: 0x5865f2,
		components: [
			section({
				components: [textDisplay('## Welcome to ZombieBot')],
				accessory: thumbnail({
					media: { url: 'https://example.com/avatar.png' },
					size: ThumbnailSize.Small,
				}),
			}),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Quick start',
						description: 'Expanded by default',
						expanded: true,
						components: [textDisplay('Run `/setup` to configure moderation and auto-roles.')],
					}),
				],
			}),
			actionRow([
				button({ style: ButtonStyle.Primary, customId: 'confirm', label: 'Confirm' }),
				overflowMenu({
					groups: [
						overflowMenuGroup({
							label: 'More actions',
							components: [
								menuActionItem({
									style: MenuActionItemStyle.Danger,
									customId: 'reset',
									label: 'Reset configuration',
								}),
								menuActionItem({
									style: MenuActionItemStyle.Link,
									url: 'https://example.com/docs',
									label: 'Open documentation',
								}),
							],
						}),
					],
				}),
			]),
		],
	}),
]);

const validation = validateMessageComponents(payload.components);
if (!validation.success) {
	console.error(validation.issues);
}
```

### 2. JSX Authoring & Server-Side Serialization (`@cordkit/react`)

```tsx
import { ButtonStyle, TextInputStyle, ThumbnailSize } from '@cordkit/core';
import {
	ActionRow,
	Button,
	Checkbox,
	ColorPicker,
	Container,
	Label,
	RadioGroup,
	renderToComponents,
	renderToModalComponents,
	Section,
	TextDisplay,
	TextInput,
	Thumbnail,
} from '@cordkit/react';

// Works directly inside a Next.js App Router Server Component (RSC)
export function buildServerPayloads() {
	const messageComponents = renderToComponents(
		<Container accentColor={0x57f287}>
			<Section
				accessory={
					<Thumbnail
						media={{ url: 'https://example.com/preview.png' }}
						size={ThumbnailSize.Medium}
					/>
				}
			>
				<TextDisplay>## Server-Serialized Components V2</TextDisplay>
			</Section>
			<ActionRow>
				<Button customId="ok" style={ButtonStyle.Success}>
					Confirm
				</Button>
			</ActionRow>
		</Container>,
	);

	const modalComponents = renderToModalComponents(
		<>
			<Label description="Left accent bar color" label="Accent color">
				<ColorPicker customId="accent" default={0x5865f2} required={false} />
			</Label>
			<Label label="Panel title">
				<TextInput
					customId="title"
					placeholder="Server Rules"
					required
					style={TextInputStyle.Short}
				/>
			</Label>
			<Label label="Visibility">
				<RadioGroup
					customId="visibility"
					options={[
						{ label: 'Public', value: 'public', default: true },
						{ label: 'Ephemeral', value: 'ephemeral' },
					]}
					required
				/>
			</Label>
			<Label description="Keep pinned at the top" label="Pin message">
				<Checkbox customId="pin" default />
			</Label>
		</>,
	);

	return { messageComponents, modalComponents };
}
```

### 3. Interactive Discord Message & Modal Preview

```tsx
'use client';

import {
	DiscordCommand,
	DiscordComponents,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	type MentionResolver,
} from '@cordkit/react';

const resolveMention: MentionResolver = ({ type, id }) => {
	if (type === 'user' && id === '100000000000000042') {
		return {
			label: 'demo_user',
			profile: {
				displayName: 'demo_user',
				username: 'demo_user',
				status: 'online',
				roles: [{ name: 'Member', color: '#57f287' }],
			},
		};
	}
	if (type === 'channel' && id === '100000000000000010') {
		return { label: 'general', description: 'Main community channel' };
	}
	return undefined;
};

export function Preview({ messageComponents, modalComponents }) {
	return (
		<>
			<DiscordMessages theme="darker">
				<DiscordMessage
					author="ZombieBot"
					authorProfile={{
						displayName: 'ZombieBot',
						username: 'zombiebot',
						bot: true,
						verified: true,
						supportsCommands: true,
						status: 'online',
					}}
					avatar="https://example.com/avatar.png"
					bot
					roleColor="#3498db"
					timestamp="Today at 12:00"
					verified
				>
					<DiscordCommand
						author="Alex"
						command="panel publish"
						commandDetails="/panel publish channel: #general"
						guildTag={{ icon: '⚡', label: 'DEV' }}
						usedLabel="used"
					/>
					<DiscordComponents
						components={messageComponents}
						onInteraction={(event) => console.log('Clicked:', event)}
						onMentionClick={(event) => console.log('Mention:', event)}
						resolveMention={resolveMention}
						theme="darker"
					/>
				</DiscordMessage>
			</DiscordMessages>

			<DiscordModal
				appIcon="https://example.com/avatar.png"
				appName="ZombieBot"
				theme="darker"
				title="Edit Panel"
			>
				<DiscordModalComponents components={modalComponents} theme="darker" />
			</DiscordModal>
		</>
	);
}
```

### 4. Framework-Agnostic Web Component (`@cordkit/web`)

```js
import '@cordkit/web/element';

const preview = document.createElement('cordkit-preview');
preview.theme = 'darker';
preview.payload = { author: 'ZombieBot', content: '**Ready**' };
document.body.append(preview);
```

### 5. Standalone HTML Transcripts (`@cordkit/transcripts`)

```ts
import { createTranscript } from '@cordkit/transcripts';

const file = await createTranscript(channel, {
	filename: 'ticket.html',
	title: 'Technical support',
	status: 'Resolved',
	search: true,
	timeline: true,
	saveImages: true,
});
await archiveChannel.send({ files: [file] });
```

---

## Supported Components

- **Message Components V2**: `Container`, `Section`, `TextDisplay`, `Thumbnail` (all 5 `ThumbnailSize` variants), `MediaGallery` (1-10 responsive layouts + spoilers), `File`, `Separator`, `Collapsible` + `CollapsibleItem` (type `24`), `ActionRow`, `Button` (`Primary`, `Secondary`, `Success`, `Danger`, `Link` including `discord://`, `Premium`), `OverflowMenu` + `OverflowMenuGroup` + `MenuActionItem` (types `25`/`26`), `StringSelect`, `UserSelect`, `RoleSelect`, `MentionableSelect`, `ChannelSelect`.
- **Modal Components V2**: `Label`, `TextInput` (`Short` / `Paragraph`), `FileUpload` (drag-and-drop dropzone), `RadioGroup`, `CheckboxGroup`, `Checkbox` (inline beside `<Label>`), `ColorPicker` (type `28`, full-width bar + HEX sync + presets), modal select menus, and `TextDisplay`.
- **Component Embeds**: `componentEmbed()`, `validateComponentEmbed()`, `assertValidComponentEmbed()`.
- **Custom Themes**: `defineTheme()` and `themeContrast()` shared across React, Web Components, and Transcripts.
- **Preview Shell**: `DiscordMessages`, `DiscordMessage` (clickable `UserPopout`, `guildTag`, `roleColor`, `ephemeral` + `onDismiss`), `DiscordCommand` (hover/click `commandDetails` tooltip), `DiscordReply`, `DiscordDateDivider`, `DiscordSystemMessage`, `DiscordForwardedMessage`, `DiscordPoll` (`onVote`), `DiscordThreadCard`, `DiscordVoiceMessage`, `DiscordReactions`, `DiscordReaction`, `DiscordEmbed` (`authorUrl`), and `DiscordModal`.

---

## Local Development & Examples

Run the documentation portal locally (includes CordKit Studio, Component Showcase, and Live Playground):

```bash
bun install
bun run build
bun run docs:dev
```

Repository examples:

- [**Next.js App Router RSC Starter**](./examples/nextjs/README.md): `bun --cwd examples/nextjs run dev`
- [**Transcripts Demo**](./examples/transcripts/archive.ts): `bun --cwd examples/transcripts run demo:archive`
- [**Web Component Demos**](./packages/web/README.md#local-demos): `packages/web/demo.html` and `bun run --cwd packages/web demo:react`

Verification commands:

```bash
bun run build
bun run typecheck
bun run check
bun test
bun run docs:check
bun run docs:build
bun run pack:local
bun run test:packed
bun run check:sizes
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md) for guidelines.

## License

[MIT](./LICENSE)
