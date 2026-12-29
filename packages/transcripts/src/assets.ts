import { createHash } from 'node:crypto';
import type { DefaultTreeAdapterTypes } from 'parse5';

interface DownloadOptions {
	maxBytes?: number;
	totalBytes?: number;
	timeoutMs?: number;
	onError?: (url: string, error: unknown) => void;
	fallback?: 'link' | 'omit' | 'throw';
}

export interface ArchiveImages extends DownloadOptions {
	compression?:
		| 'auto'
		| { width?: number; quality?: number; format?: 'webp' | 'avif'; preserveAnimation?: boolean };
}

export interface ArchiveMedia extends DownloadOptions {
	audio?: boolean;
	video?: boolean;
	transform?: MediaTransform;
}

export interface ArchiveAssetOptions {
	saveImages?: boolean | ArchiveImages;
	saveMedia?: boolean | ArchiveMedia;
	signal?: AbortSignal;
}

const mimeTypes = {
	image: /^image\/(png|jpeg|gif|webp|avif)$/,
	audio: /^audio\/(ogg|opus|mpeg|mp3|wav|x-wav|webm|mp4|aac|flac|x-m4a)$/,
	video: /^video\/(mp4|webm|ogg|quicktime|x-m4v)$/,
};
type Kind = keyof typeof mimeTypes;

function budget(options: DownloadOptions, kind: 'image' | 'media') {
	const image = kind === 'image';
	const maxBytes = options.maxBytes ?? (image ? 8 : 32) * 1024 * 1024;
	const remaining = options.totalBytes ?? (image ? 32 : 96) * 1024 * 1024;
	const timeoutMs = options.timeoutMs ?? (image ? 10000 : 30000);
	for (const limit of [maxBytes, remaining, timeoutMs]) {
		if (!Number.isSafeInteger(limit) || limit < 0) throw new RangeError(`Invalid ${kind} limit.`);
	}
	return { options, maxBytes, remaining, timeoutMs };
}

async function download(
	url: string,
	kind: Kind,
	maxBytes: number,
	timeoutMs: number,
	signal?: AbortSignal,
) {
	const remote = new URL(url);
	const proxy =
		/^images-ext-[12]\.discordapp\.net$/.test(remote.hostname) &&
		remote.pathname.startsWith('/external/');
	if (
		remote.protocol !== 'https:' ||
		remote.port ||
		remote.username ||
		remote.password ||
		(!proxy && !['cdn.discordapp.com', 'media.discordapp.net'].includes(remote.hostname))
	) {
		throw new Error(
			'Only Discord CDN or Discord media proxy URLs can be downloaded automatically.',
		);
	}
	if (maxBytes <= 0) throw new RangeError('Archive asset budget exhausted.');
	const timeout = AbortSignal.timeout(timeoutMs);
	const response = await fetch(remote, {
		redirect: 'error',
		signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
	});
	const mime = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
	if (response.status !== 200 || !response.body || !mimeTypes[kind].test(mime)) {
		await response.body?.cancel();
		throw new Error(`Expected a complete Discord ${kind} response.`);
	}
	if (Number(response.headers.get('content-length')) > maxBytes) {
		await response.body.cancel();
		throw new RangeError('Archive asset exceeds byte limit.');
	}
	const chunks: Uint8Array[] = [];
	let size = 0;
	const reader = response.body.getReader();
	while (true) {
		const part = await reader.read();
		if (part.done) break;
		size += part.value.byteLength;
		if (size > maxBytes) {
			await reader.cancel();
			throw new RangeError('Archive asset exceeds byte limit.');
		}
		chunks.push(part.value);
	}
	if (!size) throw new Error('Empty Discord media response.');
	return { mime, bytes: Buffer.concat(chunks, size) };
}

async function compress(input: AssetData, options: NonNullable<ArchiveImages['compression']>) {
	const auto = options === 'auto';
	const {
		width = 1920,
		quality = 82,
		format = 'webp',
		preserveAnimation = true,
	} = auto ? {} : options;
	const { default: sharp } = await import('sharp');
	const image = sharp(input.bytes, { limitInputPixels: 40_000_000 });
	const metadata = await image.metadata();
	if (preserveAnimation && (metadata.pages ?? 1) > 1) return input;
	if (auto && input.bytes.length < 4096 && (metadata.width ?? 0) <= width) return input;
	const bytes = await image
		.rotate()
		.resize({ width, withoutEnlargement: true })
		.toFormat(format, { quality })
		.toBuffer();
	return auto && bytes.length >= input.bytes.length ? input : { mime: `image/${format}`, bytes };
}

