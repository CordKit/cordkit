import assert from 'node:assert/strict';
import path from 'node:path';
import { generateFromMessages, streamTranscript } from '@cordkit/transcripts';
import axe from 'axe-core';
import { chromium, firefox, webkit } from 'playwright';

async function audit(page, label) {
	await page.addScriptTag({ content: axe.source });
	const failures = await page.evaluate(async () => {
		const { violations } = await window.axe.run(document, {
			runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
		});
		return violations.map((v) => [
			v.id,
			v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
		]);
	});
	assert.deepEqual(failures, [], `${label} ${JSON.stringify(failures)}`);
}

const themes = ['dark', 'ash', 'darker', 'onyx', 'light'];
const channel = { id: '42', name: 'support', topic: '**Channel topic**' };
const rows = ['Maya', 'Finn'].map((username, i) => ({
	id: String(i + 1),
	createdTimestamp: 1700000000000 + i,
	author: { username },
	content: i ? 'Resolved ticket' : 'Open ticket',
	pinned: !i,
}));
const html = await generateFromMessages(rows, channel, {
	returnType: 'string',
	showParticipants: true,
	timeline: true,
	search: true,
});
let streamed = '';
for await (const chunk of streamTranscript(rows, channel, {
	batchSize: 1,
	search: true,
	timeline: true,
}))
	streamed += chunk;
