import { expect, spyOn, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import {
	generateFromMessages,
	packageTranscript,
	type TranscriptStorage,
} from '@cordkit/transcripts';
import { ffmpegCompression } from '@cordkit/transcripts/compression/ffmpeg';
import { localStorage } from '@cordkit/transcripts/storage/local';
import { s3Storage } from '@cordkit/transcripts/storage/s3';
import { unzipSync } from 'fflate';

const png =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const audio = `data:audio/ogg;base64,${randomBytes(4096).toString('base64')}`;
const html = `<img src="${png}"><img src="${png}"><audio src="${audio}"></audio>`;
const options = { mode: 'archive' } as const;

test('deduplicates offline media and repackages the compact file without script dependencies', async () => {
	const compact = await packageTranscript(html);
	expect(compact.report.references).toBe(3);
	expect(compact.report.uniqueAssets).toBe(2);
	expect(compact.buffer.toString()).toContain('data-ck-copy');
	const archive = await packageTranscript(compact.buffer.toString(), options);
	const files = unzipSync(archive.buffer);
	expect(Object.keys(files)).toEqual(['assets/media-0.png', 'assets/media-1.ogg', 'index.html']);
	const index = new TextDecoder().decode(files['index.html']);
	expect(index.match(/src="assets\/media-0.png"/g)).toHaveLength(2);
	expect(index).not.toContain('data-ck');
	expect(index).not.toContain('base64');
	expect(files['assets/media-1.ogg']?.length).toBe(4096);
	const full = await packageTranscript(html, { deduplicate: false });
	expect(full.buffer.toString().split(png)).toHaveLength(3);
});

test('automatically selects the smallest necessary change without uploading unless required', async () => {
	const adapter: TranscriptStorage = {
		async upload(file) {
			return { key: file.name, url: `https://example.org/${file.name}` };
		},
		async delete() {
			throw new Error('No cleanup expected');
		},
	};
	const auto = { mode: 'auto', storage: { adapter } } as const;
	expect((await packageTranscript(html, auto)).report.mode).toBe('offline');
	const zip = await packageTranscript(html, { ...auto, maxOutputBytes: 5000 });
	expect(zip.format).toBe('zip');
	expect(zip.report.uploadedKeys).toEqual([]);
	const hybrid = await packageTranscript(html, { ...auto, maxOutputBytes: 1200 });
	expect(hybrid.report.uploadedKeys).toEqual(['media-1.ogg']);
	expect(hybrid.buffer.toString()).toContain(png);
	expect(hybrid.buffer.toString()).toContain('https://example.org/media-1.ogg');
	expect(hybrid.buffer.length).toBeLessThanOrEqual(1200);
	const explicit = await packageTranscript(html, {
		mode: 'hybrid',
		storage: { adapter, uploadAbove: 100 },
	});
	expect(explicit.report.uploadedKeys).toEqual(['media-1.ogg']);
	await expect(packageTranscript(html, { mode: 'auto', maxOutputBytes: 1200 })).rejects.toThrow(
		RangeError,
	);
	await expect(packageTranscript(html, { mode: 'hosted' })).rejects.toThrow('storage');
});

test('rolls back uploaded files on invalid URLs, quota errors and cancellation', async () => {
	for (const failure of ['cancel', 'url', 'size']) {
		const deleted: string[] = [];
		const ctrl = new AbortController();
		const adapter: TranscriptStorage = {
			async upload({ name }) {
				if (failure === 'cancel') ctrl.abort();
				return {
					key: name,
					url: failure === 'url' ? 'javascript:void(0)' : `https://example.org/${name}`,
				};
			},
			async delete(key) {
				deleted.push(key);
			},
		};
		await expect(
			packageTranscript(html, {
				mode: 'hosted',
				signal: ctrl.signal,
				storage: { adapter },
				maxOutputBytes: 10,
			}),
		).rejects.toThrow();
		expect(deleted).toHaveLength(failure === 'size' ? 2 : 1);
	}
});

test('archives use the correct filename and refuse binary strings', async () => {
	const channel = { id: '42', name: 'ticket' };
	const result = await generateFromMessages([], channel, { ...options, filename: 'ticket.html' });
	expect(result.name).toBe('ticket.zip');
	expect(unzipSync(result.attachment)['index.html']).toBeDefined();
	await expect(
		generateFromMessages([], channel, { ...options, returnType: 'string' }),
	).rejects.toThrow('ZIP');
});

test('optional image and media compression validate inputs and keep small originals', async () => {
	const tiny = await packageTranscript(html, { saveImages: { compression: 'auto' } });
	expect(tiny.buffer.toString()).toContain(png);
	expect(() => ffmpegCompression({ video: { crf: 99 } })).toThrow(RangeError);
	const result = await packageTranscript(html, {
		saveMedia: { transform: async () => ({ mime: 'audio/ogg', bytes: Buffer.from('abc') }) },
	});
	expect(result.buffer.toString()).toContain('data:audio/ogg;base64,YWJj');
	await expect(
		packageTranscript(html, {
			saveMedia: { transform: ffmpegCompression({ executable: 'missing-ffmpeg-ck-test' }) },
		}),
	).rejects.toThrow();
});

test('local storage confines file operations to opaque keys', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ck-storage-'));
	try {
		const adapter = localStorage({ directory, baseUrl: 'https://cdn.example.org/path/' });
		const saved = await adapter.upload({
			name: '../../clip.mp4',
			contentType: 'video/mp4',
			bytes: Buffer.from('clip'),
		});
		expect(saved.url).toBe(`https://cdn.example.org/path/${saved.key}`);
		expect(await readFile(join(directory, saved.key), 'utf8')).toBe('clip');
		await expect(adapter.delete('../clip.mp4')).rejects.toThrow();
		await adapter.delete(saved.key);
		await expect(readFile(join(directory, saved.key))).rejects.toThrow();
	} finally {
		await rm(directory, { force: true, recursive: true });
	}
});