type Element = DefaultTreeAdapterTypes.Element;
interface Resource {
	kind: Kind;
	attributes: Element['attrs'];
	limits: ReturnType<typeof budget>;
}

export interface PreparedAsset extends AssetData {
	attributes: Element['attrs'];
}
export interface AssetData {
	mime: string;
	bytes: Buffer;
}
export type MediaTransform = (
	input: AssetData,
	options: { maxBytes: number; signal?: AbortSignal },
) => Promise<AssetData>;

function assetId(data: AssetData) {
	return `${data.mime}:${createHash('sha256').update(data.bytes).digest('hex')}`;
}
function decode(url: string, kind: Kind, max: number) {
	const comma = url.indexOf(',');
	const header = url.slice(0, comma);
	const mime = header.slice(5, -7);
	if (comma < 0 || !header.endsWith(';base64') || !mimeTypes[kind].test(mime))
		throw new Error('Unsupported embedded asset.');
	if (url.length - comma - 1 > 4 * Math.ceil(max / 3))
		throw new RangeError('Embedded asset exceeds byte limit.');
	const bytes = Buffer.from(url.slice(comma + 1), 'base64');
	if (!bytes.length || bytes.length > max) throw new RangeError('Invalid embedded asset size.');
	return { bytes, mime };
}

