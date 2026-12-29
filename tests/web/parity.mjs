import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_PLAYGROUND_PRESETS as items } from '@cordkit/web/presets';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const failures = [];
let cases = 0;
try {
	const page = await browser.newPage({ reducedMotion: 'reduce' });
	await page.route(/^https:\/\//, (r) => {
		const file = path.basename(new URL(r.request().url()).pathname);
		return /^[a-z-]+\.(?:svg|webp)$/.test(file)
			? r.fulfill({ path: path.resolve('docs/public/avatars', file) })
			: r.abort();
	});
	await page.goto(pathToFileURL(path.resolve('packages/web/examples/react-demo/index.html')).href);
	// Use the same coordinates to avoid subpixel rasterization differences between rows.
	await page.addStyleTag({
		content:
			'.demo-header,.demo-section>h2,.demo-section>p{display:none!important}.demo-section{grid-area:1/1;align-self:start}.demo-shell{padding-top:16px}body{background:#060913}body[data-view="0"] .demo-section:last-child,body[data-view="1"] .demo-section:first-of-type{visibility:hidden}',
	});
	for (const width of [1220, 360]) {
		await page.setViewportSize({ width, height: 1900 });
		for (const item of items)
			for (const theme of ['dark', 'ash', 'darker', 'onyx', 'light']) {
				const boxes = await page.evaluate(
					async ({ label, theme }) => {
						const roots = [
							document.querySelector('.demo-section'),
							document.querySelector('cordkit-preview').shadowRoot,
						];
						for (const name of [label, theme]) {
							for (const r of roots)
								[...r.querySelectorAll('.ckp-pill')].find((x) => x.textContent === name).click();
							await new Promise((r) => requestAnimationFrame(r));
						}
						await Promise.all(
							roots.flatMap((r) => [...r.querySelectorAll('img')].map((img) => img.decode())),
						);
						await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
						return roots.map((r) => {
							const box = r.querySelector('.ckp-root');
							if (box.dataset.theme !== theme || !box.offsetHeight)
								throw Error('Missing theme or content');
							const { x, y, width, height } = box.getBoundingClientRect();
							return { x, y, width, height };
						});
					},
					{ label: item.label, theme },
				);
				const pics = [];
				for (const i of [0, 1]) {
					await page.evaluate((i) => {
						document.body.dataset.view = i;
					}, i);
					pics.push(
						await page.screenshot({ clip: boxes[i], animations: 'disabled', caret: 'hide' }),
					);
				}
				cases++;
				if (JSON.stringify(boxes[0]) !== JSON.stringify(boxes[1]) || !pics[0].equals(pics[1])) {
					const name = [item.id, theme, width].join('-');
					failures.push(name);
					await mkdir('dist/parity', { recursive: true });
					await Promise.all(
						['react', 'web'].map((kind, i) =>
							writeFile(path.join('dist/parity', `${name}-${kind}.png`), pics[i]),
						),
					);
				}
			}
	}
	console.log('React/Web pixel comparisons:', cases);
	assert.ok(cases > 0);
	assert.deepEqual(failures, []);
} finally {
	await browser.close();
}
