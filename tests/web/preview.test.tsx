import { describe, expect, it } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateMessageComponents, validateModalComponents } from '@cordkit/core';
import { defineCordKitPreview } from '@cordkit/web';
import { DEFAULT_PLAYGROUND_PRESETS } from '@cordkit/web/presets';
import { CordKitPlayground } from '@cordkit/web/react';
import { renderToStaticMarkup } from 'react-dom/server';

describe('@cordkit/web', () => {
	it('ships valid built-in message and modal presets', () => {
		expect(DEFAULT_PLAYGROUND_PRESETS.length).toBeGreaterThanOrEqual(7);
		for (const preset of DEFAULT_PLAYGROUND_PRESETS) {
			if (preset.mode === 'modal') {
				expect(validateModalComponents(preset.modal.components).success).toBe(true);
			} else {
				expect(validateMessageComponents(preset.components).success).toBe(true);
			}
		}
	});

	it('is SSR-safe when calling defineCordKitPreview outside a browser', () => {
		expect(() => defineCordKitPreview()).not.toThrow();
	});

	it('renders <CordKitPlayground /> cleanly via React SSR for message and modal presets', () => {
		const messageHtml = renderToStaticMarkup(<CordKitPlayground initialPreset="ticket" />);
		expect(messageHtml).toContain('Ticket #0142');
		expect(messageHtml).toContain('Valid');
		expect(messageHtml).toContain('11 / 40 components');

		const modalHtml = renderToStaticMarkup(
			<CordKitPlayground initialPreset="modal" initialTheme="darker" />,
		);
		expect(modalHtml).toContain('Announcement Configurator');
		expect(modalHtml).toContain('5 / 5 top-level modal items');
	});

	it('keeps the editor, preset data and archive code out of the default browser', async () => {
		const dist = resolve(import.meta.dir, '../../packages/web/dist');
		const full = await readFile(resolve(dist, 'playground.iife.js'), 'utf8');
		for (const file of ['browser.mjs', 'browser.iife.js']) {
			const js = await readFile(resolve(dist, file), 'utf8');
			for (const marker of ['ckp-json-editor', 'Moderation Alert', '.ckp-root']) {
				expect(full).toContain(marker);
				expect(js).not.toContain(marker);
			}
			expect(js).not.toContain('showTranscript');
			expect(js).not.toContain('@cordkit/transcripts');
		}
	});

	it('keeps framework-agnostic entrypoints free of React imports', async () => {
		const root = resolve(import.meta.dir, '../..');
		const indexBundle = await readFile(resolve(root, 'packages/web/dist/index.js'), 'utf8');
		const elementBundle = await readFile(resolve(root, 'packages/web/dist/element.js'), 'utf8');
		expect(indexBundle).not.toContain('from "react"');
		expect(indexBundle).not.toContain("from 'react'");
		expect(indexBundle).not.toContain('@cordkit/react');
		expect(elementBundle).not.toContain('from "react"');
		expect(elementBundle).not.toContain("from 'react'");
		expect(elementBundle).not.toContain('@cordkit/react');
	});
});