test('S3 compatible storage sends private PUT and DELETE to a local endpoint', async () => {
	const requests: string[] = [];
	const server = Bun.serve({
		hostname: '127.0.0.1',
		port: 0,
		async fetch(req) {
			const path = new URL(req.url).pathname;
			requests.push([req.method, path, req.headers.get('x-amz-acl'), await req.text()].join('|'));
			return new Response(null, { status: req.method === 'PUT' ? 200 : 204 });
		},
	});
	const client = new S3Client({
		region: 'auto',
		endpoint: server.url.href,
		forcePathStyle: true,
		credentials: { accessKeyId: 'local', secretAccessKey: 'test-only' },
		maxAttempts: 1,
	});
	try {
		const adapter = s3Storage({
			bucket: 'example',
			client,
			prefix: 'tickets/',
			resolveUrl: (key) => `https://files.example.org/${key}`,
		});
		const file = await adapter.upload({
			name: 'image.png',
			contentType: 'image/png',
			bytes: Buffer.from('test'),
		});
		await adapter.delete(file.key);
		expect(requests).toEqual([`PUT|/example/${file.key}||test`, `DELETE|/example/${file.key}||`]);
		expect(file.url).toBe(`https://files.example.org/${file.key}`);
		await expect(adapter.delete('outside')).rejects.toThrow();
		expect(() => s3Storage({ client, bucket: 'example', expiresIn: 0 })).toThrow();
	} finally {
		client.destroy();
		server.stop(true);
	}
});

test('S3 signs temporary private downloads without contacting the provider', async () => {
	const client = new S3Client({
		region: 'auto',
		endpoint: 'https://example.invalid',
		credentials: { accessKeyId: 'local', secretAccessKey: 'test-only' },
		requestHandler: {
			async handle() {
				return { response: { statusCode: 200, headers: {} } };
			},
		},
	});
	try {
		const adapter = s3Storage({ bucket: 'tickets', client, expiresIn: 120 });
		const file = await adapter.upload({
			name: 'ticket.zip',
			contentType: 'application/zip',
			bytes: Buffer.from('test'),
		});
		const url = new URL(file.url);
		expect(url.pathname.endsWith(file.key)).toBe(true);
		expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
		expect(url.searchParams.has('X-Amz-Signature')).toBe(true);
	} finally {
		client.destroy();
	}
});

test('two CDN URLs with identical bytes need only one conversion and one ZIP entry', async () => {
	const fetch = spyOn(globalThis, 'fetch');
	for (let i = 0; i < 2; i++)
		fetch.mockResolvedValueOnce(
			new Response('voice', { headers: { 'content-type': 'audio/ogg' } }),
		);
	try {
		let calls = 0;
		const source = ['a', 'b']
			.map((id) => `<audio src="https://cdn.discordapp.com/${id}.ogg"></audio>`)
			.join('');
		const result = await packageTranscript(source, {
			mode: 'archive',
			saveMedia: {
				transform: async (data) => {
					calls++;
					return data;
				},
			},
		});
		expect(calls).toBe(1);
		expect(result.report.uniqueAssets).toBe(1);
		expect(result.report.references).toBe(2);
	} finally {
		fetch.mockRestore();
	}
});
