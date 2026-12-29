import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';

test('preserves React client boundaries in unbundled output', async () => {
	for (const path of [
		'react/dist/client-controls.js',
		'react/dist/static.js',
		'web/dist/react.js',
	]) {
		const js = await readFile(new URL(`../../packages/${path}`, import.meta.url), 'utf8');
		expect(js).toMatch(/^['"]use client['"];/);
	}
	for (const path of ['react/dist/index.js', 'web/dist/index.js']) {
		const js = await readFile(new URL(`../../packages/${path}`, import.meta.url), 'utf8');
		expect(js).not.toMatch(/^['"]use client['"];/);
	}
});

test('keeps the static provider out of the default React entry', async () => {
	const renderer = await import('@cordkit/react');
	const markup = await import('@cordkit/react/static');
	expect(Object.keys(markup)).toEqual(['DiscordStaticMarkupProvider']);
	expect(renderer).not.toHaveProperty('DiscordStaticMarkupProvider');
	expect(renderer).not.toHaveProperty('DiscordStaticProvider');
	const entry = await readFile(
		new URL('../../packages/react/dist/index.js', import.meta.url),
		'utf8',
	);
	expect(entry).not.toContain('./static.js');
});
