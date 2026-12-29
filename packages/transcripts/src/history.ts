import { MessageFlags, MessageType } from 'discord-api-types/v10';
import type { DiscordMessageSource, ExportOptions, TranscriptChannel } from './discord';

export interface Values<T> {
	values(): IterableIterator<T>;
}
export interface MessageManager<M> {
	fetch(options: {
		limit: number;
		before?: string;
		after?: string;
		cache: false;
	}): Promise<Values<M>>;
}
export interface ThreadSource {
	name: string;
	messageCount: number | null;
	messages?: Values<DiscordMessageSource> | MessageManager<DiscordMessageSource>;
	preview?: Pick<DiscordMessageSource, 'content' | 'author' | 'flags'> | null;
}
export interface History {
	name: string;
	messageCount: number | null;
	rows: DiscordMessageSource[];
	preview?: ThreadSource['preview'];
	status?: 'unavailable' | 'partial' | 'empty' | 'metadata';
}
type RangeOptions = Pick<
	ExportOptions,
	| 'from'
	| 'until'
	| 'limit'
	| 'before'
	| 'after'
	| 'signal'
	| 'threadLimit'
	| 'filter'
	| 'includeBots'
	| 'includeSystemMessages'
	| 'groupWindowMs'
	| 'strictThreads'
	| 'onThreadIssue'
>;

export function isSystem(message: { system?: boolean; type?: number }) {
	const type = message.type ?? MessageType.Default;
	return (
		message.system ??
		![
			MessageType.Default,
			MessageType.Reply,
			MessageType.ChatInputCommand,
			MessageType.ContextMenuCommand,
		].includes(type)
	);
}
export function isEphemeral(message: { flags?: { bitfield: number } }) {
	return Boolean((message.flags?.bitfield ?? 0) & MessageFlags.Ephemeral);
}
export function compareIds(a: string, b: string) {
	return a.length - b.length || a.localeCompare(b);
}
export function validateRange(options: RangeOptions) {
	const limit = options.limit ?? -1;
	if (
		options.groupWindowMs !== undefined &&
		(!Number.isSafeInteger(options.groupWindowMs) || options.groupWindowMs < 0)
	)
		throw new RangeError('Invalid message grouping window.');
	if (options.before && options.after && compareIds(options.before, options.after) <= 0)
		throw new RangeError('Invalid message ID range.');
	if (!Number.isSafeInteger(limit) || limit < -1) throw new RangeError('Invalid message limit.');
	if (
		options.threadLimit !== undefined &&
		(!Number.isSafeInteger(options.threadLimit) || options.threadLimit < 0)
	)
		throw new RangeError('Invalid thread limit.');
	if (
		(options.from && !Number.isFinite(options.from.getTime())) ||
		(options.until && !Number.isFinite(options.until.getTime())) ||
		(options.from && options.until && options.from >= options.until)
	)
		throw new RangeError('Invalid transcript date range.');
	return limit;
}
function restricted(options: RangeOptions) {
	return Boolean(
		options.from ||
			options.until ||
			options.filter ||
			options.before ||
			options.after ||
			options.includeBots === false ||
			options.includeSystemMessages === false,
	);
}
export function inRange(item: DiscordMessageSource, options: RangeOptions) {
	return (
		!isEphemeral(item) &&
		(options.includeBots !== false || !item.author.bot) &&
		(options.includeSystemMessages !== false || !isSystem(item)) &&
		(!options.before || compareIds(item.id, options.before) < 0) &&
		(!options.after || compareIds(item.id, options.after) > 0) &&
		(!options.from || item.createdTimestamp >= options.from.getTime()) &&
		(!options.until || item.createdTimestamp < options.until.getTime())
	);
}

