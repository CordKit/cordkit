import { type ArchiveAssetOptions, inline, type PreparedAsset, prepareAssets } from './assets';
import { checkedUrl, type TranscriptStorage } from './storage';

export type ExportMode = 'online' | 'offline' | 'archive' | 'hosted' | 'hybrid' | 'auto';
export interface PackageOptions extends ArchiveAssetOptions {
	mode?: ExportMode;
	deduplicate?: boolean;
	maxOutputBytes?: number;
	storage?: { adapter: TranscriptStorage; uploadAbove?: number };
	onReport?: (report: ExportReport) => void;
}
export interface ExportReport {
	mode: Exclude<ExportMode, 'auto'>;
	inputBytes: number;
	outputBytes: number;
	assetBytes: number;
	originalAssetBytes: number;
	uniqueAssets: number;
	references: number;
	failed: number;
	uploadedKeys: string[];
}

type Prepared = Awaited<ReturnType<typeof prepareAssets>>;

function fileName(asset: PreparedAsset, index: number) {
	const subtype = asset.mime.split('/')[1];
	const ext =
		subtype === 'quicktime' ? 'mov' : subtype === 'mpeg' ? 'mp3' : subtype?.replace(/^x-/, '');
	return `media-${index}.${ext}`;
}

function assign(asset: PreparedAsset, url: string) {
	for (const attr of asset.attributes) attr.value = url;
}

// Keep the first occurrence usable even in a viewer that blocks scripts.
const hydrate =
	'<script id="ck-copies">(()=>{const sources=new Map(Array.from(document.querySelectorAll("[data-ck-source]"),el=>[el.dataset.ckSource,el.getAttribute("src")]));for(const el of document.querySelectorAll("[data-ck-copy]")){const src=sources.get(el.dataset.ckCopy);if(src)el.setAttribute("src",src)}})()</script>';
function compact(prepared: Prepared, deduplicate: boolean) {
	if (!deduplicate) return prepared.serialize();
	const undo: Array<() => void> = [];
	for (const [index, asset] of prepared.assets.entries()) {
		const refs = asset.attributes.filter(
			(attr) => attr.name === 'src' && attr.value.startsWith('data:'),
		);
		if (refs.length < 2) continue;
		const first = refs[0];
		const owner = first && prepared.owners.get(first);
		if (!owner) continue;
		owner.attrs.push({ name: 'data-ck-source', value: String(index) });
		undo.push(() => owner.attrs.pop());
		for (const attr of refs.slice(1)) {
			const value = attr.value;
			attr.name = 'data-ck-copy';
			attr.value = String(index);
			undo.push(() => {
				attr.name = 'src';
				attr.value = value;
			});
		}
	}
	const html = prepared.serialize();
	for (const restore of undo) restore();
	return undo.length ? html.replace(/<script>|<\/body>/, (match) => hydrate + match) : html;
}

async function archive(prepared: Prepared) {
	const { zipSync } = await import('fflate');
	const files: Record<string, Uint8Array> = {};
	for (const [index, asset] of prepared.assets.entries()) {
		const path = `assets/${fileName(asset, index)}`;
		files[path] = asset.bytes;
		assign(asset, path);
	}
	return Buffer.from(
		zipSync({ ...files, 'index.html': Buffer.from(prepared.serialize()) }, { level: 6 }),
	);
}

function selected<T extends { fallback?: 'link' | 'throw' | 'omit' }>(
	value: boolean | T | undefined,
) {
	return value === false
		? false
		: { fallback: 'throw' as const, ...(typeof value === 'object' ? value : {}) };
}

/** Package trusted CordKit HTML. Storage is used only when explicitly supplied. */
export async function packageTranscript(html: string, options: PackageOptions = {}) {
	return packageExport(html, { ...options, mode: options.mode ?? 'offline' });
}

export function validateExport(options: PackageOptions, returnType?: string) {
	const {
		mode = options.saveImages || options.saveMedia ? 'offline' : 'online',
		maxOutputBytes: limit = Number.MAX_SAFE_INTEGER,
		signal,
		storage,
	} = options;
	const threshold = storage?.uploadAbove ?? 2 * 1024 * 1024;
	if (
		!Number.isSafeInteger(limit) ||
		limit < 1 ||
		!Number.isSafeInteger(threshold) ||
		threshold < 0
	)
		throw new RangeError('Invalid export size limit.');
	signal?.throwIfAborted();
	if (!['online', 'offline', 'hosted', 'hybrid', 'auto', 'archive'].includes(mode))
		throw new Error('Invalid export mode.');
	if ((mode === 'hosted' || mode === 'hybrid') && !storage)
		throw new Error('Provide a storage adapter.');

	if (returnType === 'string' && (mode === 'auto' || mode === 'archive'))
		throw new TypeError('ZIP output requires a buffer or attachment.');
	return { mode, limit, threshold };
}

