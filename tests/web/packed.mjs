import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineCordKitPreview } from '@cordkit/web';
import { createElement, renderToComponents, TextDisplay } from '@cordkit/web/components';
import { DEFAULT_PLAYGROUND_PRESETS } from '@cordkit/web/presets';

for (const name of ['react', 'react-dom', 'preact', '@cordkit/react', '@cordkit/transcripts'])
	assert.throws(() => import.meta.resolve(name));
for (const path of ['element', 'dom', 'playground', 'browser', 'browser/playground'])
	await import(`@cordkit/web/${path}`);
defineCordKitPreview();
assert.equal(
	renderToComponents(createElement(TextDisplay, { content: 'Preview' }))[0].content,
	'Preview',
);
assert(DEFAULT_PLAYGROUND_PRESETS.some((item) => item.id === 'ticket'));
const dist = new URL('.', import.meta.resolve('@cordkit/web/browser'));
const asset = (name) => readFile(new URL(name, dist), 'utf8');
assert.match(await asset('preact.LICENSE'), /MIT/);
assert.match(await asset('styles.css'), /\.zdc-root/);
assert.match(await asset('playground.css'), /\.ckp-root/);
assert.doesNotMatch(await asset('browser.iife.js'), /ckp-json-editor|Moderation Alert/);
assert.match(await asset('playground.iife.js'), /ckp-json-editor/);
console.log('Packed Web without React OK', process.versions.bun ?? process.version);