export async function collect<M extends DiscordMessageSource>(
	manager: MessageManager<M>,
	options: RangeOptions,
	limit: number,
	onProgress?: (count: number) => void,
	messages = new Map<string, M>(),
	coverage?: { seen: Set<string>; truncated: boolean },
) {
	let before = options.before;
	let skipping = false;
	while (limit < 0 || messages.size < limit) {
		options.signal?.throwIfAborted();
		const count = limit < 0 || skipping ? 100 : Math.min(100, limit - messages.size);
		const page = await manager.fetch({ limit: count, cache: false, ...(before && { before }) });
		options.signal?.throwIfAborted();
		const batch = [...page.values()].sort((a, b) => compareIds(b.id, a.id));

		const oldest = batch.at(-1);
		if (!oldest) break;
		if (before && compareIds(oldest.id, before) >= 0)
			throw new Error('Discord pagination stalled.');
		const previous = messages.size;
		for (const item of batch) {
			coverage?.seen.add(item.id);
			if (!inRange(item, options)) continue;
			if (limit >= 0 && messages.size >= limit) {
				if (coverage && !messages.has(item.id)) coverage.truncated = true;
				continue;
			}
			messages.set(item.id, item);
		}
		skipping = messages.size - previous < batch.length;
		onProgress?.(messages.size);
		if (
			batch.length < count ||
			(options.after && compareIds(oldest.id, options.after) <= 0) ||
			(options.from && oldest.createdTimestamp < options.from.getTime())
		)
			break;
		before = oldest.id;
	}
	return messages;
}
export async function selectRows<M extends DiscordMessageSource>(
	source: Values<M>,
	options: RangeOptions,
	limit: number,
) {
	const unique = new Map<string, M>();
	for (const item of source.values()) {
		options.signal?.throwIfAborted();
		if (inRange(item, options)) unique.set(item.id, item);
	}
	const ordered = [...unique.values()].sort(
		(a, b) => a.createdTimestamp - b.createdTimestamp || compareIds(a.id, b.id),
	);
	const rows: M[] = [];
	for (const item of ordered.slice(limit < 0 ? 0 : Math.max(0, ordered.length - limit))) {
		options.signal?.throwIfAborted();
		if (!options.filter || (await options.filter(item))) rows.push(item);
	}
	options.signal?.throwIfAborted();
	return rows;
}

// Uncached discord.js threads must be looked up by the starter message ID.
// Check the parent before reading anything from an additional channel.
function isChild(value: unknown, parentId: string): value is ThreadSource {
	return (
		typeof value === 'object' &&
		value !== null &&
		'parentId' in value &&
		value.parentId === parentId &&
		'name' in value &&
		typeof value.name === 'string' &&
		'messageCount' in value &&
		(typeof value.messageCount === 'number' || value.messageCount === null) &&
		'messages' in value &&
		typeof value.messages === 'object' &&
		value.messages !== null &&
		'fetch' in value.messages &&
		typeof value.messages.fetch === 'function'
	);
}
export async function readThread(
	message: DiscordMessageSource,
	channel: TranscriptChannel,
	options: RangeOptions,
): Promise<History | undefined> {
	const limit = options.threadLimit ?? 0;
	let thread = message.thread;
	if (!thread && !message.hasThread) return;
	let source = thread?.messages;
	const provided =
		source && 'values' in source
			? new Map(Array.from(source.values(), (row) => [row.id, row]))
			: undefined;
	const fetched = new Map<string, DiscordMessageSource>();
	let status: History['status'];
	if (limit && (!source || !('values' in source))) {
		try {
			if (!source && message.hasThread) {
				const found = await channel.client?.channels.fetch(message.id);
				options.signal?.throwIfAborted();
				if (isChild(found, channel.id)) {
					thread = found;
					source = found.messages;
				}
			}
			if (source && 'fetch' in source) {
				const coverage = { seen: new Set<string>(), truncated: false };
				await collect(source, options, limit, undefined, fetched, coverage);
				// Discord's messageCount covers all replies, including those excluded by the export.
				const bounded = options.before || options.after || options.from || options.until;
				const count = thread?.messageCount;
				if (
					coverage.truncated ||
					(count != null && !bounded && coverage.seen.size < count) ||
					(fetched.size === limit && (count == null || (bounded && count > coverage.seen.size)))
				)
					status = 'partial';
			} else status = 'unavailable';
		} catch (error) {
			options.signal?.throwIfAborted();
			if (options.strictThreads) throw error;
			status = fetched.size ? 'partial' : 'unavailable';
		}
		source = fetched;
	}
	if (status === 'unavailable' && options.strictThreads)
		throw new Error(`Thread history unavailable for message ${message.id}`);
	if (!thread && !status) status = 'metadata';
	const supplied = provided ?? (source && 'values' in source ? source : undefined);
	const rows = supplied ? await selectRows(supplied, options, limit || -1) : [];
	if (
		provided &&
		((thread?.messageCount != null && thread.messageCount > provided.size) ||
			(limit &&
				provided.size > limit &&
				[...provided.values()].filter((row) => inRange(row, options)).length > limit))
	)
		status = 'partial';
	if (status === 'partial' || status === 'unavailable')
		options.onThreadIssue?.({ messageId: message.id, status, exported: rows.length });
	const preview =
		!restricted(options) && !supplied && thread?.preview && !isEphemeral(thread.preview)
			? thread.preview
			: undefined;
	if (!status && !rows.length && !preview)
		status = supplied || thread?.messageCount === 0 ? 'empty' : 'metadata';
	return {
		name: thread?.name ?? `#${message.id}`,
		messageCount: restricted(options) ? rows.length : (thread?.messageCount ?? null),
		rows,
		preview,
		...(status && { status }),
	};
}