// With no explicit mode, preserve the original opt-in asset selection and fallback policies.
export async function packageExport(html: string, options: PackageOptions) {
	const { mode, limit, threshold } = validateExport(options);
	const { signal, storage } = options;
	const uploadedKeys: string[] = [];
	const report: ExportReport = {
		mode: 'online',
		inputBytes: Buffer.byteLength(html),
		outputBytes: 0,
		assetBytes: 0,
		originalAssetBytes: 0,
		uniqueAssets: 0,
		references: 0,
		failed: 0,
		uploadedKeys,
	};
	function finish(chosen: ExportReport['mode'], buffer: Buffer) {
		signal?.throwIfAborted();
		if (buffer.length > limit) throw new RangeError('Transcript exceeds maxOutputBytes.');
		const result = {
			...report,
			mode: chosen,
			outputBytes: buffer.length,
			uploadedKeys: [...uploadedKeys],
		};
		options.onReport?.(result);
		return {
			format: chosen === 'archive' ? ('zip' as const) : ('html' as const),
			buffer,
			report: result,
		};
	}
	if (mode === 'online') return finish(mode, Buffer.from(html));
	const prepared = options.mode
		? await prepareAssets(
				html,
				{
					...options,
					saveImages: selected(options.saveImages),
					saveMedia: selected(options.saveMedia),
				},
				true,
			)
		: await prepareAssets(html, options);
	const { assets } = prepared;
	report.failed = prepared.failed;
	report.originalAssetBytes = prepared.inputBytes;
	report.uniqueAssets = assets.length;
	for (const asset of assets) {
		report.assetBytes += asset.bytes.length;
		report.references += asset.attributes.length;
	}
	const serialize = () =>
		Buffer.from(compact(prepared, options.deduplicate ?? options.mode !== undefined));
	if (mode === 'offline' || mode === 'auto') {
		for (const asset of assets) inline(asset);
		const buffer = serialize();
		if (mode === 'offline' || buffer.length <= limit) return finish('offline', buffer);
	}
	if (mode === 'archive' || mode === 'auto') {
		const buffer = await archive(prepared);
		if (mode === 'archive' || buffer.length <= limit || !storage) return finish('archive', buffer);
	}
	if (!storage) throw new Error('Provide a storage adapter.');
	const { adapter } = storage;
	try {
		const pending = assets
			.map((asset, index) => ({ asset, index }))
			.sort((a, b) => b.asset.bytes.length - a.asset.bytes.length);
		if (mode === 'auto') {
			for (const asset of assets) assign(asset, '');
			if (Buffer.byteLength(prepared.serialize()) > limit)
				throw new RangeError('Transcript exceeds maxOutputBytes even without assets.');
			for (const asset of assets) inline(asset);
		}
		let remaining = report.assetBytes;
		for (const { asset, index } of pending) {
			if (mode === 'hybrid' && asset.bytes.length <= threshold) {
				inline(asset);
				continue;
			}
			signal?.throwIfAborted();
			const stored = await adapter.upload({
				name: fileName(asset, index),
				contentType: asset.mime,
				bytes: asset.bytes,
				...(signal && { signal }),
			});
			uploadedKeys.push(stored.key);
			assign(asset, checkedUrl(stored.url));
			remaining -= asset.bytes.length;
			if (mode === 'auto' && (remaining * 4) / 3 < limit) {
				const buffer = serialize();
				if (buffer.length <= limit) return finish('hybrid', buffer);
			}
		}
		return finish(mode === 'hosted' ? 'hosted' : 'hybrid', serialize());
	} catch (error) {
		const failed: unknown[] = [];
		for (const key of uploadedKeys) {
			try {
				await adapter.delete(key);
			} catch (reason) {
				failed.push(reason);
			}
		}
		if (failed.length)
			throw new AggregateError([error, ...failed], 'Export and storage cleanup failed.');
		throw error;
	}
}
