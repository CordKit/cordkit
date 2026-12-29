import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
	createTranscript,
	embedTranscriptAssets,
	generateFromApiMessages,
	generateFromMessages,
	packageTranscript,
	renderTicketTranscript,
} from '@cordkit/transcripts';

const message = {
	id: '1',
	author: { username: 'Example' },
	createdTimestamp: 12345,
	content: '\x60\x60\x60python\nprint(42)\n\x60\x60\x60',
};
const channel = { id: '42', name: 'ticket', messages: { fetch: async () => [message] } };
const imported = await generateFromApiMessages(
	[
		{
			id: '1',
			channel_id: '42',
			timestamp: '2026-01-02T03:04:05Z',
			author: { id: '2', username: 'Example' },
			content: 'API export',
			mentions: [],
			embeds: [],
			attachments: [],
			type: 0,
		},
	],
	channel,
	{ returnType: 'string' },
);
assert(imported.includes('API export'));
const file = await createTranscript(channel);
assert(Buffer.isBuffer(file.attachment));
assert.match(file.attachment.toString(), /hljs-/);
const buffer = await generateFromMessages([message], channel, { returnType: 'buffer' });
assert(Buffer.isBuffer(buffer));
const html = await generateFromMessages([message], channel, { returnType: 'string' });
assert(html.includes('zdc-message'));
assert((await embedTranscriptAssets(html, { saveMedia: true })).includes('zdc-message'));
const doc = await renderTicketTranscript({
	channel: 'ticket',
	subject: 'Question',
	entries: [],
	id: '42',
});
assert(doc.includes('<style>'));
const pkg = JSON.parse(await readFile('./node_modules/@cordkit/transcripts/package.json', 'utf8'));
assert(!JSON.stringify(pkg).includes('workspace:'));
for (const name of ['core', 'react']) {
	const local = JSON.parse(await readFile(`./node_modules/@cordkit/${name}/package.json`, 'utf8'));
	assert.equal(pkg.dependencies[local.name], `^${local.version}`);
}
const renderer = await import('@cordkit/react');
assert(!('DiscordStaticMarkupProvider' in renderer));
assert(!('DiscordStaticProvider' in renderer));
const { DiscordStaticMarkupProvider } = await import('@cordkit/react/static');
const { createElement: h } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const card = h(renderer.DiscordThreadCard, { name: 'Thread' }, 'Hidden thread content');
assert.doesNotMatch(renderToStaticMarkup(card), /Hidden thread content/);
assert.match(
	renderToStaticMarkup(h(DiscordStaticMarkupProvider, null, card)),
	/Hidden thread content/,
);
assert.match(
	await readFile(new URL(import.meta.resolve('@cordkit/react/styles.css')), 'utf8'),
	/\.zdc-poll/,
);
assert.throws(() => import.meta.resolve('sharp'));
assert.throws(() => import.meta.resolve('@aws-sdk/client-s3'));
const archive = await packageTranscript(doc, { mode: 'archive' });
assert.equal(archive.buffer.toString('ascii', 0, 2), 'PK');
assert.equal(
	typeof (await import('@cordkit/transcripts/compression/ffmpeg')).ffmpegCompression,
	'function',
);
assert.equal(typeof (await import('@cordkit/transcripts/storage/local')).localStorage, 'function');
console.log('Packed ESM consumer OK', process.versions.bun ?? process.version);
