import { expect, test } from 'bun:test';
import { textDisplay } from '@cordkit/core';
import {
	createTranscript,
	type DiscordMessageSource,
	generateFromMessages,
} from '@cordkit/transcripts';

const channel = { id: '42', name: 'ticket' };
function message(id: number) {
	return {
		id: String(id),
		author: { username: 'Maja' },
		createdTimestamp: id * 1000,
		content: `sample-${id}.`,
	};
}

test('paginates newest first and emits filtered results oldest first', async () => {
	const pages: number[] = [];
	const history = Array.from({ length: 105 }, (_, i) => message(105 - i));
	const file = await createTranscript(
		{
			...channel,
			messages: {
				async fetch({ limit, before }) {
					pages.push(limit);
					return history
						.filter((item) => !before || Number(item.id) < Number(before))
						.slice(0, limit);
				},
			},
		},
		{
			limit: 103,
			filename: 'test.html',
			filter: (entry) => entry.id !== '4',
			footerText: 'total={number}',
		},
	);
	expect(pages).toEqual([100, 3]);
	expect(file.name).toBe('test.html');
	const html = file.attachment.toString();
	expect(html).toContain('total=102');
	expect(html).not.toContain('sample-4.');
	expect(html).not.toContain('sample-2.');
	expect(html.indexOf('sample-3.')).toBeLessThan(html.indexOf('sample-105.'));
});

test('renders rich messages, resolves mentions and links replies by ID', async () => {
	const items: DiscordMessageSource[] = [
		message(1),
		{
			...message(2),
			content: 'Hello <@123> <@&456> <#789> **world**',
			reference: { messageId: '1' },
			components: [{ toJSON: () => textDisplay('Components V2') }],
			embeds: [{ title: 'Example embed', fields: [{ name: 'Owner', value: 'Maja' }] }],
			reactions: { cache: [{ emoji: { name: '✅' }, count: 2 }] },
			poll: {
				question: { text: 'Vote?' },
				answers: [{ text: 'Yes', voteCount: 1 }],
				allowMultiselect: false,
			},
			thread: { name: 'Discussion', messageCount: 2 },
		},
	];
	const html = await generateFromMessages(items, channel, {
		returnType: 'string',
		theme: 'light',
		search: true,
		profiles: true,
		showParticipants: true,
		callbacks: {
			resolveUser: async () => 'Alice',
			resolveRole: () => 'Support',
			resolveChannel: () => 'help',
		},
	});
	for (const token of [
		'@Alice',
		'Participants',
		'@Support',
		'#help',
		'<strong>world</strong>',
		'href="#msg-1"',
		'Example embed',
		'Components V2',
		'data-archive-popover=',
		'✅',
		'Discussion',
		'Vote?',
		'data-theme="light"',
		'type="search"',
	])
		expect(html).toContain(token);
	expect(html).toMatch(/popovertarget="profile-1"/i);
});

test('filters by time, deduplicates messages and suppresses excluded reply links', async () => {
	const buffer = await generateFromMessages(
		[message(1), message(2), { ...message(2), reference: { messageId: '1' } }, message(3)],
		channel,
		{ returnType: 'buffer', from: new Date(2000), until: new Date(3000), poweredBy: false },
	);
	expect(buffer.toString()).toContain('Exported 1 message.');
	expect(buffer.toString()).not.toContain('href="#msg-1"');
});

