import { expect, test } from 'bun:test';
import {
	generateFromMessages,
	renderTicketTranscript,
	streamChannelTranscript,
	streamTranscript,
} from '@cordkit/transcripts';

const channel = { id: '123456789012345678', name: 'secret-channel', topic: 'secret-topic' };
function row(i: number) {
	return {
		id: String(i),
		createdTimestamp: 1700000000000 + i,
		author: {
			username: 'privateAlice',
			id: '777777777777777777',
			displayAvatarURL: () => 'https://secret.test/avatar',
		},
		content:
			'Hello privateAlice <@777777777777777777> Case.[42] https://secret.test/path a@secret.test',
		embeds: [{ title: 'secret-title' }],
	};
}
async function collect(stream: AsyncIterable<string>) {
	let output = '';
	for await (const chunk of stream) output += chunk;
	return output;
}
test('anonymous exports replace the entire record before resolving rich content', async () => {
	const result = await generateFromMessages([row(1), row(2)], channel, {
		anonymize: true,
		filename: 'secret.html',
		callbacks: {
			resolveMember() {
				throw Error('resolver called');
			},
		},
	});
	expect(result.name).toBe('transcript.html');
	const text = result.attachment.toString();
	expect(text).toContain('User 1');
	expect(text).not.toContain('User 2');
	expect(text).not.toMatch(/secret|Hello|privateAlice|777777777777777777|123456789012345678/i);
	const raw = await renderTicketTranscript(
		{
			channel: 'secret',
			id: 'secret',
			subject: 'secret',
			entries: [
				{
					kind: 'message',
					id: 'secret',
					author: 'secret',
					body: 'secret',
					timestamp: 'secret',
					profile: { username: 'secret' },
				},
			],
		},
		{ anonymize: true, favicon: 'https://secret.test' },
	);
	expect(raw).not.toContain('secret');
	const visible = await collect(
		streamTranscript([row(1), row(2), { ...row(3), author: { username: 'Bob' } }], channel, {
			anonymize: { keepText: true, redact: ['case.[42]'] },
			batchSize: 1,
		}),
	);
	expect(visible).toContain('Hello');
	expect(visible).not.toMatch(/privateAlice|secret|Case|777777777777777777|123456789012345678/);
	expect(visible).toContain('User 2');
	expect(visible).not.toContain('User 3');
});
test('stream reads lazily, filters, emits one day across chunks and closes valid HTML', async () => {
	let reads = 0;
	async function* rows() {
		for (let i = 1; i <= 5; i++) {
			reads++;
			yield { ...row(i), flags: { bitfield: i === 2 ? 64 : 0 } };
		}
	}
	const stream = streamTranscript(rows(), channel, {
		batchSize: 2,
		search: true,
		filter: (r) => r.id !== '4',
	});
	expect((await stream.next()).value).toContain('<!doctype html>');
	expect(reads).toBe(0);
	const first = String((await stream.next()).value);
	expect(reads).toBe(3);
	const html = first + (await collect(stream));
	expect(html.match(/id="msg-\d+"/g)).toEqual(['id="msg-1"', 'id="msg-3"', 'id="msg-5"']);
	expect(html.match(/November 14, 2023<\//g)?.length).toBe(1);
	expect(html.trim().endsWith('</html>')).toBe(true);
});
test('stream stops on cancellation and rejects invalid order and batch sizes', async () => {
	const controller = new AbortController();
	const stream = streamTranscript([row(1)], channel, { signal: controller.signal });
	await stream.next();
	controller.abort();
	await expect(stream.next()).rejects.toThrow();
	await expect(collect(streamTranscript([row(2), row(1)], channel))).rejects.toThrow(
		'chronological',
	);
	await expect(collect(streamTranscript([], channel, { batchSize: 0 }))).rejects.toThrow(
		'batchSize',
	);
});
test('channel pagination moves forward and respects the exclusive upper bound', async () => {
	const cursors: string[] = [];
	const html = await collect(
		streamChannelTranscript(
			{
				...channel,
				messages: {
					async fetch({ after = '0', cache }) {
						expect(cache).toBe(false);
						cursors.push(after);
						return Array.from({ length: 100 }, (_, i) => row(Number(after) + 100 - i));
					},
				},
			},
			{ before: '104', batchSize: 33, anonymize: true },
		),
	);
	expect(cursors).toEqual(['0', '100']);
	expect(html).toContain('id="msg-m103"');
	expect(html).not.toContain('id="msg-m104"');
});
