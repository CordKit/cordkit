import {
	ButtonStyle,
	ComponentType,
	MenuActionItemStyle,
	type MessageComponent,
} from '@cordkit/core';
import type { DiscordMessageSource, ExportOptions } from './discord';

export interface Attachment {
	id?: string;
	proxyURL?: string;
	url: string;
	name: string | null;
	contentType?: string | null;
	size: number;
	width?: number | null;
	height?: number | null;
	duration?: number | null;
	waveform?: string | null;
	description?: string | null;
	spoiler?: boolean;
}
export function safeUrl(value?: string | null) {
	if (!value) return undefined;
	try {
		const url = new URL(value);
		if (url.username || url.password) return undefined;
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
	} catch {
		return undefined;
	}
}

interface ResolvedFile {
	attachment: Attachment;
	src: string | undefined;
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Discord embeds, Components V2 and file links can all reference the same upload.
export class MessageFiles {
	readonly entries: ResolvedFile[] = [];
	readonly #urls = new Map<string, ResolvedFile>();
	readonly #ids = new Map<string, ResolvedFile>();
	readonly #used = new Set<Attachment>();
	add(attachment: Attachment, src: string | undefined) {
		const item = { attachment, src };
		this.entries.push(item);
		this.#urls.set(attachment.url, item);
		if (attachment.proxyURL) this.#urls.set(attachment.proxyURL, item);
		if (attachment.id) this.#ids.set(attachment.id, item);
		if (attachment.name) this.#urls.set(`attachment://${attachment.name}`, item);
	}
	get firstName() {
		const item = this.entries.find(({ src }) => src);
		if (!item || item.attachment.spoiler || item.attachment.name?.startsWith('SPOILER_'))
			return undefined;
		return item.attachment.name;
	}
	used(attachment: Attachment) {
		return this.#used.has(attachment);
	}
	#find(url?: string | null, proxy?: string | null) {
		return (url ? this.#urls.get(url) : undefined) ?? (proxy ? this.#urls.get(proxy) : undefined);
	}
	media(url?: string | null, proxy?: string, inline = true) {
		const item = this.#find(url, proxy);
		if (!item) return safeUrl(proxy) ?? safeUrl(url);
		if (inline) this.#used.add(item.attachment);
		return item.src;
	}
	components(source: DiscordMessageSource['components']) {
		if (!source?.length) return;
		const components = source.map((component) =>
			'toJSON' in component ? component.toJSON() : component,
		);
		// The React renderer validates the runtime component data, including unknown types.
		if (!this.entries.length) return components as readonly MessageComponent[];
		const encoded = JSON.stringify(components, (_key, value: unknown) => {
			if (!record(value)) return value;
			const media = value.media ?? value.file;
			if (record(media) && typeof media.url === 'string') {
				const item =
					(typeof media.attachment_id === 'string'
						? this.#ids.get(media.attachment_id)
						: undefined) ??
					this.#find(media.url, typeof media.proxy_url === 'string' ? media.proxy_url : undefined);
				if (!item) return value;
				this.#used.add(item.attachment);
				const key = value.media ? 'media' : 'file';
				if (!item.src)
					return {
						...value,
						name: undefined,
						size: undefined,
						description: undefined,
						[key]: { url: 'attachment://unavailable' },
					};
				return { ...value, [key]: { ...media, url: item.src, proxy_url: undefined } };
			}
			// A link does not render the upload inline. Keep the standalone attachment.
			if (
				typeof value.url === 'string' &&
				(value.type === ComponentType.Button || value.type === ComponentType.MenuActionItem)
			) {
				const item = this.#find(value.url);
				if (!item) return value;
				if (item.src) return { ...value, url: item.src };
				return {
					...value,
					disabled: true,
					url: undefined,
					custom_id: 'archive-unavailable',
					style:
						value.type === ComponentType.Button
							? ButtonStyle.Secondary
							: MenuActionItemStyle.Default,
				};
			}
			return value;
		});
		return JSON.parse(encoded) as readonly MessageComponent[];
	}
}

export async function resolveFiles<M extends DiscordMessageSource>(
	message: Pick<DiscordMessageSource, 'attachments'>,
	source: DiscordMessageSource,
	options: Pick<ExportOptions<M>, 'signal' | 'callbacks'>,
) {
	const files = new MessageFiles();
	for (const attachment of message.attachments?.values() ?? []) {
		options.signal?.throwIfAborted();
		const result = await options.callbacks?.resolveImageSrc?.(attachment, source);
		options.signal?.throwIfAborted();
		files.add(attachment, safeUrl(result === undefined ? attachment.url : result));
	}
	return files;
}