test('rejects cancelled exports and handles disallowed image origins without fetching', async () => {
	await expect(
		generateFromMessages([], channel, { signal: AbortSignal.abort() }),
	).rejects.toThrow();
	const items = [
		{
			...message(1),
			attachments: [
				{
					url: 'https://example.org/image.png',
					name: 'image.png',
					size: 5,
					contentType: 'image/png',
				},
			],
		},
	];
	const errors: string[] = [];
	const html = await generateFromMessages(items, channel, {
		returnType: 'string',
		saveImages: { fallback: 'omit', onError: (url) => errors.push(url) },
	});
	expect(errors).toEqual(['https://example.org/image.png']);
	expect(html).toContain('src="data:,"');
});
test('uses Showcase markup across themes without duplicating attached media', async () => {
	const png = {
		name: 'shot.png',
		size: 500,
		url: 'https://cdn.discordapp.com/shot.png',
		contentType: 'image/png',
	};
	const items: DiscordMessageSource[] = [
		{ ...message(1), system: true, type: 8 },
		{
			...message(2),
			interaction: { user: { username: 'Maja' }, commandName: 'report' },
		},
		{
			...message(3),
			reference: { messageId: '2' },
			attachments: [
				png,
				{
					name: 'voice.ogg',
					size: 10,
					url: 'https://cdn.discordapp.com/voice.ogg',
					contentType: 'audio/ogg',
					duration: 8,
					waveform: 'EFA=',
				},
			],
		},
		{
			...message(4),
			messageSnapshots: [{ content: 'Forwarded **text**', createdTimestamp: 123 }],
			attachments: [png],
			components: [
				{
					type: 13,
					file: { url: 'attachment://shot.png' },
					name: 'shot.png',
					size: 500,
					spoiler: true,
				},
			],
		},
	];
	for (const theme of ['dark', 'ash', 'darker', 'onyx', 'light'] as const) {
		const html = await generateFromMessages(items, channel, {
			theme,
			returnType: 'string',
		});
		const body = html.slice(html.indexOf('<body'), html.indexOf('<script'));
		for (const token of [
			'zdc-system-boost',
			'zdc-reply-command',
			'zdc-reply-author',
			'href="#msg-2"',
			'zdc-forwarded',
			'zdc-voice-message',
			'zdc-voice-wave',
			'zdc-media-gallery-count-1',
			'zdc-file-details',
			'zdc-spoiler-overlay',
		])
			expect(body).toContain(token);
		expect(body.match(/class="zdc-voice-bar"/g)).toHaveLength(24);
		expect(body.match(/zdc-media-gallery-count-1/g)).toHaveLength(1);
		expect(body).toContain(`data-theme="${theme}"`);
	}
});

test('keeps ephemeral messages out of channel and thread history', async () => {
	const html = await generateFromMessages(
		[
			{ ...message(1), content: 'private channel payload', flags: { bitfield: 64 } },
			{
				...message(2),
				thread: {
					name: 'Investigation',
					messageCount: 1,
					messages: [
						{ ...message(3), content: 'private thread payload', flags: { bitfield: 64 } },
						{ ...message(4), content: 'public thread payload' },
					],
				},
			},
		],
		channel,
		{ returnType: 'string' },
	);
	expect(html).not.toContain('private channel payload');
	expect(html).not.toContain('private thread payload');
	expect(html).not.toContain('archive-feedback');
	expect(html).toContain('data-zdc-message-id="4"');
	expect(html).toContain('public thread payload');
});

test('resolves mentions in older embeds from authors elsewhere in the archive', async () => {
	const html = await generateFromMessages(
		[
			{ ...message(1), embeds: [{ description: 'Welcome <@123>' }] },
			{ ...message(2), author: { id: '123', username: 'alice', displayName: 'Alice Example' } },
		],
		channel,
		{ returnType: 'string', search: true },
	);
	expect(html).toContain('@Alice Example</button>');
	expect(html).not.toContain('@123</button>');
	expect(html).toContain('data-author="Alice Example"');
	expect(html).toContain('data-username="alice"');
	expect(html).toContain('data-author-id="123"');
});

test('keeps multiline emphasis and spoilers in channel topics', async () => {
	const html = await generateFromMessages(
		[],
		{ ...channel, topic: '*~~first~~\n\nsecond*\n||spoiler||' },
		{ returnType: 'string' },
	);
	expect(html).toContain('<em><s>first</s></em>');
	expect(html).toContain('<em>second</em>');
	expect(html).toContain('class="zdc-inline-spoiler"');
});

