import { expect, spyOn, test } from 'bun:test';
import {
	createTranscript,
	embedTranscriptAssets,
	generateFromMessages,
} from '@cordkit/transcripts';

const png = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
	'base64',
);
const url = 'https://cdn.discordapp.com/image.png';
const msg = {
	id: '1',
	createdTimestamp: 1,
	content: 'image',
	author: { username: 'Example', displayAvatarURL: () => url },
	embeds: [{ image: { url } }],
};
const channel = { id: '2', name: 'test' };
const raster = () => new Response(png, { headers: { 'content-type': 'image/png' } });

test('embeds a single download as WebP and disallows redirects', async () => {
	const fetch = spyOn(globalThis, 'fetch').mockResolvedValue(raster());
	try {
		const html = await generateFromMessages([msg], channel, {
			returnType: 'string',
			saveImages: { compression: { width: 64, quality: 78 }, fallback: 'throw' },
		});
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch.mock.calls[0]?.[1]?.redirect).toBe('error');
		expect(html).toContain('data:image/webp;base64,');
		expect(html).not.toContain(`src="${url}"`);
	} finally {
		fetch.mockRestore();
	}
});
test('refuses active content, oversize responses, repeated image budget overflow and cancellation', async () => {
	const fetch = spyOn(globalThis, 'fetch')
		.mockResolvedValueOnce(new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }))
		.mockResolvedValueOnce(raster())
		.mockResolvedValueOnce(raster());
	try {
		for (const limits of [{ maxBytes: 1000 }, { maxBytes: 1 }, { totalBytes: png.length }]) {
			await expect(
				generateFromMessages([msg], channel, { saveImages: { ...limits, fallback: 'throw' } }),
			).rejects.toThrow();
		}
		const ctrl = new AbortController();
		fetch.mockImplementationOnce(
			Object.assign(
				async () => {
					ctrl.abort();
					return raster();
				},
				{ preconnect: globalThis.fetch.preconnect },
			),
		);
		await expect(
			generateFromMessages([msg], channel, { signal: ctrl.signal, saveImages: true }),
		).rejects.toThrow();
	} finally {
		fetch.mockRestore();
	}
});

const audio = 'https://cdn.discordapp.com/attachments/42/5/voice.ogg';
const video = 'https://images-ext-1.discordapp.net/external/abc/https/example.org/clip.mp4';
const clips = {
	...msg,
	embeds: [],
	attachments: [
		{ url: audio, name: 'voice.ogg', contentType: 'audio/ogg', size: 4 },
		{ url: video, name: 'clip.mp4', contentType: 'video/mp4', size: 4 },
	],
};
const mediaResponse = (mime: string) =>
	new Response(new Uint8Array([0, 1, 2, 3]), { headers: { 'content-type': mime } });

test('inlines selected players, leaves images independent and accepts a previously exported archive', async () => {
	const fetch = spyOn(globalThis, 'fetch')
		.mockResolvedValueOnce(mediaResponse('audio/ogg; codecs=opus'))
		.mockResolvedValueOnce(mediaResponse('video/mp4'));
	try {
		const html = await generateFromMessages([clips], channel, { returnType: 'string' });
		expect(fetch).toHaveBeenCalledTimes(0);
		expect(html.includes(audio) && html.includes(video)).toBe(true);
		const voiceOnly = await generateFromMessages([clips], channel, {
			returnType: 'string',
			saveMedia: { video: false, fallback: 'throw' },
		});
		expect(voiceOnly.includes('src="data:audio/ogg;base64,AAECAw=="')).toBe(true);
		expect(voiceOnly.includes(video)).toBe(true);
		expect(voiceOnly.includes(url)).toBe(true);
		const offline = await embedTranscriptAssets(voiceOnly, { saveMedia: { fallback: 'throw' } });
		expect(offline.includes('src="data:video/mp4;base64,AAECAw=="')).toBe(true);
		expect(offline.includes(audio) || offline.includes(video)).toBe(false);
		await embedTranscriptAssets(offline, { saveMedia: true });
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(fetch.mock.calls[1]?.[1]?.redirect).toBe('error');
	} finally {
		fetch.mockRestore();
	}
});

