import { expect, test } from 'bun:test';
import {
	createTranscript,
	type DiscordMessageSource,
	generateFromApiMessages,
	generateFromMessages,
} from '@cordkit/transcripts';
import { type APIMessage, EmbedType, MessageFlags, MessageType } from 'discord-api-types/v10';

const channel = { id: '42', name: 'ticket', topic: 'Test topic' };
const options = { returnType: 'string', language: 'en', timeZone: 'Europe/Warsaw' } as const;
function raw(id: string, patch: Partial<APIMessage> = {}): APIMessage {
	return {
		id,
		channel_id: '42',
		author: { id: '10', username: 'maja', global_name: 'Maja', discriminator: '0', avatar: null },
		content: `API body ${id}`,
		timestamp: '2026-03-15T23:10:05Z',
		edited_timestamp: null,
		mentions: [],
		mention_roles: [],
		attachments: [],
		embeds: [],
		pinned: false,
		type: MessageType.Default,
		tts: false,
		mention_everyone: false,
		...patch,
	};
}
function row(id: string, patch: Partial<DiscordMessageSource> = {}): DiscordMessageSource {
	return {
		id,
		content: `Row ${id}`,
		createdTimestamp: Number(id) * 1000,
		author: { username: 'Maja' },
		...patch,
	};
}
function body(html: string) {
	return html.slice(html.indexOf('<body'), html.indexOf('</main>'));
}

test('raw API exports respect flags, time zone, hidden embeds and reply boundaries', async () => {
	const html = body(
		await generateFromApiMessages(
			[
				raw('1', { flags: MessageFlags.Ephemeral }),
				raw('2', {
					flags: MessageFlags.SuppressEmbeds,
					embeds: [{ title: 'Hidden embed <@456>' }],
				}),
				raw('3', {
					type: MessageType.Reply,
					message_reference: { channel_id: '42', message_id: '1' },
					referenced_message: raw('1'),
				}),
				raw('4', {
					type: MessageType.Reply,
					message_reference: { channel_id: '42', message_id: '9' },
					referenced_message: null,
				}),
				raw('5', {
					type: MessageType.Reply,
					message_reference: { channel_id: '42', message_id: '2' },
					edited_timestamp: '2026-03-15T23:13:05Z',
				}),
			],
			channel,
			{
				...options,
				hour12: false,
				showSeconds: true,
				showTopic: false,
				callbacks: {
					resolveUser: () => {
						throw new Error('Hidden mention resolved');
					},
				},
			},
		),
	);
	for (const text of ['API body 1', 'Hidden embed', 'Test topic', 'href="#msg-1"'])
		expect(html.includes(text)).toBe(false);
	for (const text of [
		'00:10:05',
		'data-day="2026-03-16"',
		'Original message outside this archive',
		'Original message was deleted',
		'href="#msg-2"',
		'zdc-edited-label',
	])
		expect(html.includes(text)).toBe(true);
	await expect(generateFromApiMessages([raw('1', { channel_id: '99' })], channel)).rejects.toThrow(
		'another channel',
	);
	await expect(generateFromApiMessages([raw('1', { timestamp: 'bad' })], channel)).rejects.toThrow(
		'timestamp',
	);
});

test('maps poll answers by ID, finalized results, custom emoji and reactions', async () => {
	const emoji = { id: '456', name: 'green', animated: true };
	const message = raw('1', {
		poll: {
			question: { text: 'Launch?' },
			allow_multiselect: false,
			layout_type: 1,
			expiry: null,
			answers: [
				{ answer_id: 5, poll_media: { text: 'Yes', emoji } },
				{ answer_id: 2, poll_media: { text: 'No' } },
			],
			results: {
				is_finalized: true,
				answer_counts: [
					{ id: 2, count: 0, me_voted: false },
					{ id: 5, count: 7, me_voted: true },
				],
			},
		},
		reactions: [
			{
				emoji,
				me: true,
				count: 1,
				me_burst: false,
				count_details: { normal: 1, burst: 0 },
				burst_colors: [],
			},
		],
		embeds: [
			{ title: 'Summary', footer: { text: 'Author', icon_url: 'https://example.org/icon.png' } },
		],
	});
	const html = body(await generateFromApiMessages([message], channel, options));
	expect(html.includes('Select one answer')).toBe(false);
	for (const text of [
		'Poll ended',
		'zdc-poll-answer-selected',
		'7 (100%)',
		'emojis/456.gif',
		'zdc-reaction-active',
		'https://example.org/icon.png',
	])
		expect(html.includes(text)).toBe(true);
	const hidden = body(
		await generateFromApiMessages([message], channel, {
			...options,
			showReactions: false,
			showEmbeds: false,
		}),
	);
	expect(hidden.includes('zdc-reaction')).toBe(false);
	expect(hidden.includes('Summary')).toBe(false);
});