test('links days, counts replies and keeps one copy of a wide image in the viewer', async () => {
	const url = 'https://cdn.discordapp.com/banner.png';
	const html = await generateFromMessages(
		[
			{ ...message(1), thread: { name: 'Help', messageCount: 2 } },
			{
				...message(2),
				createdTimestamp: 86402000,
				attachments: [
					{
						name: 'banner.png',
						url,
						size: 200,
						width: 1000,
						height: 320,
						contentType: 'image/png',
					},
				],
			},
		],
		channel,
		{ returnType: 'string', search: true },
	);
	const body = html.slice(html.indexOf('<body'), html.indexOf('<script'));
	expect(body).toContain('href="#day-date-2"');
	expect(body).toContain('id="day-date-2"');
	expect(body).toContain('Replies · 2');
	expect(body).toContain('archive-media-list');
	expect(body.split(url)).toHaveLength(2);
	expect(html).toContain('viewer.showModal()');
});

test('renders rich embed parts, attachment references and dates in the archive timezone', async () => {
	const html = await generateFromMessages(
		[
			{
				...message(1),
				content: 'See https://example.com/a_b. <t:0:t> <t:0:R>',
				embeds: [
					{
						author: {
							name: 'Alice',
							iconURL: 'attachment://picture.png',
							url: 'https://example.com/author',
						},
						title: 'Title',
						url: 'https://example.com/title',
						description: 'first\nsecond',
						color: 0,
						fields: [{ name: '**Status**', value: 'OK', inline: true }],
						image: { url: 'attachment://picture.png' },
						thumbnail: { url: 'https://example.com/t.png' },
						footer: { text: 'Footer', iconURL: 'attachment://picture.png' },
						timestamp: '2024-02-22T14:34:00Z',
					},
					{ timestamp: 'invalid' },
					{ timestamp: '2024-02-22T14:35:00Z' },
				],
				attachments: [
					{
						name: 'picture.png',
						contentType: 'image/png',
						size: 120,
						url: 'https://example.com/p.png',
					},
				],
			},
		],
		channel,
		{
			returnType: 'string',
			language: 'pl',
			timeZone: 'Europe/Warsaw',
			archivedAt: new Date(60000),
		},
	);
	const body = html.slice(html.indexOf('<body'), html.indexOf('</main>'));
	expect(body).toContain('href="https://example.com/a_b"');
	expect(body).toContain('01:00');
	expect(body).toContain('1 minutę temu');
	expect(body).toContain('22.02.2024, 15:34');
	expect(body).toContain('22.02.2024, 15:35');
	expect(body).toContain('<strong>Status</strong>');
	expect(body).toContain('class="zdc-embed-thumbnail"');
	expect(body).toContain('class="zdc-embed-image"');
	expect(body.indexOf('zdc-embed-image')).toBeLessThan(body.indexOf('zdc-embed-footer'));
	expect(body).not.toContain('zdc-media-gallery');
	expect(body.match(/class="zdc-embed-footer"/g)).toHaveLength(2);
	expect(body).not.toContain('Invalid Date');
});

test('exports fenced code, text previews, stickers, custom emoji and reply snippets', async () => {
	const html = await generateFromMessages(
		[
			{
				...message(1),
				content: '## Test\n_Kursywa_ foo_bar_baz ||secret||\n```js\nconst id = 42;\n```',
				stickers: [
					{ id: '333', format: 1, name: 'Wave' },
					{ id: '334', format: 4, name: 'GIF' },
					{ id: '335', format: 3, name: 'Lottie' },
				],
			},
			{
				...message(2),
				content: '<a:ok:123456789012345678>',
				reference: { messageId: '1' },
				embeds: [{ description: '```json\n{"test":true}\n```' }],
				attachments: [
					{
						name: 'SPOILER_report.txt',
						size: 50,
						contentType: 'text/plain',
						url: 'https://cdn.discordapp.com/report.txt',
					},
				],
			},
		],
		channel,
		{ returnType: 'string', callbacks: { resolveTextPreview: () => '<script>alert(1)</script>' } },
	);
	const body = html.slice(html.indexOf('<body'), html.indexOf('</main>'));
	for (const value of [
		'<em>Kursywa</em>',
		'foo_bar_baz',
		'data-language="js"',
		'class="zdc-code-keyword">const</span>',
		'class="zdc-code-number">42</span>',
		'class="zdc-code-property">&quot;test&quot;</span>',
		'data-language="json"',
		'stickers/333.png',
		'stickers/334.gif',
		'stickers/335.json',
		'emojis/123456789012345678.gif',
		'zdc-file-preview',
		'zdc-spoiler-file',
		'&lt;script&gt;',
		'href="#msg-1"',
		'[spoiler]',
	])
		expect(body).toContain(value);
	expect(body).not.toContain('<script>alert');
});