test('saves a remote poster, reuses repeated URLs and charges for each copy', async () => {
	const html = `<video poster="${url}" src="${video}"></video><video src="${video}"></video>`;
	const fetch = spyOn(globalThis, 'fetch')
		.mockResolvedValueOnce(mediaResponse('video/mp4'))
		.mockResolvedValueOnce(raster())
		.mockResolvedValueOnce(mediaResponse('video/mp4'));
	try {
		const offline = await embedTranscriptAssets(html, {
			saveImages: true,
			saveMedia: { totalBytes: 8, fallback: 'throw' },
		});
		expect(offline.split('data:video/mp4;base64,').length).toBe(3);
		expect(offline.includes('poster="data:image/png;base64,')).toBe(true);
		expect(fetch).toHaveBeenCalledTimes(2);
		await expect(
			embedTranscriptAssets(html, { saveMedia: { totalBytes: 7, fallback: 'throw' } }),
		).rejects.toThrow(RangeError);
	} finally {
		fetch.mockRestore();
	}
});

test('media download rejects untrusted sources, mismatched MIME, oversize and cancelled exports', async () => {
	const fetch = spyOn(globalThis, 'fetch')
		.mockResolvedValueOnce(mediaResponse('text/html'))
		.mockResolvedValueOnce(mediaResponse('audio/ogg'))
		.mockResolvedValueOnce(mediaResponse('audio/ogg'));
	try {
		const errors: string[] = [];
		const linked = await embedTranscriptAssets(
			`<video src="https://example.org/a.mp4"></video><audio src="${audio}"></audio>`,
			{ saveMedia: { onError: (source) => errors.push(source) } },
		);
		expect(errors).toEqual(['https://example.org/a.mp4', audio]);
		expect(linked.includes(audio)).toBe(true);
		expect(fetch).toHaveBeenCalledTimes(1);
		const omitted = await embedTranscriptAssets(`<video src="${video}"></video>`, {
			saveMedia: { fallback: 'omit' },
		});
		expect(omitted.includes(video)).toBe(false);
		await expect(
			embedTranscriptAssets(`<audio src="${audio}"></audio>`, {
				saveMedia: { maxBytes: 3, fallback: 'throw' },
			}),
		).rejects.toThrow(RangeError);
		await expect(embedTranscriptAssets('', { saveMedia: { timeoutMs: -1 } })).rejects.toThrow(
			RangeError,
		);
		await expect(
			embedTranscriptAssets(linked, { saveMedia: true, signal: AbortSignal.abort() }),
		).rejects.toThrow();
	} finally {
		fetch.mockRestore();
	}
});

test('legacy image exports report actual assets and failed downloads', async () => {
	const fetch = spyOn(globalThis, 'fetch')
		.mockResolvedValueOnce(raster())
		.mockResolvedValueOnce(new Response(null, { status: 404 }));
	try {
		const reports: number[][] = [];
		for (let i = 0; i < 2; i++)
			await generateFromMessages([msg], channel, {
				saveImages: true,
				returnType: 'string',
				onReport: (r) => reports.push([r.originalAssetBytes, r.uniqueAssets, r.failed]),
			});
		expect(reports).toEqual([
			[png.length, 1, 0],
			[0, 0, 1],
		]);
	} finally {
		fetch.mockRestore();
	}
});

test('rejects invalid packaging before fetching private message history', async () => {
	let requests = 0;
	const source = {
		...channel,
		messages: {
			async fetch() {
				requests++;
				return [msg];
			},
		},
	};
	await expect(createTranscript(source, { mode: 'hosted' })).rejects.toThrow('storage');
	await expect(createTranscript(source, { mode: 'auto', returnType: 'string' })).rejects.toThrow(
		'ZIP',
	);
	await expect(createTranscript(source, { maxOutputBytes: -1 })).rejects.toThrow(RangeError);
	expect(requests).toBe(0);
});