test('removing an attachment also removes its CDN URLs and proxy in V2 and classic embeds', async () => {
	const url = 'https://cdn.discordapp.com/private.png';
	const source = row('1', {
		attachments: [{ url, name: 'private.png', size: 80, contentType: 'image/png' }],
		components: [{ type: 12, items: [{ media: { url } }] }],
		embeds: [
			{ image: { url, proxyURL: 'https://example.org/proxy.png' } },
			{ type: 'gifv', video: { url } },
		],
	});
	for (const replacement of [null, 'https://example.org/new.png']) {
		const html = body(
			await generateFromMessages([source], channel, {
				...options,
				callbacks: { resolveImageSrc: () => replacement },
			}),
		);
		expect(html.includes(url)).toBe(false);
		expect(html.includes('proxy.png')).toBe(false);
		if (replacement) expect(html.split(replacement).length - 1).toBe(3);
	}
});

test('bot and system exclusions apply before pagination limits and within supplied threads', async () => {
	const bot = { username: 'Automaton', bot: true };
	const data = [
		row('4', { author: bot }),
		row('3', { type: MessageType.StageStart }),
		row('2', {
			thread: {
				name: 'Help',
				messageCount: 3,
				messages: [row('9', { author: bot }), row('8', { type: MessageType.UserJoin }), row('7')],
			},
		}),
		row('1'),
	];
	const sizes: number[] = [];
	const html = body(
		await createTranscript(
			{
				...channel,
				messages: {
					async fetch({ before, limit }) {
						sizes.push(limit);
						return data
							.filter((item) => !before || Number(item.id) < Number(before))
							.slice(0, limit);
					},
				},
			},
			{ ...options, limit: 2, includeBots: false, includeSystemMessages: false },
		),
	);
	expect(sizes).toEqual([2, 100]);
	for (const id of [1, 2, 7]) expect(html.includes(`Row ${id}`)).toBe(true);
	for (const id of [3, 4, 8, 9]) expect(html.includes(`Row ${id}`)).toBe(false);
});

test('system events, missing thread pages and ephemeral previews are distinguished', async () => {
	const issues: string[] = [];
	const html = body(
		await generateFromMessages(
			[
				row('1', { type: MessageType.ChannelNameChange }),
				row('2', { type: 999 }),
				row('3', {
					thread: {
						name: 'A',
						messageCount: 3,
						messages: [row('4', { type: MessageType.StageEnd })],
					},
				}),
				row('5', {
					thread: {
						name: 'B',
						messageCount: 1,
						preview: row('6', { flags: { bitfield: MessageFlags.Ephemeral } }),
					},
				}),
			],
			channel,
			{ ...options, language: 'pl', onThreadIssue: (i) => issues.push(i.status) },
		),
	);
	expect(issues).toEqual(['partial']);
	for (const text of [
		'zmienia nazwę kanału',
		'kończy scenę',
		'Wyświetlono część historii wątku',
		'Row 2',
	])
		expect(html.includes(text)).toBe(true);
	expect(html.includes('Row 6')).toBe(false);
	expect(html.includes('zdc-system-join')).toBe(false);
	const starter = row('1', { hasThread: true });
	await expect(
		generateFromMessages([starter], channel, { ...options, strictThreads: true, threadLimit: 1 }),
	).rejects.toThrow('unavailable');
	await generateFromMessages([starter], channel, {
		...options,
		threadLimit: 1,
		onThreadIssue: (i) => issues.push(i.status),
	});
	expect(issues).toEqual(['partial', 'unavailable']);
});