for (const engine of [chromium, firefox, webkit]) {
	const browser = await engine.launch();
	try {
		const page = await browser.newPage();
		page.setDefaultTimeout(7500);
		const errors = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.route('**/*', async (route) => {
			const url = new URL(route.request().url());
			if (url.hostname !== 'docs.local') return route.abort();
			const file = path.resolve(
				'docs/dist',
				`.${url.pathname}${url.pathname.endsWith('/') ? 'index.html' : ''}`,
			);
			if (!file.startsWith(path.resolve('docs/dist') + path.sep)) return route.abort();
			await route.fulfill({ path: file });
		});
		await page.setContent(
			'<!doctype html><html lang="en"><title>Messages</title><main><cordkit-preview></cordkit-preview></main></html>',
		);
		await page.addScriptTag({ path: path.resolve('packages/web/dist/browser.iife.js') });
		const preview = page.locator('cordkit-preview');
		await preview.evaluate((el) => {
			el.payload = {
				author: 'Maya',
				content: '**Hello**',
				components: [
					{ type: 1, components: [{ type: 2, style: 1, label: 'Confirm', custom_id: 'confirm' }] },
				],
			};
			el.addEventListener('cordkit-interaction', () => {
				el.dataset.clicked = 'yes';
			});
		});
		const confirm = preview.getByRole('button', { name: 'Confirm' });
		await confirm.focus();
		await page.keyboard.press('Enter');
		assert.equal(await preview.getAttribute('data-clicked'), 'yes');
		if (engine === chromium) {
			for (const theme of themes) {
				await preview.evaluate((element, value) => {
					element.theme = value;
				}, theme);
				await preview.locator(`[data-theme="${theme}"]`).first().waitFor();
				await audit(page, theme);
			}
		}
		await preview.evaluate((el) => {
			el.payload = { content: 'Updated' };
		});
		await preview.getByText('Updated').waitFor();
		assert.equal(await confirm.count(), 0);
		for (const [kind, document] of [
			['archive', html],
			['stream', streamed],
		]) {
			await page.goto('about:blank');
			await page.setContent(document);
			if (engine === chromium) {
				for (const theme of kind === 'archive' ? themes : ['dark']) {
					await page.evaluate((value) => {
						for (const root of document.querySelectorAll('[data-theme]'))
							root.setAttribute('data-theme', value);
					}, theme);
					await audit(page, `${kind} ${theme}`);
				}
			}
			const search = page.getByRole('searchbox');
			const searchTopBefore = await page
				.locator('.search-field')
				.evaluate((el) => el.getBoundingClientRect().top);
			await search.click();
			await page.locator('.search-suggest-item').filter({ hasText: 'Finn' }).first().click();
			await page.locator('#msg-1').waitFor({ state: 'hidden' });
			assert.ok(await page.locator('#msg-2').isVisible());
			assert.equal(await page.locator('.archive-search output').innerText(), '1 / 1');
			const searchTopAfter = await page
				.locator('.search-field')
				.evaluate((el) => el.getBoundingClientRect().top);
			assert.equal(
				searchTopAfter,
				searchTopBefore,
				'Search bar must not jump when match nav opens',
			);
			await page.getByRole('button', { name: 'Next match' }).click();
			assert.equal(await page.locator('.match-current').getAttribute('id'), 'msg-2');
			await search.fill('');
			await page.locator('.archive-calendar summary').click();
			await page.locator('.timeline-bars a').first().waitFor();
			assert.equal(
				await page.locator('.timeline-range input').first().getAttribute('min'),
				'2023-11-14',
			);
			await page.getByRole('button', { name: 'Last', exact: true }).click();
			assert.equal(await page.locator('.match-current').getAttribute('id'), 'msg-2');
			await page.locator('#msg-1').waitFor();
		}
		await page.goto('http://docs.local/web/');
		for (const name of ['HTML', 'Vue', 'Svelte', 'Astro']) {
			if (name !== 'HTML')
				await page.locator('.web-examples summary').filter({ hasText: name }).click();
			const demo = page.locator('.live-web:visible');
			await demo.getByText(`Hello from ${name}`, { exact: true }).waitFor();
			await demo.getByRole('textbox').fill(`**Updated ${name}**`);
			await demo.locator('cordkit-preview').getByText(`Updated ${name}`, { exact: true }).waitFor();
		}
		await page.goto('https://docs.local/studio/');
		await page.getByText('How can we help?', { exact: true }).waitFor();
		const chooseOption = async (trigger, optionLabel) => {
			await trigger.click();
			await page.getByRole('option', { name: optionLabel, exact: true }).click();
		};
		if (engine === chromium) {
			await audit(page, 'Studio');
			await page.getByLabel('Load template').click();
			await audit(page, 'Studio select open');
			await page.keyboard.press('Escape');
		}
		if (engine === chromium) {
			const layers = page.locator('button.layer');
			await layers.nth(2).dragTo(layers.nth(3));
			assert.match(await layers.nth(2).innerText(), /Separator/);
			await page.getByRole('button', { name: /Undo/ }).click();

			// Direct drag-and-drop on the live preview canvas
			const previewBlocks = page.locator(
				'.preview-stage .zdc-container > [data-ck-draggable="true"]',
			);
			await previewBlocks.nth(0).dragTo(previewBlocks.nth(1));
			assert.match(await layers.nth(2).innerText(), /Separator/);
			await page.getByRole('button', { name: /Undo/ }).click();

			// Switching a Button style to Link (5) keeps the payload valid and renders a URL link button
			await page.locator('.preview-stage .zdc-button').first().click();
			await chooseOption(page.locator('#prop-style'), 'Link (URL)');
			await page.locator('#prop-url').fill('https://cordkit.dev');
			assert.equal(await page.locator('.preview-stage a.zdc-button-5').count(), 1);
			assert.equal(await page.locator('.validation .issue').count(), 0);

			// Add a dedicated URL Button from the palette inside ActionRow
			await layers.filter({ hasText: 'ActionRow' }).first().click();
			await page.getByRole('button', { name: '+ URL Button' }).click();
			assert.equal(await page.locator('.preview-stage a.zdc-button-5').count(), 2);

			// Preview / JSON stage switch edits and applies live JSON cleanly without shifting left/right
			const switchLeftBefore = await page
				.locator('.stage-switch')
				.evaluate((el) => el.getBoundingClientRect().left);
			await page.getByRole('button', { name: 'JSON', exact: true }).click();
			await page.getByLabel('Live Discord JSON editor').waitFor();
			const switchLeftAfter = await page
				.locator('.stage-switch')
				.evaluate((el) => el.getBoundingClientRect().left);
			assert.equal(switchLeftAfter, switchLeftBefore, 'Preview/JSON switch must not shift');
			await page.getByRole('button', { name: 'Preview', exact: true }).click();
			await page.locator('.preview-stage').waitFor();

			// Reset components restores the template default cleanly
			await page.getByRole('button', { name: /Reset/ }).first().click();
			assert.equal(await page.locator('.preview-stage a.zdc-button-5').count(), 0);

			// Interactive + New builder creates classic content + embed + URL button cleanly
			await page.getByRole('button', { name: '+ New', exact: true }).click();
			await audit(page, 'Studio new builder');
			await page.getByRole('button', { name: /Classic message/ }).click();
			await page.getByRole('button', { name: /URL Button row/ }).click();
			await page.getByRole('button', { name: /Create Classic message/ }).click();
			assert.equal(await page.locator('.preview-stage .zdc-embed').count(), 1);
			assert.equal(await page.locator('.preview-stage a.zdc-button-5').count(), 1);
			assert.equal(await page.locator('.validation .issue').count(), 0);

			// Empty template starts with 0 layers and clean empty canvas, then builds cleanly on first add
			await chooseOption(page.getByLabel('Load template'), 'Empty (Components V2)');
			await page.getByText('Empty Components V2 message').waitFor();
			await page.locator('.empty-actions').getByRole('button', { name: '+ Text' }).click();
			await page.locator('.preview-stage').getByText('New message').waitFor();
			await chooseOption(page.getByLabel('Load template'), 'Support desk');
			await page.getByText('How can we help?', { exact: true }).waitFor();

			await page.getByRole('button', { name: 'Theme', exact: true }).click();
			await chooseOption(page.getByLabel('Base theme'), 'Light');
			assert.equal(await page.locator('.sample .zdc-messages').getAttribute('data-theme'), 'light');
		}
		await page.getByText('How can we help?', { exact: true }).click();
		await page.locator('#prop-content').fill('## Changed');
		await page.locator('.sample').getByText('Changed').waitFor();
		await page.getByRole('button', { name: 'Duplicate' }).click();
		assert.equal(await page.locator('.sample').getByText('Changed').count(), 2);
		await page.getByRole('button', { name: /Undo/ }).click();
		await chooseOption(page.getByLabel('Load template'), 'Classic embed');
		await page.getByRole('button', { name: /Convert to V2/ }).click();
		assert.equal(await page.locator('.sample').count(), 2);
		await page.getByRole('button', { name: /Export/ }).click();
		await chooseOption(page.getByLabel('Output format'), 'CordKit Core');
		assert.match(await page.getByLabel('Generated code').inputValue(), /componentsV2Message/);
		await page.getByRole('button', { name: 'Close', exact: true }).click();
		await chooseOption(page.getByLabel('Load template'), 'Feedback form');
		await page.locator('.zdc-modal').waitFor();
		await page.getByRole('button', { name: 'Import', exact: true }).click();
		await page
			.getByLabel('Source JSON')
			.fill(JSON.stringify({ flags: 32768, components: [{ type: 10, content: 'Imported' }] }));
		await page.getByRole('button', { name: 'Apply JSON' }).click();
		await page.reload();
		await page.locator('.sample').getByText('Imported').waitFor();
		await page.setViewportSize({ width: 360, height: 800 });
		assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
		assert.deepEqual(errors, []);
		console.log(engine.name(), 'passed');
	} finally {
		await browser.close();
	}
}
