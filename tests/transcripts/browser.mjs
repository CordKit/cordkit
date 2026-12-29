import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { resourceUsage } from 'node:process';
import {
	DiscordComponents,
	DiscordEmbed,
	DiscordEmbedDescription,
	DiscordMessage,
	DiscordMessages,
} from '@cordkit/react';
import { generateFromMessages, packageTranscript } from '@cordkit/transcripts';
import { chromium } from 'playwright';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { notifications } from '../../docs/src/examples/notifications.ts';

const channel = { id: '42', name: 'ticket-42', topic: '**Archive**\n||private||' };
function message(id, name = 'ZombieBot Test') {
	return {
		id: String(id),
		content: `Report ${id}`,
		createdTimestamp: 1700000000000 + id * 60000,
		author: { username: name, bot: name === 'ZombieBot', id: name === 'ZombieBot' ? '22' : '11' },
	};
}
const file = {
	url: 'https://cdn.discordapp.com/report.png',
	name: 'report.png',
	size: 45,
	contentType: 'image/png',
};
const embed = {
	title: 'Backwards compatibility for classic embeds',
	description:
		'The preview shell continues to support traditional rich embeds alongside Components V2.',
	color: 0x5865f2,
};
const rows = [
	{ ...message(7), content: '', components: notifications.components, embeds: [embed] },
	{
		...message(1),
		pinned: true,
		content: '**Issue** <@22>\n\x60\x60\x60js\nconst safe = 1;\n\x60\x60\x60',
		embeds: [
			{
				title: 'Diagnostics',
				description: 'Status',
				fields: [{ name: 'One', value: 'OK', inline: true }],
			},
		],
	},
	{
		...message(2),
		content: '',
		poll: {
			question: { text: 'Resolved?' },
			answers: [
				{ text: 'Yes', voteCount: 1 },
				{ text: 'No', voteCount: 0 },
			],
			allowMultiselect: false,
		},
	},
	{
		...message(3, 'ZombieBot'),
		reference: { messageId: '1' },
		thread: { name: 'Check', messageCount: 1, messages: [message(33)] },
	},
	{
		...message(4),
		attachments: [file, { ...file, url: `${file.url}?secret`, name: 'private.png', spoiler: true }],
	},
	{
		...message(5),
		components: [
			{
				type: 17,
				components: [
					{ type: 10, content: '**Fixed**' },
					{ type: 1, components: [{ type: 2, custom_id: 'save', style: 1, label: 'Save' }] },
				],
			},
		],
	},
	{
		...message(6),
		content: '</script><script>window.injected=true</script>',
		reactions: { cache: [{ emoji: { name: '💚' }, count: 1 }] },
	},
];
const options = { search: true, returnType: 'string', showParticipants: true, profiles: true };
const browser = await chromium.launch();
const errors = [];
async function open(width, javaScriptEnabled = true) {
	const page = await browser.newPage({
		viewport: { width, height: 800 },
		hasTouch: width === 360,
		javaScriptEnabled,
	});
	page.on('pageerror', (e) => errors.push(e.message));
	await page.route('**/*', (route) =>
		route.fulfill({
			contentType: 'image/png',
			body: Buffer.from(
				'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
				'base64',
			),
		}),
	);
	page.setDefaultTimeout(6500);
	return page;
}
async function check(width, theme, language) {
	const page = await open(width);
	try {
		await page.setContent(
			await generateFromMessages(rows, channel, { ...options, theme, language }),
		);
		const find = (s) => page.locator(s);
		const click = (s) => (width === 360 ? find(s).first().tap() : find(s).first().click());
		assert.equal(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth && !window.injected,
			),
			true,
		);
		assert.equal(await find('body').getAttribute('data-theme'), theme);
		await find('.zdc-poll-answer').first().scrollIntoViewIfNeeded();
		const b = await find('.zdc-poll-answer').first().boundingBox();
		if (width === 360) await page.touchscreen.tap(b.x + 12, b.y + 12);
		else await page.mouse.click(b.x + 12, b.y + 12);
		assert.equal(await find('.zdc-poll-answer').first().getAttribute('aria-disabled'), 'true');
		assert.equal(await find('button.zdc-button').first().getAttribute('aria-disabled'), 'true');
		if (width === 360)
			assert.equal(
				await find('#msg-2 .zdc-message-header')
					.first()
					.evaluate((h) => getComputedStyle(h).opacity),
				'0',
			);
		for (const key of ['topic', 'pins', 'threads', 'participants', 'files']) {
			await click(`.archive-${key} summary`);
			const panel = find(`.archive-${key} .archive-popover`);
			await panel.waitFor({ state: 'visible' });
			assert(
				await panel.evaluate((n) => {
					const b = n.getBoundingClientRect();
					return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
				}),
				key,
			);
			await page.keyboard.press('Escape');
			await panel.waitFor({ state: 'hidden' });
		}
		await click('.archive-participants summary');
		await click('.archive-participants [data-filter-author="22"]');
		const search = find('input[type=search]');
		assert.equal(await find('[data-author]:visible').count(), 1);
		await search.fill('');
		await click('#msg-7 .zdc-select-trigger');
		await find('[data-archive-popover]:popover-open').waitFor();
		await page.keyboard.press('Escape');
		await click('#msg-1 .zdc-author-trigger');
		await find('.profile-card:popover-open').waitFor();
		await page.keyboard.press('Escape');

		await search.fill('od:ZombieBot Test');
		assert.equal(await find('#msg-3').isVisible(), false);
		for (const [query, id] of [
			['from:"ZombieBot Test" has:embed is:pinned on:2023-11-14', 1],
			['has:poll from:ZombieBot Test', 2],
			['is:bot has:thread is:reply', 3],
			['has:image after:2023-11-13 before:2023-11-15', 4],
			['has:reaction', 6],
		]) {
			await search.fill(query);
			assert.deepEqual(
				await find('[data-author]:visible').evaluateAll((nodes) => nodes.map((node) => node.id)),
				[`msg-${id}`],
				query,
			);
		}
		await search.fill('before:2023-11-14');
		assert.equal(await find('[data-author]:visible').count(), 0);
		await search.fill('from:22');
		assert.equal(await find('[data-author]:visible').count(), 1);
		await click('.archive-pins summary');
		await click('.archive-pins a');
		assert.equal(await search.inputValue(), '');
		assert.equal(await page.evaluate(() => location.hash), '#msg-1');
		await click('.archive-threads summary');
		await click('[data-open-thread]');
		assert(await find('.zdc-thread-panel').isVisible());
		await click('.zdc-thread-panel-close');
		await click('.archive-files summary');
		await find('.media-thumb[data-type=spoiler]').waitFor();
		assert.equal(await find('.media-thumb[data-type=spoiler] img').count(), 0);
		await click('label:has(.archive-filter)');
		assert.equal(await find('[data-author]:visible').count(), 1);
		await page.keyboard.press('Escape');
		await click('img[data-zoom]');
		assert(await find('dialog[open]').isVisible());
		await page.keyboard.press('Escape');
		assert.equal(await find('dialog[open]').count(), 0);
		assert.deepEqual(errors, []);
	} finally {
		await page.close();
	}
}
async function compareShowcase() {
	const css = await readFile(new URL(import.meta.resolve('@cordkit/react/styles.css')), 'utf8');
	const page = await open(1440);
	const measure = () =>
		page.evaluate(() =>
			['.zdc-embed', '.zdc-embed-title', '.zdc-select-trigger', '.zdc-button'].map((selector) => {
				const el = document.querySelector(`#msg-7 ${selector}`);
				const { color, backgroundColor, fontSize, lineHeight, borderRadius } = getComputedStyle(el);
				return [
					selector,
					color,
					backgroundColor,
					fontSize,
					lineHeight,
					borderRadius,
					el.offsetWidth,
					el.offsetHeight,
				];
			}),
		);
	for (const theme of ['dark', 'ash', 'darker', 'onyx', 'light']) {
		const markup = renderToStaticMarkup(
			h(
				DiscordMessages,
				{ theme },
				h(
					DiscordMessage,
					{ id: 'msg-7', author: 'ZombieBot Test' },
					h(
						DiscordEmbed,
						{ color: embed.color, embedTitle: embed.title },
						h(DiscordEmbedDescription, null, embed.description),
					),
					h(DiscordComponents, { components: notifications.components, theme }),
				),
			),
		);
		await page.setContent(`<!doctype html><style>${css}</style>${markup}`);
		const reference = await measure();
		await page.setContent(await generateFromMessages(rows, channel, { ...options, theme }));
		assert.deepEqual(await measure(), reference);
	}
	await page.close();
}
async function benchmark(size) {
	const page = await open(1440);
	const start = performance.now();
	const html = await generateFromMessages(
		Array.from({ length: size }, (_, i) => message(i + 1, i % 3 ? 'ZombieBot' : 'ZombieBot Test')),
		channel,
		{ returnType: 'string', search: true },
	);
	const exportMs = Math.round(performance.now() - start);
	const peakMiB = Math.round(resourceUsage().maxRSS / 1024);
	await page.setContent(html, { timeout: 60000 });
	const searchMs = await page.evaluate(async () => {
		const input = document.querySelector('input[type=search]');
		const start = performance.now();
		input.value = 'from:22';
		input.dispatchEvent(new Event('input'));
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		return Math.round(performance.now() - start);
	});
	assert.equal(
		await page.locator('[data-author]:not([hidden])').count(),
		Math.floor((size * 2) / 3),
	);
	console.log({ size, exportMs, peakMiB, bytes: Buffer.byteLength(html), searchMs });
	await page.close();
}
try {
	if (process.argv.includes('--bench')) {
		for (const size of [100, 1000, 10000]) await benchmark(size);
	} else {
		await compareShowcase();
		const embeds = await open(360);
		try {
			const exported = await generateFromMessages(
				[
					{
						...message(1),
						embeds: [
							{
								type: 'components',
								components: [
									{
										type: 17,
										components: [
											{ type: 10, content: '**Release notes**' },
											{
												type: 1,
												components: [
													{
														type: 2,
														style: 5,
														label: 'Details',
														url: 'https://example.org/release',
													},
												],
											},
										],
									},
								],
							},
						],
					},
					{
						...message(2),
						embeds: [
							{
								type: 'audio',
								title: 'Recording',
								audio: { url: 'https://example.org/track.ogg' },
							},
						],
					},
					message(3),
				],
				channel,
				options,
			);
			await embeds.setContent(exported);
			const search = embeds.locator('input[type=search]');
			await search.fill('has:embed');
			assert.equal(await embeds.locator('[data-author]:visible').count(), 2);
			assert.equal(
				await embeds.getByRole('link', { name: 'Details' }).getAttribute('href'),
				'https://example.org/release',
			);
			assert(await embeds.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
			await search.fill('has:embed has:audio');
			assert.equal(await embeds.locator('[data-author]:visible').count(), 1);
			assert.equal(
				await embeds.locator('#msg-2 audio').getAttribute('src'),
				'https://example.org/track.ogg',
			);
			await embeds.locator('#msg-2 .zdc-voice-speed').tap();
			assert.equal(
				await embeds.locator('#msg-2 audio').evaluate((audio) => audio.playbackRate),
				1.5,
			);
		} finally {
			await embeds.close();
		}
		const compact = await open(360);
		try {
			const image =
				'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
			const { buffer } = await packageTranscript(
				`<body><img src="${image}"><img src="${image}"></body>`,
			);
			await compact.setContent(buffer.toString());
			assert.equal(await compact.locator('img[src]').count(), 2);
			await compact.locator('img[data-ck-copy]').evaluate((el) => el.decode());
		} finally {
			await compact.close();
		}
		for (const width of [360, 768, 1440]) {
			for (const theme of ['dark', 'ash', 'darker', 'onyx', 'light']) {
				await Promise.all(['pl', 'en'].map((lang) => check(width, theme, lang)));
			}
			console.log('Verified', width);
		}
		const offline = await browser.newPage({ offline: true });
		offline.on('pageerror', (error) => errors.push(error.message));
		await offline.setContent(await generateFromMessages(rows, channel, options));
		await offline.locator('input[type=search]').fill('from:22');
		assert.equal(await offline.locator('[data-author]:visible').count(), 1);
		assert.deepEqual(errors, []);
		await offline.close();
		const page = await open(360, false);
		await page.setContent(await generateFromMessages(rows, channel, options));
		assert(await page.locator('#msg-1').isVisible());
		await page.close();
	}
} finally {
	await browser.close();
}