test('grouping honors midnight in channel and thread and can be disabled', async () => {
	const a = row('10', { createdTimestamp: Date.parse('2026-04-04T21:59:00Z') });
	const b = row('11', {
		createdTimestamp: a.createdTimestamp + 60000,
		editedTimestamp: a.createdTimestamp + 70000,
	});
	const c = row('12', { createdTimestamp: b.createdTimestamp + 1000 });
	const html = body(
		await generateFromMessages(
			[row('1', { thread: { name: 'Test', messageCount: 3, messages: [a, b, c] } })],
			channel,
			options,
		),
	);
	expect(html.split('archive-message-grouped').length - 1).toBe(1);
	expect(html.includes('zdc-edited-label')).toBe(true);
	const flat = body(
		await generateFromMessages([a, b, c], channel, { ...options, groupWindowMs: 0 }),
	);
	expect(flat.includes('archive-message-grouped')).toBe(false);
	await expect(generateFromMessages([], channel, { groupWindowMs: -1 })).rejects.toThrow(
		'grouping',
	);
	await expect(generateFromMessages([], channel, { before: '2', after: '20' })).rejects.toThrow(
		'range',
	);
});

test('reads saved thread messages only for matching Discord starters and applies the same filters', async () => {
	const root = raw('10', { flags: MessageFlags.HasThread });
	const reply = raw('11', {
		channel_id: '10',
		content: 'Archived reply',
		edited_timestamp: '2026-03-16T00:00:00Z',
	});
	const hidden = raw('12', { channel_id: '10', flags: MessageFlags.Ephemeral });
	const html = body(
		await generateFromApiMessages([root], channel, {
			...options,
			language: 'pl',
			threadMessages: new Map([['10', [reply, hidden]]]),
		}),
	);
	expect(html.includes('Archived reply')).toBe(true);
	expect(html.includes('(edytowano)')).toBe(true);
	expect(html.includes('API body 12')).toBe(false);
	await expect(
		generateFromApiMessages([root], channel, {
			...options,
			threadMessages: new Map([['10', [raw('13')]]]),
		}),
	).rejects.toThrow('another channel');
});

test('hides omitted filenames, proxy URLs, and ID-based media in replies and embeds', async () => {
	const url = 'https://cdn.discordapp.com/attachments/42/13/secret.png';
	const proxy = 'https://media.discordapp.net/attachments/42/13/secret.png';
	const message = raw('1', {
		content: '',
		attachments: [
			{
				id: '13',
				filename: 'secret.png',
				size: 30,
				url,
				proxy_url: proxy,
				content_type: 'image/png',
			},
		],
		components: [
			{
				type: 12,
				items: [
					{ media: { url: proxy } },
					{ media: { url: 'https://example.org/another.png', attachment_id: '13' } },
				],
			},
		],
		embeds: [
			{ image: { url: proxy } },
			{ thumbnail: { url: 'https://example.org/thumb.png', proxy_url: proxy } },
		],
	});
	const reply = raw('2', {
		type: MessageType.Reply,
		message_reference: { channel_id: '42', message_id: '1' },
	});
	let calls = 0;
	const html = await generateFromApiMessages([message, reply], channel, {
		...options,
		callbacks: {
			resolveImageSrc: () => {
				calls++;
				return null;
			},
		},
	});
	expect(calls).toBe(1);
	for (const hidden of ['secret.png', 'another.png', 'thumb.png', 'Unsupported component'])
		expect(html.includes(hidden)).toBe(false);
	expect(body(html).includes('href="#msg-1"')).toBe(true);
});

test('attachment links preserve both the button and image and respect resolver decisions', async () => {
	const url = 'https://cdn.discordapp.com/report.png';
	const source = row('1', {
		attachments: [{ url, name: 'report.png', size: 30, contentType: 'image/png' }],
		components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Open report', url }] }],
	});
	for (const result of [undefined, 'https://example.org/replacement.png', null]) {
		const html = body(
			await generateFromMessages([source], channel, {
				...options,
				callbacks: { resolveImageSrc: () => result },
			}),
		);
		expect(html.includes('Unsupported component')).toBe(false);
		expect(html.includes('Open report')).toBe(true);
		if (result !== undefined) expect(html.includes(url)).toBe(false);
		expect(html.includes('zdc-gallery-image')).toBe(result !== null);
		if (result !== null) expect(html.includes(`href="${result ?? url}"`)).toBe(true);
	}
});

