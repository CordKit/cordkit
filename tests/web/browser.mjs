import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PLAYGROUND_PRESETS } from '@cordkit/web/presets';
import { CordKitPlayground } from '@cordkit/web/react';
import { chromium } from 'playwright';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const asset = (name) => fileURLToPath(new URL(`../../packages/web/dist/${name}`, import.meta.url));
const browser = await chromium.launch();
try {
	const slim = await browser.newPage({ offline: true });
	slim.setDefaultTimeout(4000);
	await slim.setContent('<cordkit-preview></cordkit-preview><cordkit-preview></cordkit-preview>');
	await slim.addScriptTag({ path: asset('browser.iife.js') });
	const elements = slim.locator('cordkit-preview');
	await elements.first().evaluate((el) => {
		el.payload = { content: '**Standalone**' };
	});
	await elements.first().getByText('Standalone').waitFor();
	assert.equal(
		await elements.evaluateAll(
			([a, b]) =>
				a.shadowRoot.adoptedStyleSheets.length === 1 &&
				a.shadowRoot.adoptedStyleSheets[0] === b.shadowRoot.adoptedStyleSheets[0],
		),
		true,
	);
	await elements.last().evaluate((el) => {
		el.presets = [
			{
				id: 'custom',
				label: 'Custom',
				mode: 'message',
				components: [{ type: 10, content: 'Custom payload' }],
			},
		];
		el.preset = 'custom';
	});
	await elements.last().getByText('Custom payload').waitFor();
	await slim.close();

	const page = await browser.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.setDefaultTimeout(4000);
	await page.route(/^https:\/\//, (route) =>
		route.fulfill({
			status: 200,
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>',
		}),
	);
	await page.setContent(
		'<main></main><cordkit-preview id="preview"></cordkit-preview><cordkit-preview id="other"></cordkit-preview>',
	);
	await page.addStyleTag({ path: asset('styles.css') });
	const host = page.locator('#preview');
	const other = page.locator('#other');
	await other.evaluate((el) => {
		el.payload = { content: 'Before upgrade' };
		el.options = { author: 'Early' };
	});
	await page.addScriptTag({ path: asset('playground.iife.js') });
	assert.equal(await other.locator('.zdc-author').innerText(), 'Early');
	await page.evaluate(() => {
		window.events = [];
		document.addEventListener('cordkit-interaction', (event) => window.events.push(event.detail));
	});
	const preset = async (id) => host.evaluate((element, value) => (element.preset = value), id);
	const last = (source) =>
		page.evaluate((sourceName) => window.events.findLast((e) => e.source === sourceName), source);
	const shape = (node) =>
		[node, ...node.querySelectorAll('*')].map((el) => [
			el.tagName,
			el.getAttribute('class'),
			el.getAttribute('role'),
			el.getAttribute('aria-label'),
			el.childElementCount === 0 ? el.textContent : null,
		]);
	for (const item of DEFAULT_PLAYGROUND_PRESETS) {
		await preset(item.id);
		const html = renderToStaticMarkup(
			createElement(CordKitPlayground, {
				initialPreset: item.id,
				showJson: false,
				showEventLog: false,
			}),
		);
		await page.locator('main').evaluate((main, html) => {
			main.innerHTML = html;
		}, html);
		assert.equal(await host.locator('.zdc-unknown-component').count(), 0, item.id);
		const expected = await page.locator('main .ckp-card-body .zdc-root').first().evaluate(shape);
		const actual = await host.locator('.zdc-root').first().evaluate(shape);
		assert.deepEqual(actual, expected, item.id);
	}
	await page.locator('main').evaluate((main) => main.replaceChildren());
	await preset('moderation');
	await host.getByText('Undo Timeout').click();
	assert.equal((await last('button')).customId, 'preview_undo');
	await host.locator('summary').first().click();
	await page.waitForFunction(() =>
		window.events.some((event) => event.source === 'collapsible' && event.value === false),
	);
	await host.locator('.zdc-overflow-trigger').click();
	await host.getByRole('menuitem', { name: 'Ban user' }).click();
	assert.equal((await last('overflow-item')).customId, 'preview_ban');
	await host.locator('.zdc-overflow-trigger').click();
	await host.getByRole('menu').waitFor();
	await page.keyboard.press('Escape');
	await host.getByRole('menu').waitFor({ state: 'detached' });
	await preset('ticket');
	await host.locator('.zdc-select-trigger').click();
	await host.getByText('Technical Support').first().click();
	assert.equal((await last('select')).value, 'tech');
	await preset('selects');
	for (const [index, name] of ['user', 'role', 'mention', 'channel'].entries()) {
		await host.locator('.zdc-select-trigger').nth(index).click();
		await host.getByRole('option').first().click();
		assert.equal((await last('select')).customId, name);
		await page.keyboard.press('Escape');
	}
	await preset('modal');
	await host.locator('.zdc-input').fill('Announcement');
	await host.locator('.zdc-color-picker-hex-input').fill('#AABBCC');
	await host.locator('input[type=radio]').last().check();
	await host.locator('input[type=checkbox]').last().uncheck();
	assert.equal((await last('text-input')).value, 'Announcement');
	assert.equal((await last('radio')).value, 'ephemeral');
	assert.equal((await last('checkbox')).value, false);
	assert.equal((await last('color-picker')).value, 0xaabbcc);
	await page.evaluate(() => {
		const revoke = URL.revokeObjectURL;
		window.revoked = [];
		URL.revokeObjectURL = (url) => {
			window.revoked.push(url);
			revoke(url);
		};
	});
	const file = {
		name: 'example.png',
		mimeType: 'image/png',
		buffer: Buffer.from(
			'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
			'base64',
		),
	};
	await host.locator('input[type=file]').setInputFiles(file);
	assert.deepEqual((await last('file-upload')).value, ['example.png']);
	for (const theme of ['onyx', 'light', 'ash', 'darker', 'dark']) {
		await host.evaluate((element, theme) => (element.theme = theme), theme);
		assert.equal(await host.locator('.zdc-modal').getAttribute('data-theme'), theme);
		assert.equal(await host.locator('.zdc-input').inputValue(), 'Announcement');
		assert.equal(await host.locator('.zdc-file-preview-remove').count(), 1);
	}
	await host.locator('.zdc-file-preview-remove').click();
	assert.deepEqual((await last('file-upload')).value, []);
	await host.locator('input[type=file]').setInputFiles(file);
	for (const label of ['Cancel', 'Close', 'Submit']) {
		await host.getByRole('button', { name: label, exact: true }).click();
		assert.equal((await last(`modal-${label.toLowerCase()}`)).label, label);
	}
	await preset('feedback');
	assert.equal(await page.evaluate(() => window.revoked.length), 2);
	await host.locator('input[type=checkbox]').first().check();
	assert.equal((await last('checkbox')).customId, 'areas');
	await preset('chat');
	await host.locator('.zdc-poll-answer').last().click();
	assert.equal((await last('vote')).value, 1);
	await host.locator('.zdc-reaction').click();
	assert.equal((await last('reaction')).messageId, '42');
	await host.locator('.zdc-thread-card').click();
	await host.getByText('Try the ticket panel preset.').waitFor();
	assert.equal((await last('thread')).value, true);
	await host.locator('.zdc-avatar-trigger').click();
	await host.locator('.zdc-portal-layer').waitFor();
	await other.click();
	await host.locator('.zdc-portal-layer').waitFor({ state: 'detached' });
	await host.evaluate((el) => {
		el.options = {
			resolveMention: ({ id }) => ({ label: `User ${id}` }),
			resolveAttachmentUrl: () => 'https://images.example/file.png',
		};
		el.payload = {
			messages: [
				{ kind: 'date', label: 'Today' },
				{ kind: 'system', type: 'join', content: 'Joined' },
				{
					id: '123',
					author: 'A',
					content: '<@42> **hi**',
					attachments: [
						{ filename: 'image', url: 'attachment://image', content_type: 'image/png' },
					],
				},
				{
					author: 'B',
					reply: { targetMessageId: '123', content: 'jump' },
					forwarded: { content: 'Forwarded text' },
					voice: { duration: '0:10', waveform: [0.3, 0.9] },
				},
			],
		};
	});
	assert.equal(await host.locator('img[src="https://images.example/file.png"]').count(), 1);
	await host
		.getByText(/User 42/)
		.first()
		.click();
	assert.equal((await last('mention')).value, '42');
	await host.locator('.zdc-reply-jump').click();
	assert.equal(await host.locator('.zdc-message-jump-highlight').count(), 1);
	await host.evaluate((el) => {
		el.options = {};
		el.payload = {
			content: '<img onerror=alert(1)>',
			embeds: [
				{ title: 'Test', url: 'javascript:alert(1)', image: { url: 'javascript:alert(1)' } },
			],
			attachments: [
				{
					filename: 'spoiler',
					spoiler: true,
					url: 'https://images.example/x.png',
					content_type: 'image/png',
				},
			],
		};
	});
	assert.equal(await host.locator('img, [href^="javascript:"]').count(), 0);
	await host.getByText('SPOILER').click();
	assert.equal(await host.locator('img').count(), 1);
	await preset('modal');
	await host.evaluate((el) => el.setAttribute('playground', ''));
	await host.getByRole('button', { name: 'Ticket Panel' }).click();
	await host
		.getByText(/Ticket #0142/)
		.first()
		.waitFor();
	const editor = host.locator('textarea.ckp-json-editor');
	await editor.fill('{');
	await host.locator('.ckp-status-err').waitFor();
	await editor.fill('{"content":"**Edited**"}');
	await host.getByText('Edited', { exact: true }).waitFor();
	await host.evaluate((el) => (el.theme = 'light'));
	assert.equal(await host.locator('.ckp-root').getAttribute('data-theme'), 'light');
	await host.getByText('Reset', { exact: true }).click();
	await host
		.getByText(/Ticket #0142/)
		.first()
		.waitFor();
	await host.evaluate((el) => el.removeAttribute('playground'));
	await preset('ticket');
	await host.locator('.zdc-select-trigger').click();
	await host.locator('.zdc-portal-layer').waitFor();
	assert.equal(
		await host.evaluate((el) => {
			el.remove();
			return el.shadowRoot.querySelectorAll('.zdc-portal-layer').length;
		}),
		0,
	);
	assert.equal(await other.locator('.zdc-author').innerText(), 'Early');
	const esm = await readFile(asset('playground.mjs'), 'utf8');
	assert.equal(
		await page.evaluate(async (code) => {
			const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
			try {
				const lib = await import(url);
				lib.defineCordKitPreview('ticket-preview');
				lib.defineCordKitPreview('ticket-preview');
				const element = document.createElement('ticket-preview');
				document.body.append(element);
				element.preset = 'ticket';
				element.payload = [{ type: 10, content: 'Replacement body' }];
				const replaced = element.shadowRoot
					.querySelector('.zdc-text-display')
					?.textContent.includes('Replacement body');
				element.preset = 'ticket';
				const restored = element.shadowRoot
					.querySelector('.ck-preview')
					?.textContent.includes('Ticket #0142');
				element.remove();
				if (!replaced || !restored) return false;
				const { mount, createElement: h, TextDisplay, renderToComponents } = lib.components;
				const node = h(TextDisplay, { content: 'DOM composition' });
				const container = document.createElement('div');
				const dispose = mount(node, container);
				const text = container.textContent;
				dispose();
				return text === renderToComponents(node)[0].content && !container.childElementCount;
			} finally {
				URL.revokeObjectURL(url);
			}
		}, esm),
		true,
	);

	// Use the built ESM graph to exercise a late import without a development server.
	const modules = await browser.newPage();
	modules.setDefaultTimeout(4000);
	await modules.route('**/*', (route) => {
		const { hostname, pathname } = new URL(route.request().url());
		if (hostname !== 'local.test') return route.abort();
		if (pathname === '/')
			return route.fulfill({
				contentType: 'text/html',
				body: '<script type="importmap">{"imports":{"@cordkit/core":"/core.js"}}</script><cordkit-preview playground preset="ticket"></cordkit-preview>',
			});
		if (!/^\/[a-z0-9-]+\.js$/i.test(pathname)) return route.abort();
		return route.fulfill({
			contentType: 'text/javascript',
			path:
				pathname === '/core.js'
					? fileURLToPath(import.meta.resolve('@cordkit/core'))
					: asset(pathname.slice(1)),
		});
	});
	await modules.goto('https://local.test/');
	await modules.evaluate(async () => {
		await import('/element.js');
	});
	const late = modules.locator('cordkit-preview');
	await late.getByText(/Import @cordkit/).waitFor();
	await modules.evaluate(async () => {
		await import('/playground.js');
	});
	await late.locator('textarea.ckp-json-editor').waitFor();
	await late
		.getByText(/Ticket #0142/)
		.first()
		.waitFor();
	await modules.close();

	await page.goto(
		new URL('../../packages/web/examples/react-demo/index.html', import.meta.url).href,
	);
	const react = page.locator('.demo-section').first();
	const custom = page.locator('cordkit-preview');
	await custom.locator('.ckp-root').waitFor();
	const dimensions = (node) => [node.offsetWidth, node.offsetHeight, node.scrollWidth];
	for (const width of [1220, 360]) {
		await page.setViewportSize({ width, height: 900 });
		for (const item of DEFAULT_PLAYGROUND_PRESETS) {
			for (const preview of [react, custom]) {
				await preview.getByRole('button', { name: item.label, exact: true }).click();
				await preview.locator('.ckp-status-ok').waitFor();
				await preview.locator('img').evaluateAll(async (images) => {
					await Promise.all(images.map((image) => image.decode()));
				});
			}
			await page.evaluate(
				() =>
					new Promise((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
					),
			);
			for (const selector of ['.ckp-root', '.ckp-card-body', '.ckp-card-body .zdc-root']) {
				assert.deepEqual(
					await custom.locator(selector).first().evaluate(dimensions),
					await react.locator(selector).first().evaluate(dimensions),
					[width, item.id, selector].join(' '),
				);
			}
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
		}
	}
	assert.deepEqual(errors, []);

	console.log('Web preview, React parity, events, isolation, standalone preview and ESM passed.');
} finally {
	await browser.close();
}
