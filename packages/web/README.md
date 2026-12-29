# @cordkit/web

[![npm version](https://img.shields.io/npm/v/@cordkit/web?color=14b8a6)](https://www.npmjs.com/package/@cordkit/web)
[![Docs](https://img.shields.io/badge/docs-cordkit.github.io-0f172a?logo=astro)](https://cordkit.github.io/web/)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e)](./LICENSE)

Preview Discord messages, Components V2 and modals in the browser. The custom element and DOM APIs reuse the components and CSS from `@cordkit/react` through bundled Preact. HTML, Vue, Svelte, Astro and Angular integrations require no React installation. Builders and validators stay in `@cordkit/core` so bots can use them independently of the browser.

> **Disclaimer:** CordKit is not affiliated with, endorsed, or sponsored by Discord Inc. Discord is a trademark of Discord Inc.

## Installation

Install with Node.js 22+ or Bun:

```bash
bun add @cordkit/web
# or
npm install @cordkit/web
```

```js
import '@cordkit/web/element';

const preview = document.createElement('cordkit-preview');
preview.payload = { author: 'Maya', content: '**Ready**' };
document.body.append(preview);
```

| Entry point                       | Use                                                                   |
| --------------------------------- | --------------------------------------------------------------------- |
| `@cordkit/web/element`            | Register `<cordkit-preview>` for your own payloads                    |
| `@cordkit/web/playground`         | Register the element with built-in examples and an optional editor    |
| `@cordkit/web/presets`            | Import example payloads independently of the UI                       |
| `@cordkit/web/dom`                | Mount a payload directly in a DOM node                                |
| `@cordkit/web/components`         | Compose controls, messages and forms in JavaScript and serialize them |
| `@cordkit/web`                    | DOM helpers, the `core` namespace and manual registration             |
| `@cordkit/web/browser`            | Standalone ESM preview with styles and the browser runtime            |
| `@cordkit/web/browser/playground` | Standalone ESM with the editor and all presets                        |
| `@cordkit/web/react`              | React components `CordKitPreview` and `CordKitPlayground`             |

## Plain HTML

Copy `browser.iife.js` from `node_modules/@cordkit/web/dist/` to your own `dist/` directory. Load one standalone script, even over `file://`. The element includes its own styles in Shadow DOM. Multiple previews share a stylesheet in browsers that support constructed stylesheets.

```html
<script src="./dist/browser.iife.js"></script>
<cordkit-preview theme="dark" payload='{"author":"Taylor","content":"**Ready**"}'></cordkit-preview>
```

With a bundler, import `@cordkit/web/element` once. For manual registration, import `defineCordKitPreview` from `@cordkit/web`. The standalone script exposes preview helpers under `CordKitPreview`.

## Optional editor and presets

For a standalone demo use the full script below as your only CordKit script. Copy it from the same package directory. The standalone ESM equivalents are `browser.mjs` and `playground.mjs`.

```html
<script src="./dist/playground.iife.js"></script>
<cordkit-preview preset="chat" theme="dark"></cordkit-preview>
<cordkit-preview playground preset="ticket" theme="darker"></cordkit-preview>
```

With a bundler, import `@cordkit/web/playground` for a demo page. To defer the editor on a page using `@cordkit/web/element`, load it on demand. The bundler must support code splitting for separate downloads.

```js
document.querySelector('#edit').addEventListener('click', async () => {
	await import('@cordkit/web/playground');
	document.querySelector('cordkit-preview').setAttribute('playground', '');
});
```

To use built-in examples in the basic preview without loading the editor, import `DEFAULT_PLAYGROUND_PRESETS` from `@cordkit/web/presets`, assign it to `element.presets` and set `element.preset`.

Choose `moderation`, `ticket`, `gallery`, `modal`, `chat`, `selects` or `feedback`. The available themes are `dark`, `ash`, `darker`, `onyx` and `light`. Set `element.presets` to an array of custom presets. The `playground` attribute adds the preset and theme controls, JSON editor, validation and event log. Set `editable="false"`, `show-json="false"` or `show-event-log="false"` to simplify it.

## Data and options

```js
import '@cordkit/web/element';

const preview = document.querySelector('cordkit-preview');
preview.options = {
	locale: 'pl-PL',
	timeZone: 'Europe/Warsaw',
	resolveMention: ({ id }) => (id === '42' ? { label: 'Taylor' } : undefined),
	resolveAttachmentUrl: (url) => (url === 'attachment://chart.png' ? '/chart.png' : undefined),
};
preview.payload = {
	messages: [
		{ kind: 'date', label: 'Today' },
		{ id: '1', author: 'Maya', content: 'Hello <@42>!' },
		{
			id: '2',
			author: 'Taylor',
			content: 'All done.',
			reply: { author: 'Maya', targetMessageId: '1', content: 'Hello!' },
			embeds: [{ title: 'Build status', description: '**Passed**', color: 0x23a55a }],
			reactions: [{ emoji: '✅', count: 2 }],
		},
	],
};
preview.addEventListener('cordkit-interaction', (event) => console.log(event.detail));
```

- `payload` accepts component arrays, message and modal payloads, a link embed with a single `component`, a rich message, or a `messages` list. Set `mode="modal"` for a bare modal component array.
- Rich message fields include `authorProfile`, `guildTag`, `command`, `reply`, `forwarded`, `embeds`, `attachments`, `poll`, `voice`, `thread` and `reactions`. Date and system rows use `kind`.
- Set `options` for timestamp formatting, reference time, mention callbacks, attachment resolution, fallback rendering and message or modal labels. Scalar attributes like `bot-badge-label`, `show-header`, `role-color`, `highlighted`, `show-close-button`, `submit-label` and `cancel-label` override options. See [the full types](https://github.com/CordKit/cordkit/blob/main/packages/web/src/types.ts).
- Changing `theme` retains control state. Replacing `payload`, `preset` or `options` recreates the controls. Removing the element cleans up portals, listeners and file preview URLs.
- Preview interactions are local. File upload events expose filenames. Clicking a poll answer reports its index. No Discord request is sent.

## JavaScript and DOM mounts

```js
import '@cordkit/web/styles.css';
import { core } from '@cordkit/web';
import { renderPayloadToDom, disposeDomPreview } from '@cordkit/web/dom';
import { createElement as h, TextDisplay, renderToComponents } from '@cordkit/web/components';

const components = renderToComponents(h(TextDisplay, { content: '## Ready' }));
const root = renderPayloadToDom(core.componentsV2Message(components), { theme: 'ash' });
document.querySelector('main').append(root);

// On teardown
disposeDomPreview(root);
root.remove();
```

For the editor, import `renderPlaygroundToDom` from `@cordkit/web/playground` and include `@cordkit/web/playground.css` alongside `@cordkit/web/styles.css`. For direct composition, `mount(node, target)` from `@cordkit/web/components` returns a cleanup function. Build nodes with the same entry's `createElement`. The component and serializer options follow the [React API](https://cordkit.github.io/react/overview/).

## React

Install the optional peers for this entry. Use matching React and React DOM versions.

```bash
npm install @cordkit/web @cordkit/react@^0.2.1 react@19 react-dom@19
```

```tsx
import '@cordkit/web/styles.css';
import '@cordkit/web/playground.css'; // Only required for the editor
import { CordKitPlayground, CordKitPreview } from '@cordkit/web/react';

export function BuilderPage() {
	return (
		<>
			<CordKitPreview payload={{ author: 'Maya', content: '**Ready**' }} />
			<CordKitPlayground initialPreset="ticket" initialTheme="dark" editable />
		</>
	);
}
```

Both components accept `options` including `options.onInteraction` for the same event details as the custom element. The playground also accepts `initialPayload`, `presets`, `showJson`, `showEventLog` and the original `onInteraction` callback for React component events.

## Channel history

For server-side HTML exports, use [@cordkit/transcripts](https://cordkit.github.io/transcripts/). The exported document opens directly in a browser.

## Local demos

From the repository root, build the packages and the comparison demo:

```bash
bun run build
bun run --cwd packages/web demo:react
```

- [Plain HTML demo](https://github.com/CordKit/cordkit/blob/main/packages/web/demo.html) runs directly in the browser with the standalone Web Component bundle.
- [Comparison demo](https://github.com/CordKit/cordkit/tree/main/packages/web/examples/react-demo) shows the React playground and the Web Component with the same presets and themes.
- [Vue example](https://github.com/CordKit/cordkit/blob/main/packages/web/examples/vue-preview.vue) and [Svelte example](https://github.com/CordKit/cordkit/blob/main/packages/web/examples/svelte-preview.svelte) show how to pass a payload and listen for interactions in each framework.

## License

[MIT](./LICENSE). The browser builds include Preact under the MIT license. Keep `dist/preact.LICENSE` with redistributed builds.
