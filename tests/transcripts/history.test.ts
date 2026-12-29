import { expect, test } from 'bun:test';
import { type DiscordMessageSource, generateFromMessages } from '@cordkit/transcripts';

const root = {
	id: '1',
	author: { id: '10', username: 'alpha' },
	createdTimestamp: 1000,
	content: 'start',
	hasThread: true,
};
const reply = {
	...root,
	hasThread: false,
	id: '3',
	createdTimestamp: 3000,
	content: 'thread body',
};
const channel = { id: '123', name: 'test' };
const thread = { name: 'Discussion', parentId: channel.id, messageCount: 3 };
const options = { returnType: 'string', search: true } as const;

test('reads opt-in manager history, handles class getters and caches members by ID', async () => {
	let calls = 0;
	const manager = {
		async fetch({ limit }: { limit: number }) {
			calls++;
			expect(limit).toBe(1);
			return new Map([[reply.id, reply]]);
		},
	};
	const message = { ...root, thread: { ...thread, messages: manager } };
	const plain = await generateFromMessages([message], channel, options);
	expect(plain).toContain('Thread history was not fetched');
	expect(calls).toBe(0);
	let lookups = 0;
	const html = await generateFromMessages([message], channel, {
		...options,
		threadLimit: 1,
		callbacks: {
			resolveMember: () => {
				lookups++;
				return { displayName: 'Member One', displayHexColor: '#123456' };
			},
		},
	});
	expect(lookups).toBe(1);
	expect(calls).toBe(1);
	expect(html).toContain('Member One');
	expect(html).toContain('thread body');
	expect(html).toContain('Showing part');
});

test('rejects unrelated channels and retains transcript on unavailable threads', async () => {
	for (const fetch of [
		async () => ({ ...thread, parentId: 'wrong', messages: { fetch: async () => [reply] } }),
		async () => {
			throw new Error('403');
		},
	]) {
		const html = await generateFromMessages(
			[root],
			{ ...channel, client: { channels: { fetch } } },
			{ ...options, threadLimit: 5 },
		);
		expect(html).toContain('Thread history unavailable');
		expect(html).not.toContain('thread body');
		expect(html).toContain('start');
	}
});

test('applies filters, time ranges, ID boundaries and visibility before making previews', async () => {
	const secret = { ...reply, content: 'excluded-secret' };
	const msg = {
		...root,
		messageSnapshots: [secret],
		thread: {
			...thread,
			preview: secret,
			messages: [
				secret,
				{ ...secret, id: '5', flags: { bitfield: 64 } },
				{ ...secret, id: '6', createdTimestamp: 6000 },
				{ ...secret, id: '9' },
				{ ...reply, id: '4', reference: { messageId: '3' } },
			],
		},
	};
	const html = await generateFromMessages([msg], channel, {
		...options,
		until: new Date(5000),
		before: '8',
		filter: (m) => m.id !== '3',
	});
	expect(html).not.toContain('excluded-secret');
	expect(html).not.toContain('href="#msg-3"');
	expect(html).toContain('thread body');
});

test('aborts during optional fetch and rejects invalid caps', async () => {
	const ctrl = new AbortController();
	const message = {
		...root,
		thread: {
			...thread,
			messages: {
				fetch: async () => {
					ctrl.abort();
					return [reply];
				},
			},
		},
	};
	await expect(
		generateFromMessages([message], channel, { threadLimit: 2, signal: ctrl.signal }),
	).rejects.toThrow();
	await expect(generateFromMessages([message], channel, { threadLimit: -2 })).rejects.toThrow(
		RangeError,
	);
});

test('sanitizes filenames and rejects injected URLs, HTML and invalid budgets', async () => {
	const attack = '</script><script>window.pwned=1</script>';
	const msg = {
		...root,
		content: attack,
		author: { username: attack },
		embeds: [
			{
				title: attack,
				url: 'javascript:alert(1)',
				author: { name: attack, url: 'data:text/html,alert(2)' },
			},
		],
	};
	const { name, attachment } = await generateFromMessages([msg], channel, {
		filename: '../unsafe\\test.html',
		profiles: true,
		search: true,
	});
	expect(name).not.toMatch(/[\\/]/);
	const html = attachment.toString();
	expect(html).not.toContain(attack);
	expect(html).not.toContain('href="javascript:');
	expect(html).not.toContain('href="data:text/html');
	await expect(
		generateFromMessages([root], channel, { saveImages: { totalBytes: NaN } }),
	).rejects.toThrow(RangeError);
});

test('paginates uncached threads and retains fetched rows after a later error', async () => {
	const rows: DiscordMessageSource[] = Array.from({ length: 100 }, (_, i) => ({
		...reply,
		id: String(1000 + i),
	}));
	const fetch = async () => ({
		...thread,
		messages: {
			fetch: async ({ before }: { before?: string }) => {
				if (before) throw new Error('network');
				return rows;
			},
		},
	});
	const html = await generateFromMessages(
		[root],
		{ ...channel, client: { channels: { fetch } } },
		{ ...options, threadLimit: 101 },
	);
	expect(html).toContain('Showing part');
	expect(html).toContain('data-zdc-message-id="1000"');
});

test('reports incomplete reads but does not count filtered bots against the reply limit', async () => {
	const bot = { ...reply, id: '4', author: { username: 'system', bot: true } };
	const issues: string[] = [];
	const report = {
		...options,
		includeBots: false,
		onThreadIssue: ({ status }: { status: string }) => issues.push(status),
	};
	const incomplete = {
		...root,
		thread: { ...thread, messageCount: 5, messages: { fetch: async () => [reply] } },
	};
	const missing = await generateFromMessages([incomplete], channel, { ...report, threadLimit: 10 });
	expect(missing.includes('Showing part')).toBe(true);
	for (const messages of [
		[reply, bot],
		{ fetch: async ({ before }: { before?: string }) => (before ? [reply] : [bot]) },
	]) {
		const html = await generateFromMessages(
			[{ ...root, thread: { ...thread, messageCount: 2, messages } }],
			channel,
			{ ...report, threadLimit: 1 },
		);
		expect(html.includes('Showing part')).toBe(false);
		expect(html.includes('thread body')).toBe(true);
	}
	expect(issues).toEqual(['partial']);
});
