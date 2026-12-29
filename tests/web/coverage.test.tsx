import { describe, expect, it } from 'bun:test';
import * as builders from '@cordkit/core';
import * as react from '@cordkit/react';
import { core } from '@cordkit/web';
import * as components from '@cordkit/web/components';
import { DEFAULT_PLAYGROUND_PRESETS } from '@cordkit/web/presets';
import { CordKitPlayground, CordKitPreview } from '@cordkit/web/react';
import { renderToStaticMarkup } from 'react-dom/server';

describe('Web package coverage', () => {
	it('exposes every core builder and renderer export', () => {
		for (const [reference, adapter] of [
			[builders, core],
			[react, components],
		] as const) {
			expect(Object.keys(reference).filter((name) => !(name in adapter))).toEqual([]);
		}
	});
	it('exercises every component type supported by core in a valid preset', () => {
		const seen = new Set<number>();
		function visit(value: unknown) {
			if (!value || typeof value !== 'object') return;
			if ('type' in value && typeof value.type === 'number') seen.add(value.type);
			for (const child of Object.values(value)) visit(child);
		}
		for (const preset of DEFAULT_PLAYGROUND_PRESETS) {
			visit(preset);
			const html = renderToStaticMarkup(<CordKitPlayground initialPreset={preset.id} />);
			expect(html).not.toContain('zdc-unknown-component');
			expect(html).toContain('ckp-status-ok');
		}
		expect(Object.entries(core.ComponentType).filter(([, id]) => !seen.has(id))).toEqual([]);
	});
	it('serializes composed messages and forms with the web runtime', () => {
		const h = components.createElement;
		expect(components.renderToComponents(h(components.TextDisplay, { content: 'hello' }))).toEqual([
			core.textDisplay('hello'),
		]);
		const field = h(components.TextInput, {
			customId: 'subject',
			style: core.TextInputStyle.Short,
		});
		const label = h(components.Label, { label: 'Subject', children: field });
		expect(components.renderToModalComponents(label)).toEqual([
			core.label({
				label: 'Subject',
				component: core.textInput({ customId: 'subject', style: core.TextInputStyle.Short }),
			}),
		]);
	});
	it('uses the core link embed validator and read-only playground settings', () => {
		const component = core.container({ components: [core.textDisplay('Link preview')] });
		const html = renderToStaticMarkup(<CordKitPreview payload={{ component }} />);
		expect(html).toContain('Link preview');
		const invalid = renderToStaticMarkup(
			<CordKitPreview payload={{ component: { ...component, components: [] } }} />,
		);
		expect(invalid).toContain('Invalid link embed');
		const malformed = renderToStaticMarkup(
			<CordKitPlayground
				initialPayload={{ content: 'Testing' }}
				editable={false}
				showEventLog={false}
			/>,
		);
		expect(malformed).toContain('Testing');
		expect(malformed).not.toContain('ckp-log');
		expect(malformed).not.toContain('ckp-json-editor');
	});
	it('supports all button styles, thumbnail sizes, spoilers, attachment URLs and mention resolvers', () => {
		const buttons = [
			...[
				core.ButtonStyle.Primary,
				core.ButtonStyle.Secondary,
				core.ButtonStyle.Success,
				core.ButtonStyle.Danger,
			].map((style) => core.button({ style, label: 'button', customId: String(style) })),
			core.button({ style: core.ButtonStyle.Link, url: 'https://example.com', label: 'Docs' }),
		];
		const payload = [
			core.actionRow(buttons),
			core.actionRow([core.button({ style: core.ButtonStyle.Premium, skuId: '1234' })]),
			...Object.values(core.ThumbnailSize).map((size) =>
				core.section({
					components: [core.textDisplay('Hello <@42>')],
					accessory: core.thumbnail({
						media: { url: 'attachment://picture.png' },
						size,
						spoiler: true,
					}),
				}),
			),
		];
		const html = renderToStaticMarkup(
			<CordKitPreview
				payload={payload}
				options={{
					resolveMention: () => ({ label: 'Taylor' }),
					resolveAttachmentUrl: () => 'https://example.com/picture.png',
					showHeader: false,
				}}
			/>,
		);
		expect(html).not.toContain('zdc-unknown-component');
		expect(html).not.toContain('zdc-message-header');
		expect(html).toContain('Taylor');
		expect(html).toContain('https://example.com/picture.png');
		for (const style of Object.values(core.ButtonStyle))
			expect(html).toContain(`zdc-button-${style}`);
	});
	it('renders chat, classic embeds and media while rejecting unsafe URLs', () => {
		const html = renderToStaticMarkup(
			<CordKitPreview
				options={{ theme: 'ash', locale: 'en', timeZone: 'UTC' }}
				payload={{
					messages: [
						{ kind: 'date', label: 'Today' },
						{ kind: 'system', type: 'pin', content: 'Pinned' },
						{
							id: '1',
							author: 'A',
							bot: true,
							botBadgeLabel: 'BOT',
							silentLabel: 'Silent',
							edited: true,
							editedLabel: 'changed',
							roleColor: '#abcdef',
							highlighted: 'mention',
							content: '**Bold** <script>alert(1)</script>',
							command: { author: 'Alice', command: '/test' },
							embeds: [
								{
									title: 'Status',
									description: '**Test**',
									author: { name: 'Example' },
									fields: [{ name: 'Type', value: 'Example', inline: true }],
									footer: { text: 'Footer' },
									url: 'javascript:alert(1)',
								},
							],
						},
						{
							id: '2',
							reply: { targetMessageId: '1', content: 'reply' },
							ephemeral: true,
							ephemeralNotice: 'Private',
							attachments: [
								{
									filename: 'clip',
									url: 'https://example.com/video.mp4',
									content_type: 'video/mp4',
									captions: { url: 'https://example.com/subtitles.vtt', language: 'en' },
								},
								{
									filename: 'voice',
									url: 'https://example.com/audio.ogg',
									content_type: 'audio/ogg',
								},
								{ filename: 'SPOILER_hidden', url: 'https://example.com/hidden' },
								{ filename: 'notes.txt', url: 'https://example.com/file', size: 50 },
							],
						},
					],
				}}
			/>,
		);
		for (const text of [
			'Today',
			'Pinned',
			'BOT',
			'Silent',
			'changed',
			'zdc-message-mentioned',
			'/test',
			'Status',
			'Footer',
			'Private',
			'<video',
			'<audio',
			'subtitles.vtt',
			'notes.txt',
			'SPOILER',
			'zdc-reply-jump',
		])
			expect(html).toContain(text);
		for (const unsafe of ['javascript:', '<script>', 'https://example.com/hidden'])
			expect(html).not.toContain(unsafe);
	});
	it('applies modal labels and respects the close button option', () => {
		const item = DEFAULT_PLAYGROUND_PRESETS.find((p) => p.mode === 'modal');
		if (item?.mode !== 'modal') throw Error('Missing preset');
		const html = renderToStaticMarkup(
			<CordKitPreview
				payload={item.modal}
				options={{
					modalTitle: 'Confirm',
					submitLabel: 'Proceed',
					cancelLabel: 'Back',
					submissionNotice: 'Local only',
					showCloseButton: false,
				}}
			/>,
		);
		for (const text of ['Confirm', 'Proceed', 'Back', 'Local only']) expect(html).toContain(text);
		expect(html).not.toContain('zdc-modal-close');
	});
});