test('renders Discord link component embeds and inline audio, with the same suppression policy', async () => {
	const embeds: APIMessage['embeds'] = [
		{
			type: EmbedType.Components,
			components: [
				{
					type: 17,
					components: [
						{ type: 10, content: '**Release notes** <@10>' },
						{
							type: 1,
							components: [
								{ type: 2, style: 5, label: 'Details', url: 'https://example.org/release' },
							],
						},
					],
				},
			],
		},
		{
			type: EmbedType.Audio,
			title: 'Demo recording',
			audio: {
				url: 'https://example.org/track.ogg',
				proxy_url: 'https://media.discordapp.net/proxy.ogg',
			},
		},
	];
	const message = raw('20', { embeds });
	const html = body(await generateFromApiMessages([message], channel, options));
	for (const text of [
		'archive-component-embed',
		'<strong>Release notes</strong>',
		'href="https://example.org/release"',
		'@Maja',
		'zdc-voice-message',
		'https://media.discordapp.net/proxy.ogg',
	])
		expect(html.includes(text)).toBe(true);
	const omitted = await generateFromApiMessages([message], channel, {
		...options,
		showEmbeds: false,
	});
	expect(omitted.includes('Release notes')).toBe(false);
	expect(omitted.includes('proxy.ogg')).toBe(false);
	const hidden = await generateFromApiMessages(
		[{ ...message, flags: MessageFlags.SuppressEmbeds }],
		channel,
		options,
	);
	expect(hidden.includes('Release notes')).toBe(false);
	const sdk = body(
		await generateFromMessages(
			[
				row('1', {
					embeds: [
						{
							data: { type: 'components' },
							components: [{ toJSON: () => embeds[0]?.components?.[0] }],
						},
					],
				}),
			],
			channel,
			options,
		),
	);
	expect(sdk.includes('Release notes')).toBe(true);
});

test('poll result events show a localized outcome and preserve the original message link', async () => {
	const fields = [
		{ name: 'poll_question_text', value: 'Który dzień?' },
		{ name: 'victor_answer_votes', value: '3' },
		{ name: 'total_votes', value: '5' },
		{ name: 'victor_answer_id', value: '9' },
		{ name: 'victor_answer_text', value: 'Piątek <test>' },
	];
	const result = raw('2', {
		content: '',
		type: MessageType.PollResult,
		message_reference: { channel_id: '42', message_id: '1' },
		embeds: [{ type: EmbedType.PollResult, fields }],
	});
	const html = body(
		await generateFromApiMessages([raw('1'), result], channel, { ...options, language: 'pl' }),
	);
	for (const label of [
		'href="#msg-1"',
		'Ankieta zakończona',
		'Który dzień?',
		'Piątek &lt;test&gt;',
		'3 głosy (60%)',
		'Łącznie: 5 głosów',
	])
		expect(html.includes(label)).toBe(true);
	for (const { name } of fields) expect(html.includes(name)).toBe(false);
	const hidden = body(
		await generateFromApiMessages([result], channel, { ...options, showEmbeds: false }),
	);
	expect(hidden.includes('Piątek')).toBe(false);
});

test('incomplete poll results never invent winners or expose internal fields', async () => {
	const html = body(
		await generateFromMessages(
			[
				row('1', {
					embeds: [
						{ data: { type: EmbedType.PollResult }, fields: [{ name: 'total_votes', value: '0' }] },
					],
				}),
				row('2', {
					type: MessageType.PollResult,
					embeds: [
						{
							fields: [
								{ name: 'total_votes', value: '4' },
								{ name: 'victor_answer_votes', value: 'NaN' },
							],
						},
					],
				}),
				row('3', {
					embeds: [{ fields: [{ name: 'poll_question_text', value: 'Ordinary field' }] }],
				}),
			],
			channel,
			options,
		),
	);
	expect(html.match(/archive-poll-result/g)).toHaveLength(2);
	for (const label of ['Total: 0 votes', 'Total: 4 votes', 'poll_question_text', 'Ordinary field'])
		expect(html.includes(label)).toBe(true);
	for (const label of ['Winning answer', 'NaN', 'total_votes', 'victor_answer_votes'])
		expect(html.includes(label)).toBe(false);
});