interface PreparedDocument {
	assets: PreparedAsset[];
	owners: Map<Element['attrs'][number], Element>;
	serialize: () => string;
	inputBytes: number;
	failed: number;
}
export async function prepareAssets(
	html: string,
	options: ArchiveAssetOptions,
	packaging = false,
): Promise<PreparedDocument> {
	const { saveImages, saveMedia, signal } = options;
	signal?.throwIfAborted();
	const images = typeof saveImages === 'object' ? saveImages : undefined;
	const media = typeof saveMedia === 'object' ? saveMedia : undefined;
	const imageBudget = saveImages ? budget(images ?? {}, 'image') : undefined;
	const mediaBudget = saveMedia ? budget(media ?? {}, 'media') : undefined;
	const { parse, serialize } = await import('parse5');
	const document = parse(html);
	const owners = new Map<Element['attrs'][number], Element>();
	const sources = new Map<string, Resource>();
	const originalSources = new Map<string, string>();
	// A previously compacted export may itself be the input to a ZIP or hosted export.
	function restore(node: Element) {
		const marker = node.attrs.find((a) => a.name === 'data-ck-source' || a.name === 'data-ck-copy');
		if (!marker) return;
		if (marker.name === 'data-ck-source') {
			const src = node.attrs.find((a) => a.name === 'src');
			if (src) originalSources.set(marker.value, src.value);
			node.attrs.splice(node.attrs.indexOf(marker), 1);
		} else {
			const src = originalSources.get(marker.value);
			if (!src) throw new Error('Missing media source in compact transcript.');
			marker.name = 'src';
			marker.value = src;
		}
	}
	function add(node: Element, key: string, kind: Kind, limits: Resource['limits'] | undefined) {
		if (!limits) return;
		const attr = node.attrs.find((item) => item.name === key);
		if (!attr?.value || attr.value === 'data:,' || (!packaging && attr.value.startsWith('data:')))
			return;
		const id = `${kind}:${attr.value}`;
		const group = sources.get(id) ?? { kind, attributes: [], limits };
		owners.set(attr, node);
		group.attributes.push(attr);
		sources.set(id, group);
	}
	function visit(parent: DefaultTreeAdapterTypes.ParentNode) {
		for (const node of [...parent.childNodes]) {
			if (!('tagName' in node)) continue;
			if (packaging) {
				if (
					node.tagName === 'script' &&
					node.attrs.some((a) => a.name === 'id' && a.value === 'ck-copies')
				) {
					parent.childNodes.splice(parent.childNodes.indexOf(node), 1);
					continue;
				}
				restore(node);
			}
			if (node.tagName === 'link') {
				const rel = node.attrs.find((attr) => attr.name === 'rel')?.value;
				const as = node.attrs.find((attr) => attr.name === 'as')?.value;
				if (
					rel === 'preload' &&
					((imageBudget && as === 'image') ||
						(mediaBudget &&
							((as === 'video' && media?.video !== false) ||
								(as === 'audio' && media?.audio !== false))))
				) {
					parent.childNodes.splice(parent.childNodes.indexOf(node), 1);
					continue;
				}
				if (rel === 'icon') add(node, 'href', 'image', imageBudget);
			} else if (node.tagName === 'img') add(node, 'src', 'image', imageBudget);
			else if (node.tagName === 'video') {
				const videoBudget = media?.video === false ? undefined : mediaBudget;
				add(node, 'src', 'video', videoBudget);
				add(node, 'poster', 'image', imageBudget ?? videoBudget);
			} else if (node.tagName === 'audio' && media?.audio !== false)
				add(node, 'src', 'audio', mediaBudget);
			visit(node);
		}
	}
	visit(document);
	const assets = new Map<string, PreparedAsset>();
	const originals = new Map<string, PreparedAsset>();
	let inputBytes = 0;
	let failed = 0;
	for (const { kind, attributes, limits } of sources.values()) {
		const url = attributes[0]?.value;
		if (!url) continue;
		signal?.throwIfAborted();
		try {
			const compression = kind === 'image' ? images?.compression : undefined;
			const transform = kind === 'image' ? undefined : media?.transform;
			const copies = packaging ? 1 : attributes.length;
			const allowed = Math.floor(limits.remaining / copies);
			if (!allowed && (!packaging || !url.startsWith('data:')))
				throw new RangeError('Archive asset budget exhausted.');
			const max =
				packaging || compression || transform
					? limits.maxBytes
					: Math.min(allowed, limits.maxBytes);
			const input = url.startsWith('data:')
				? decode(url, kind, max)
				: await download(url, kind, max, limits.timeoutMs, signal);
			inputBytes += input.bytes.length;
			// Different signed CDN URLs can carry the same bytes. Avoid a second encode.
			const originalId = packaging ? assetId(input) : undefined;
			const duplicate = originalId && originals.get(originalId);
			if (duplicate) {
				for (const attr of attributes) duplicate.attributes.push(attr);
				continue;
			}
			const { mime, bytes } = compression
				? await compress(input, compression)
				: transform
					? await transform(input, { maxBytes: limits.maxBytes, ...(signal && { signal }) })
					: input;
			signal?.throwIfAborted();
			if (!mimeTypes[kind].test(mime) || !bytes.length || bytes.length > limits.maxBytes)
				throw new RangeError('Invalid converted asset.');
			const id =
				originalId && bytes === input.bytes && mime === input.mime
					? originalId
					: assetId({ mime, bytes });
			const existing = assets.get(id);
			const cost = existing && packaging ? 0 : bytes.length * copies;
			if (cost > limits.remaining) throw new RangeError('Archive asset budget exceeded.');
			limits.remaining -= cost;
			const asset = existing ?? { mime, bytes, attributes };
			if (existing) for (const attr of attributes) existing.attributes.push(attr);
			else assets.set(id, asset);
			if (originalId) originals.set(originalId, asset);
		} catch (error) {
			signal?.throwIfAborted();
			failed++;
			limits.options.onError?.(url, error);
			if (limits.options.fallback === 'throw') throw error;
			if (limits.options.fallback === 'omit') for (const attr of attributes) attr.value = 'data:,';
		}
	}
	signal?.throwIfAborted();
	return {
		owners,
		assets: [...assets.values()],
		serialize: () => serialize(document),
		inputBytes,
		failed,
	};
}

export function inline(asset: PreparedAsset) {
	const src = `data:${asset.mime};base64,${asset.bytes.toString('base64')}`;
	for (const attr of asset.attributes) attr.value = src;
}

/** Inline selected assets from trusted CordKit HTML. This does not sanitize HTML. */
export async function embedTranscriptAssets(
	html: string,
	options: ArchiveAssetOptions,
): Promise<string> {
	options.signal?.throwIfAborted();
	if (!options.saveImages && !options.saveMedia) return html;
	const prepared = await prepareAssets(html, options);
	for (const asset of prepared.assets) inline(asset);
	return prepared.serialize();
}