test('shows silent delivery, application labels and role color on Polish profile triggers', async () => {
	const html = await generateFromMessages(
		[
			{
				...message(1),
				author: { id: '1', username: 'Example', bot: true },
				member: { displayName: 'ZombieBot', displayHexColor: '#3498db' },
				flags: { bitfield: 4096 },
			},
		],
		channel,
		{ language: 'pl', profiles: true, returnType: 'string' },
	);
	expect(html).toContain('aria-label="Cicha wiadomość"');
	expect(html).toContain('>APL.</span>');
	expect(html).toMatch(/class="zdc-author" style="color:#3498db">ZombieBot/i);
});

test('highlights explicit languages offline across messages, embeds and V2 without interpreting markup', async () => {
	const fence = (tag: string, source: string) => [`\`\`\`${tag}`, source, '```'].join('\n');
	const html = await generateFromMessages(
		[
			{ ...message(1), content: fence('PY', 'def example():\n    return 42') },
			{ ...message(2), embeds: [{ description: fence('sql', 'SELECT name FROM tickets;') }] },
			{ ...message(3), components: [textDisplay(fence('diff', '- before\n+ after'))] },
			{ ...message(4), content: fence('html', '<script>alert(1)</script>') },
			{ ...message(5), content: fence('not-a-language', '<b>plain</b>') },
			{ ...message(6), content: fence('', 'SELECT 42;') },
		],
		channel,
		{ returnType: 'string' },
	);
	const blocks = Array.from(
		html.matchAll(/<pre class="zdc-md-codeblock">([\s\S]*?)<\/pre>/g),
		(match) => match[1],
	);
	expect(blocks).toHaveLength(6);
	expect(blocks[0]).toContain('hljs-keyword');
	expect(blocks[1]).toContain('hljs-keyword');
	expect(blocks[2]).toContain('hljs-addition');
	expect(blocks[3]).toContain('hljs-tag');
	expect(html).not.toContain('<script>alert');
	expect(blocks[4]).toContain('&lt;b&gt;plain&lt;/b&gt;');
	expect(blocks[5]).toBe('<code>SELECT 42;</code>');
	expect(html).not.toContain('<script src=');
});

test('exports media scope radios and embeds video posters only for visible videos', async () => {
	const video = {
		name: 'movie.mp4',
		size: 1024,
		url: 'https://cdn.discordapp.com/movie.mp4',
		contentType: 'video/mp4',
	};
	const calls: string[] = [];
	const html = await generateFromMessages(
		[
			{
				...message(1),
				attachments: [
					video,
					{ ...video, url: `${video.url}?hidden`, name: 'SPOILER_hidden.mp4', spoiler: true },
					{ ...video, url: `${video.url}?large`, name: 'large.mp4' },
				],
			},
		],
		channel,
		{
			returnType: 'string',
			search: true,
			callbacks: {
				resolveVideoPoster: (attachment) => {
					calls.push(attachment.name ?? '');
					return attachment.name === 'large.mp4'
						? new Uint8Array(524289).fill(255)
						: Uint8Array.from([255, 216, 255, 217]);
				},
			},
		},
	);
	expect(calls).toEqual(['movie.mp4', 'large.mp4']);
	expect(html.match(/type="radio" name="archive-scope"/g)).toHaveLength(2);
	expect(html.match(/poster="data:image\/jpeg/g)).toHaveLength(1);
	expect(html).toContain('poster="data:image/jpeg;base64,/9j/2Q=="');
});
