import type { MediaGalleryItem, MessageComponent, ThemeInput } from '@cordkit/core';
import {
	DiscordCommand,
	DiscordComponents,
	DiscordEmbed,
	DiscordEmbedDescription,
	DiscordEmbedField,
	DiscordEmbedFields,
	DiscordEmbedFooter,
	DiscordForwardedMessage,
	DiscordMessage,
	DiscordMessages,
	DiscordPoll,
	DiscordReaction,
	DiscordReactions,
	DiscordReply,
	DiscordSystemMessage,
	DiscordThreadCard,
	DiscordVoiceMessage,
	File,
	MediaGallery,
	type MentionResolver,
	renderDiscordMarkdown,
} from '@cordkit/react';
import { type APIMessage, EmbedType, MessageFlags, MessageType } from 'discord-api-types/v10';
import type { ReactNode } from 'react';
import { fromApiMessage } from './api';
import { type Attachment, MessageFiles, resolveFiles, safeUrl } from './attachments';
import { describeEvent } from './events';
import {
	collect,
	type History,
	isEphemeral,
	isSystem,
	type MessageManager,
	readThread,
	selectRows,
	type ThreadSource,
	type Values,
	validateRange,
} from './history';
import {
	renderTicketTranscript,
	type TicketTranscript,
	type TranscriptEntry,
	type TranscriptOptions,
	type TranscriptProfile,
} from './index';
import { type PackageOptions, packageExport, validateExport } from './package';
import { AnonymousArchive } from './privacy';

interface Emoji {
	name: string | null;
	id?: string | null;
	animated?: boolean | null;
}
interface User {
	id?: string;
	username: string;
	displayName?: string;
	bot?: boolean;
	primaryGuild?: { identityEnabled?: boolean | null; tag?: string | null } | null;
	displayAvatarURL?(): string;
}
interface Embed {
	components?: DiscordMessageSource['components'];
	audio?: { url?: string | null; proxyURL?: string | null; description?: string | null } | null;
	timestamp?: string | number | Date | null;
	type?: string;
	data?: { type?: string };
	video?: { url?: string; proxyURL?: string; width?: number; height?: number } | null;
	title?: string | null;
	url?: string | null;
	color?: number | null;
	description?: string | null;
	author?: { name: string; iconURL?: string | null; url?: string | null } | null;
	thumbnail?: { url: string; proxyURL?: string } | null;
	image?: { url: string; proxyURL?: string } | null;
	fields?: readonly { name: string; value: string; inline?: boolean }[];
	footer?: { text: string; iconURL?: string | null } | null;
}

export interface DiscordMessageSource {
	id: string;
	createdTimestamp: number;
	author: User;
	member?: { displayName: string; displayHexColor: string } | null;
	content: string;
	editedTimestamp?: number | null;
	system?: boolean;
	type?: number;
	pinned?: boolean;
	flags?: { bitfield: number };
	messageSnapshots?: Values<
		Pick<
			DiscordMessageSource,
			| 'content'
			| 'attachments'
			| 'components'
			| 'embeds'
			| 'createdTimestamp'
			| 'flags'
			| 'stickers'
		>
	>;
	guildTag?: string;
	embeds?: readonly Embed[];
	components?: readonly (MessageComponent | { toJSON(): unknown })[];
	attachments?: Values<Attachment>;
	stickers?: Values<{ id: string; name: string; format?: number }>;
	reactions?: {
		cache: Values<{
			emoji: Emoji;
			me?: boolean;
			count: number;
		}>;
	};
	reference?: {
		deleted?: boolean;
		messageId?: string | null | undefined;
		channelId?: string | null | undefined;
	} | null;
	hasThread?: boolean;
	thread?: ThreadSource | null;
	interaction?: { commandName: string; user?: User } | null;
	interactionMetadata?: { user: User; type: number } | null;
	poll?: {
		question: { text: string | null };
		expiresAt?: Date | null;
		resultsFinalized?: boolean;
		answers: Values<{
			id?: number;
			text: string | null;
			voteCount: number;
			selected?: boolean;
			emoji?: Emoji | null;
		}>;
		allowMultiselect: boolean;
	} | null;
	mentions?: {
		users: { get(id: string): User | undefined };
		roles: { get(id: string): { name: string } | undefined };
		channels?: { get(id: string): { id: string; name?: string | null } | undefined };
	};
}

export interface TranscriptChannel {
	client?: { channels: { fetch(id: string): Promise<unknown> } };
	topic?: string | null;
	id: string;
	name: string | null;
	guild?: { name: string; iconURL(): string | null } | null;
}

type Awaitable<T> = T | Promise<T>;
type Lookup = (
	id: string,
) => Awaitable<
	string | { name?: string | null; displayName?: string; username?: string } | null | undefined
>;
export interface ExportOptions<M extends DiscordMessageSource = DiscordMessageSource>
	extends TranscriptOptions,
		PackageOptions {
	title?: string;
	status?: string;
	filename?: string;
	footerText?: string;
	archivedAt?: Date;
	poweredBy?: boolean;
	limit?: number;
	before?: string;
	after?: string;
	from?: Date;
	until?: Date;
	timeZone?: string;
	language?: string;
	showParticipants?: boolean;
	profiles?: boolean;
	threadLimit?: number;
	strictThreads?: boolean;
	onThreadIssue?: (issue: {
		messageId: string;
		status: 'partial' | 'unavailable';
		exported: number;
	}) => void;
	includeBots?: boolean;
	includeSystemMessages?: boolean;
	showReactions?: boolean;
	showTopic?: boolean;
	showEmbeds?: boolean;
	groupWindowMs?: number;
	hour12?: boolean;
	showSeconds?: boolean;
	filter?: (message: DiscordMessageSource) => Awaitable<boolean>;
	onProgress?: (fetched: number) => void;
	callbacks?: {
		resolveProfile?: (
			message: M,
		) => Awaitable<
			| Partial<
					Pick<TranscriptProfile, 'bio' | 'memberSince' | 'roles' | 'bannerColor' | 'bannerImage'>
			  >
			| undefined
		>;
		resolveMember?: (id: string) => Awaitable<DiscordMessageSource['member']>;
		resolveUser?: Lookup;
		resolveRole?: Lookup;
		resolveChannel?: Lookup;
		/** Optional JPEG still for offline playback previews. */
		resolveVideoPoster?: (
			attachment: Attachment,
			message: DiscordMessageSource,
		) => Awaitable<Uint8Array | undefined>;
		resolveTextPreview?: (
			attachment: Attachment,
			message: DiscordMessageSource,
		) => Awaitable<string | undefined>;
		resolveImageSrc?: (
			attachment: Attachment,
			message: DiscordMessageSource,
		) => Awaitable<string | null | undefined>;
	};
}

type Output = 'string' | 'buffer' | 'attachment';
type Result<T extends Output> = T extends 'string'
	? string
	: T extends 'buffer'
		? Buffer
		: { attachment: Buffer; name: string };
type Options<M extends DiscordMessageSource, T extends Output> = ExportOptions<M> & {
	returnType?: T;
};
type FetchChannel<M> = TranscriptChannel & { messages: MessageManager<M> };
function isSilent(message: DiscordMessageSource) {
	return Boolean((message.flags?.bitfield ?? 0) & MessageFlags.SuppressNotifications);
}
function apiRows(
	source: readonly APIMessage[],
	channelId: string,
	signal?: AbortSignal,
	threads?: ReadonlyMap<string, readonly APIMessage[]>,
): Values<DiscordMessageSource> {
	return {
		values: function* () {
			for (const data of source) {
				signal?.throwIfAborted();
				if (data.channel_id !== channelId)
					throw new RangeError('Discord message belongs to another channel.');
				if ((data.flags ?? 0) & MessageFlags.Ephemeral) continue;
				const row = fromApiMessage(data);
				const replies = threads?.get(row.id);
				if (replies && (row.hasThread || data.thread)) {
					if (
						data.thread &&
						(data.thread.id !== row.id ||
							('parent_id' in data.thread &&
								data.thread.parent_id != null &&
								data.thread.parent_id !== channelId))
					)
						throw new RangeError('Discord thread does not belong to this starter.');
					row.thread = {
						name: row.thread?.name ?? `#${row.id}`,
						messageCount: row.thread?.messageCount ?? null,
						messages: apiRows(replies, row.id, signal),
					};
				}
				yield row;
			}
		},
	};
}

/** Export Discord API v10 channel messages without constructing a discord.js Client. */
export function generateFromApiMessages<T extends Output = 'attachment'>(
	source: readonly APIMessage[],
	channel: TranscriptChannel,
	options: Options<DiscordMessageSource, T> & {
		threadMessages?: ReadonlyMap<string, readonly APIMessage[]>;
	} = {},
): Promise<Result<T>> {
	return generateFromMessages(
		apiRows(source, channel.id, options.signal, options.threadMessages),
		channel,
		options,
	);
}
export async function createTranscript<
	M extends DiscordMessageSource,
	T extends Output = 'attachment',
>(channel: FetchChannel<M>, options: Options<M, T> = {}): Promise<Result<T>> {
	validateExport(options, options.returnType);
	const limit = validateRange(options);
	const messages = await collect(channel.messages, options, limit, options.onProgress);
	return generateFromMessages(messages, channel, options);
}

function visibleEmbeds(
	message: Pick<DiscordMessageSource, 'embeds' | 'flags'>,
	options: Pick<ExportOptions, 'showEmbeds'>,
) {
	return options.showEmbeds === false ||
		(message.flags?.bitfield ?? 0) & MessageFlags.SuppressEmbeds
		? []
		: (message.embeds ?? []);
}

function simpleEvent(message: DiscordMessageSource, options: Pick<ExportOptions, 'showEmbeds'>) {
	return (
		isSystem(message) &&
		!message.attachments?.values().next().value &&
		!visibleEmbeds(message, options).length &&
		!message.components?.length &&
		!message.poll &&
		!message.stickers?.values().next().value &&
		!message.messageSnapshots?.values().next().value
	);
}

function emojiNode(emoji: Emoji) {
	if (!emoji.id || !/^\d{1,20}$/.test(emoji.id)) return emoji.name;
	return (
		<img
			alt={emoji.name ?? ''}
			width={18}
			height={18}
			src={`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'webp'}`}
		/>
	);
}

function snapshots(
	message: Pick<DiscordMessageSource, 'messageSnapshots'>,
	options: Pick<
		ExportOptions,
		'from' | 'until' | 'filter' | 'before' | 'after' | 'includeBots' | 'includeSystemMessages'
	>,
) {
	// Forwarded snapshots do not carry the full source message needed by an arbitrary filter.
	if (
		options.filter ||
		options.before ||
		options.after ||
		options.includeBots === false ||
		options.includeSystemMessages === false
	)
		return [];
	return Array.from(message.messageSnapshots?.values() ?? []).filter(
		(row) =>
			!isEphemeral(row) &&
			(!options.from || row.createdTimestamp >= options.from.getTime()) &&
			(!options.until || row.createdTimestamp < options.until.getTime()),
	);
}
type Members = Map<string, DiscordMessageSource['member']>;
function memberOf(message: DiscordMessageSource, members: Members) {
	return (message.author.id && members.get(message.author.id)) || message.member;
}
async function resolveNames<M extends DiscordMessageSource>(
	messages: DiscordMessageSource[],
	options: ExportOptions<M>,
	members: Members,
) {
	const callbacks = options.callbacks;
	const labels = new Map<string, string>();
	const knownUsers = new Map<string, string>();
	for (const message of messages) {
		const user = message.author;
		if (user.id)
			knownUsers.set(
				user.id,
				memberOf(message, members)?.displayName ?? user.displayName ?? user.username,
			);
	}

	const seen = new Set<string>();
	for (const message of messages) {
		const text = [
			message.content,
			...Array.from(snapshots(message, options), (snapshot) =>
				[
					snapshot.content,
					JSON.stringify(snapshot.components),
					JSON.stringify(visibleEmbeds(snapshot, options)),
				].join(' '),
			),
			JSON.stringify(visibleEmbeds(message, options)),
			JSON.stringify(message.components),
		].join(' ');
		for (const match of text.matchAll(/<(@&|@!?|#)(\d{1,20})>/g)) {
			const [, prefix, id] = match;
			if (!id) continue;
			const type = prefix === '#' ? 'channel' : prefix === '@&' ? 'role' : 'user';
			const key = type + id;
			const fallback =
				type === 'user'
					? (knownUsers.get(id) ??
						message.mentions?.users.get(id)?.displayName ??
						message.mentions?.users.get(id)?.username)
					: type === 'role'
						? message.mentions?.roles.get(id)?.name
						: message.mentions?.channels?.get(id)?.name;
			if (!seen.has(key)) {
				seen.add(key);
				const resolver =
					type === 'user'
						? callbacks?.resolveUser
						: type === 'role'
							? callbacks?.resolveRole
							: callbacks?.resolveChannel;
				options.signal?.throwIfAborted();
				const resolved = await resolver?.(id);
				const label =
					typeof resolved === 'string'
						? resolved
						: (resolved?.displayName ?? resolved?.username ?? resolved?.name);
				if (label) labels.set(key, label);
			}
			if (!labels.has(key) && fallback) labels.set(key, fallback);
		}
	}
	const resolveMention: MentionResolver = ({ type, id }) => {
		const label = labels.get(type + id);
		return label ? { label } : undefined;
	};
	return resolveMention;
}

function replyHeader(
	message: DiscordMessageSource,
	included: Map<string, DiscordMessageSource>,
	members: Members,
	resolveMention: MentionResolver,
	options: Pick<ExportOptions, 'showEmbeds' | 'language'>,
	filesByMessage: ReadonlyMap<DiscordMessageSource, MessageFiles>,
) {
	const target = included.get(message.reference?.messageId ?? '');
	if (target && !message.messageSnapshots?.values().next().value) {
		const avatar = safeUrl(target.author.displayAvatarURL?.());
		const member = memberOf(target, members);
		const color = member?.displayHexColor;
		const snippet: string =
			target.content ||
			visibleEmbeds(target, options)[0]?.title ||
			target.poll?.question.text ||
			filesByMessage.get(target)?.firstName ||
			`#${target.id}`;
		return (
			<DiscordReply
				author={member?.displayName ?? target.author.displayName ?? target.author.username}
				{...(avatar && { avatar })}
				{...(color && color !== '#000000' && { roleColor: color })}
			>
				<a className="archive-jump" href={`#msg-${target.id}`}>
					{snippet
						.replace(/^(?:#{1,3}|[-*+]|>{1,3}|-#)\s+/gm, '')
						.replace(/(__|~~|\*\*)(.+?)\1/g, '$2')
						.replace(/(?:^|\s)_(.+?)_(?=\s|$)/g, ' $1')
						.replace(/\x60{3}[\s\S]*?\x60{3}/g, '…')
						.replace(/\s+/g, ' ')
						.replace(/\|\|.*?\|\|/gs, '[spoiler]')
						.replace(/<(@&|@!?|#)(\d{1,20})>/g, (_: string, prefix: string, id: string) => {
							const type = prefix === '#' ? 'channel' : prefix === '@&' ? 'role' : 'user';
							const label = resolveMention({ type, id })?.label ?? id;
							return (type === 'channel' ? '#' : '@') + label;
						})
						.replace(/\x60([^\x60]+)\x60/g, '$1')
						.slice(0, 200)}
				</a>
			</DiscordReply>
		);
	}
	if (message.type === MessageType.Reply && !target) {
		const pl = options.language?.startsWith('pl');
		if (message.reference?.deleted)
			return (
				<DiscordReply deleted>
					{pl ? 'Oryginalna wiadomość została usunięta' : 'Original message was deleted'}
				</DiscordReply>
			);
		return (
			<DiscordReply>
				{pl ? 'Oryginalna wiadomość poza archiwum' : 'Original message outside this archive'}
			</DiscordReply>
		);
	}
	const user = message.interactionMetadata?.user ?? message.interaction?.user;
	const avatar = safeUrl(user?.displayAvatarURL?.());
	if (message.interaction)
		return (
			<DiscordCommand
				author={user?.displayName ?? user?.username}
				{...(avatar && { avatar })}
				usedLabel={user ? (options.language?.startsWith('pl') ? 'używa' : 'used') : false}
				command={`/${message.interaction.commandName}`}
			/>
		);
	if (user)
		return (
			<DiscordReply author={user.displayName ?? user.username} {...(avatar && { avatar })}>
				{options.language?.startsWith('pl') ? 'Interakcja' : 'Interaction'}
			</DiscordReply>
		);
	return undefined;
}

function archiveTime(
	options: Pick<ExportOptions, 'hour12' | 'language' | 'timeZone' | 'showSeconds'>,
) {
	return new Intl.DateTimeFormat(options.language ?? 'en', {
		timeStyle: options.showSeconds ? 'medium' : 'short',
		timeZone: options.timeZone ?? 'UTC',
		...(options.hour12 !== undefined && { hour12: options.hour12 }),
	});
}
function voiceProps(attachment: Attachment) {
	const seconds = Math.round(attachment.duration ?? 0);
	const samples = Buffer.from(attachment.waveform?.slice(0, 1024) ?? '', 'base64');
	// Match the 24 bars in DiscordVoiceMessage while retaining peaks between samples.
	const barCount = 24;
	const bars = Array.from({ length: samples.length ? barCount : 0 }, (_, i) => {
		const start = Math.floor((i * samples.length) / barCount);
		const end = Math.max(start + 1, Math.floor(((i + 1) * samples.length) / barCount));
		return Math.max(...samples.subarray(start, end));
	});
	const peak = Math.max(1, ...bars);
	return {
		duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
		...(samples.length && { waveform: bars.map((value) => Math.round((95 * value) / peak)) }),
	};
}

const GROUP_INTERVAL_MS = 7 * 60 * 1000;

function groupWithPrevious(
	message: DiscordMessageSource,
	groupStart: DiscordMessageSource | undefined,
	windowMs = GROUP_INTERVAL_MS,
) {
	if (
		!groupStart ||
		isSystem(groupStart) ||
		isSystem(message) ||
		message.hasThread ||
		message.thread ||
		message.interaction ||
		message.interactionMetadata
	)
		return false;
	if (message.reference?.messageId && message.messageSnapshots?.values().next().done !== false)
		return false;
	return (
		(message.author.id ?? message.author.username) ===
			(groupStart.author.id ?? groupStart.author.username) &&
		message.createdTimestamp - groupStart.createdTimestamp < windowMs
	);
}

function guildTagOf(user: User) {
	return user.primaryGuild?.identityEnabled ? (user.primaryGuild.tag ?? undefined) : undefined;
}

function voteLabel(count: number, locale: string) {
	const number = new Intl.NumberFormat(locale).format(count);
	if (!locale.startsWith('pl')) return number + (count === 1 ? ' vote' : ' votes');
	const plural = new Intl.PluralRules(locale).select(count);
	return number + (plural === 'one' ? ' głos' : plural === 'few' ? ' głosy' : ' głosów');
}

function pollCount(value: string | undefined) {
	if (!value || !/^\d+$/.test(value)) return undefined;
	const count = Number(value);
	return Number.isSafeInteger(count) ? count : undefined;
}

function pollResult(embed: Embed, locale: string, key: number) {
	const polish = locale.startsWith('pl');
	const fields = new Map(embed.fields?.map(({ name, value }) => [name, value.trim()]));
	const question = fields.get('poll_question_text');
	const winner = fields.get('victor_answer_text');
	const total = pollCount(fields.get('total_votes'));
	const votes = pollCount(fields.get('victor_answer_votes'));
	const share =
		total && votes !== undefined && votes <= total ? Math.round((100 * votes) / total) : undefined;
	return (
		<section key={key} className="zdc-poll archive-poll-result">
			<div className="archive-poll-status">
				<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
					<rect x="1" y="6" width="4" height="9" rx="1" />
					<rect x="6" y="1" width="4" height="14" rx="1" />
					<rect x="11" y="9" width="4" height="6" rx="1" />
				</svg>
				{polish ? 'Ankieta zakończona' : 'Poll ended'}
			</div>
			{question && <div className="zdc-poll-question">{question}</div>}
			{winner && total !== 0 && votes !== 0 && (
				<div className="archive-poll-winner">
					{share !== undefined && (
						<span aria-hidden="true" className="zdc-poll-bar" style={{ width: `${share}%` }} />
					)}
					<div>
						<small>{polish ? 'Zwycięska odpowiedź' : 'Winning answer'}</small>
						<strong>{winner}</strong>
					</div>
					{votes !== undefined && (
						<span className="zdc-poll-answer-stats">
							{voteLabel(votes, locale)}
							{share !== undefined && ` (${share}%)`}
						</span>
					)}
				</div>
			)}
			{total !== undefined && (
				<div className="zdc-poll-footer">
					{polish ? 'Łącznie: ' : 'Total: '}
					{voteLabel(total, locale)}
				</div>
			)}
		</section>
	);
}

function pollCaption(expiresAt: Date | null | undefined, now: Date, locale: string) {
	if (!expiresAt || !Number.isFinite(expiresAt.getTime())) return undefined;
	const remaining = expiresAt.getTime() - now.getTime();
	const units = [
		[86_400_000, 'day'],
		[3_600_000, 'hour'],
		[60_000, 'minute'],
	] as const;
	const [size, unit] = units.find(([ms]) => remaining >= ms) ?? units[2];
	const time = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(
		Math.max(1, Math.floor(remaining / size)),
	);
	return locale.startsWith('pl') ? `Pozostały czas: ${time}` : `${time} left`;
}

function videoSize(width?: number | null, height?: number | null, limit = 420) {
	if (!width || !height || width <= 0 || height <= 0)
		return { width: Math.min(550, width && width > 0 ? width : 550) };
	return {
		width: Math.round(Math.min(width, 550, (limit * width) / height)),
		style: { aspectRatio: `${width} / ${height}` },
	};
}

async function messageBody<M extends DiscordMessageSource>(
	message: Pick<
		DiscordMessageSource,
		| 'content'
		| 'type'
		| 'flags'
		| 'components'
		| 'embeds'
		| 'attachments'
		| 'stickers'
		| 'poll'
		| 'thread'
		| 'reactions'
		| 'messageSnapshots'
	>,
	options: ExportOptions<M>,
	resolveMention: MentionResolver,
	theme: ThemeInput,
	source: DiscordMessageSource,
	members: Members,
	filesByMessage: ReadonlyMap<DiscordMessageSource, MessageFiles>,
	thread?: History,
) {
	const markdown = (text: string) =>
		renderDiscordMarkdown(text, {
			resolveMention,
			locale: options.language ?? 'en',
			timeZone: options.timeZone ?? 'UTC',
			...(options.archivedAt && { referenceTime: options.archivedAt }),
		});
	const files =
		(message === source
			? filesByMessage.get(source)
			: message.attachments
				? await resolveFiles(message, source, options)
				: undefined) ?? new MessageFiles();
	const images: MediaGalleryItem[] = [];
	const renderedComponents = files.components(message.components);
	const embeds = visibleEmbeds(message, options).map((embed) => ({
		embed,
		components: files.components(embed.components),
		audio: embed.audio
			? files.media(embed.audio.url, embed.audio.proxyURL ?? undefined)
			: undefined,
		image: files.media(embed.image?.url, embed.image?.proxyURL),
		preview: files.media(embed.thumbnail?.url, embed.thumbnail?.proxyURL),
		authorImage: files.media(embed.author?.iconURL),
		footerImage: files.media(embed.footer?.iconURL),
		video:
			(embed.type ?? embed.data?.type) === 'gifv'
				? files.media(embed.video?.url, embed.video?.proxyURL)
				: undefined,
	}));
	const attachments: ReactNode[] = [];
	for (const { attachment, src } of files.entries) {
		if (!src || files.used(attachment)) continue;
		const name = attachment.name ?? 'attachment';
		options.signal?.throwIfAborted();
		const type =
			attachment.contentType?.split('/')[0] ??
			(message.flags && message.flags.bitfield & MessageFlags.IsVoiceMessage ? 'audio' : undefined);
		const spoiler = attachment.spoiler || name.startsWith('SPOILER_');
		if (type === 'image') {
			images.push({
				media: {
					url: src,
					...(attachment.width &&
						attachment.height &&
						attachment.width > 0 &&
						attachment.height > 0 && { width: attachment.width, height: attachment.height }),
				},
				spoiler,
				...(attachment.description && { description: attachment.description }),
			});
		} else if (type === 'audio' && !spoiler) {
			attachments.push(
				<DiscordVoiceMessage key={src} title={name} src={src} {...voiceProps(attachment)} />,
			);
		} else if (type === 'video' && !spoiler) {
			const frame = await options.callbacks?.resolveVideoPoster?.(attachment, source);
			const poster =
				frame && frame.length <= 512 * 1024 && frame[0] === 255 && frame[1] === 216
					? `data:image/jpeg;base64,${Buffer.from(frame).toString('base64')}`
					: undefined;
			attachments.push(
				<video
					className="archive-video"
					key={src}
					poster={poster}
					controls
					playsInline
					preload="metadata"
					{...videoSize(attachment.width, attachment.height)}
					title={name}
					aria-label={name}
					src={src}
				>
					<track kind="captions" />
				</video>,
			);
		} else {
			const previewText =
				(type === 'text' || attachment.contentType?.split(';')[0] === 'application/json') &&
				attachment.size <= 32768
					? await options.callbacks?.resolveTextPreview?.(attachment, source)
					: undefined;
			attachments.push(
				<File
					{...(previewText !== undefined && { previewText: previewText.slice(0, 32768) })}
					key={src}
					name={name}
					size={attachment.size}
					file={{ url: src }}
					spoiler={spoiler}
				/>,
			);
		}
	}
	const threadRows = thread?.rows ?? [];
	const threadLookup = new Map(threadRows.map((row) => [row.id, row]));
	const threadTimes = threadRows.length ? archiveTime(options) : undefined;
	const threadDates = threadRows.length
		? new Intl.DateTimeFormat(options.language ?? 'en', {
				dateStyle: 'long',
				timeZone: options.timeZone ?? 'UTC',
			})
		: undefined;
	let previousDay = '';
	let threadStart: DiscordMessageSource | undefined;
	const threadHistory = await Promise.all(
		threadRows.map(async (row) => {
			const day = threadDates?.format(row.createdTimestamp) ?? '';
			const threadStamp = threadTimes
				? {
						timestamp: threadTimes.format(row.createdTimestamp),
						timestampTitle: `${day} ${threadTimes.format(row.createdTimestamp)}`,
					}
				: {};
			const grouped =
				day === previousDay && groupWithPrevious(row, threadStart, options.groupWindowMs);
			previousDay = day;
			if (!grouped) threadStart = row;
			if (row.type === MessageType.ThreadStarterMessage && row.reference?.messageId === source.id) {
				return (
					<DiscordSystemMessage key={row.id} type="thread">
						<a className="archive-pin-link archive-jump" href={`#msg-${source.id}`}>
							{options.language?.startsWith('pl')
								? 'Przejdź do początku wątku'
								: 'Jump to the start of the thread'}
						</a>
					</DiscordSystemMessage>
				);
			}
			options.signal?.throwIfAborted();
			const member = memberOf(row, members);
			const author = member?.displayName ?? row.author.displayName ?? row.author.username;
			if (simpleEvent(row, options)) {
				const event = describeEvent(row, threadLookup, options.language?.startsWith('pl') ?? false);
				return (
					<DiscordSystemMessage
						key={row.id}
						type={event.type}
						id={`msg-${row.id}`}
						author={author}
						{...threadStamp}
					>
						{event.content}
					</DiscordSystemMessage>
				);
			}
			const avatar = safeUrl(row.author.displayAvatarURL?.());
			return (
				<DiscordMessage
					key={row.id}
					id={`msg-${row.id}`}
					messageId={row.id}
					className={grouped ? 'archive-message-grouped' : undefined}
					{...(guildTagOf(row.author) && { guildTag: guildTagOf(row.author) ?? '' })}
					author={author}
					{...threadStamp}
					edited={row.editedTimestamp != null}
					editedLabel={options.language?.startsWith('pl') ? '(edytowano)' : '(edited)'}
					bot={row.author.bot ?? false}
					botBadgeLabel={options.language?.startsWith('pl') ? 'APL.' : 'APP'}
					{...(isSilent(row) && {
						silentLabel: options.language?.startsWith('pl') ? 'Cicha wiadomość' : 'Silent message',
					})}
					reply={replyHeader(row, threadLookup, members, resolveMention, options, filesByMessage)}
					{...(avatar && { avatar })}
					{...(member?.displayHexColor &&
						member.displayHexColor !== '#000000' && { roleColor: member.displayHexColor })}
				>
					{await messageBody(row, options, resolveMention, theme, row, members, filesByMessage)}
				</DiscordMessage>
			);
		}),
	);
	const latest = threadRows.at(-1);
	const last = latest ?? thread?.preview;
	const lastAvatar = safeUrl(last?.author.displayAvatarURL?.());
	const lastHasMedia =
		latest?.attachments?.values().next().done === false ||
		latest?.messageSnapshots?.values().next().done === false ||
		Boolean(latest && visibleEmbeds(latest, options).length);

	const poll = message.poll;
	const locale = options.language ?? 'en';
	const polish = locale.startsWith('pl');
	const votes = poll ? Array.from(poll.answers.values()) : [];
	const totalVotes = votes.reduce((sum, answer) => sum + answer.voteCount, 0);
	const now = options.archivedAt ?? new Date();
	const ended = poll?.resultsFinalized || (poll?.expiresAt && poll.expiresAt <= now);
	const pollFooter = ended
		? polish
			? 'Ankieta zakończona'
			: 'Poll ended'
		: pollCaption(poll?.expiresAt, now, locale);
	const reactions =
		options.showReactions === false
			? []
			: Array.from(message.reactions?.cache.values() ?? []).filter((row) => row.count > 0);
	const forwarded = await Promise.all(
		Array.from(snapshots(message, options), async (snapshot) => (
			<DiscordForwardedMessage
				key={snapshot.createdTimestamp}
				timestamp={new Intl.DateTimeFormat(options.language ?? 'en', {
					dateStyle: 'medium',
					timeStyle: 'short',
					timeZone: options.timeZone ?? 'UTC',
				}).format(snapshot.createdTimestamp)}
			>
				{
					await messageBody(
						snapshot,
						options,
						resolveMention,
						theme,
						source,
						members,
						filesByMessage,
					)
				}
			</DiscordForwardedMessage>
		)),
	);
	return (
		<>
			{forwarded}
			{message.content && <div className="zdc-text-display">{markdown(message.content)}</div>}
			{embeds.map(
				({ embed, image, preview, authorImage, footerImage, video, components, audio }, index) => {
					const type = embed.type ?? embed.data?.type;
					if (type === EmbedType.PollResult || (!type && message.type === MessageType.PollResult))
						return pollResult(embed, locale, index);
					if (components?.length)
						return (
							<DiscordComponents
								key={embed.url ?? index}
								className="zdc-components archive-component-embed"
								components={components}
								theme={theme}
								resolveMention={resolveMention}
							/>
						);
					if (video)
						return (
							<div className="archive-gif" key={embed.url ?? index}>
								<video
									className="archive-video"
									controls
									loop
									muted
									playsInline
									src={video}
									poster={preview}
									{...videoSize(embed.video?.width, embed.video?.height, 300)}
									preload="metadata"
									aria-label={embed.title ?? (polish ? 'Podgląd animacji' : 'Animation preview')}
								>
									<track kind="captions" />
								</video>
							</div>
						);
					const authorUrl = files.media(embed.author?.url, undefined, false);
					const url = files.media(embed.url, undefined, false);
					const timestamp =
						embed.timestamp == null ? undefined : new Date(embed.timestamp).getTime();
					const dated = timestamp !== undefined && Number.isFinite(timestamp);
					return (
						<DiscordEmbed
							key={embed.url ?? index}
							{...(embed.color != null && { color: embed.color })}
							embedTitle={
								embed.title && !embed.url ? markdown(embed.title) : (embed.title ?? undefined)
							}
							authorName={embed.author?.name ?? undefined}
							{...(authorImage && { authorImage })}
							{...(authorUrl && { authorUrl })}
							{...(url && { url })}
							{...(preview && { thumbnail: preview })}
							{...(image && { image })}
						>
							{embed.description && (
								<DiscordEmbedDescription>{markdown(embed.description)}</DiscordEmbedDescription>
							)}
							{audio && (
								<DiscordVoiceMessage
									duration="0:00"
									src={audio}
									title={embed.audio?.description ?? embed.title ?? 'Audio'}
								/>
							)}
							{embed.fields?.length ? (
								<DiscordEmbedFields>
									{embed.fields.map((field, i) => (
										<DiscordEmbedField
											key={field.name + field.value}
											fieldTitle={markdown(field.name)}
											inline={field.inline ?? false}
											inlineIndex={i}
										>
											{markdown(field.value)}
										</DiscordEmbedField>
									))}
								</DiscordEmbedFields>
							) : null}
							{(embed.footer || dated) && (
								<DiscordEmbedFooter
									{...(dated && {
										timestamp: new Intl.DateTimeFormat(locale, {
											timeZone: options.timeZone ?? 'UTC',
											year: 'numeric',
											month: '2-digit',
											day: 'numeric',
											hour: '2-digit',
											minute: '2-digit',
										}).format(timestamp),
									})}
									{...(footerImage && { footerImage })}
								>
									{embed.footer?.text}
								</DiscordEmbedFooter>
							)}
						</DiscordEmbed>
					);
				},
			)}
			{renderedComponents ? (
				<DiscordComponents
					components={renderedComponents}
					theme={theme}
					resolveMention={resolveMention}
				/>
			) : null}
			{images.length > 0 && <MediaGallery items={images} />}
			{attachments}
			{Array.from(message.stickers?.values() ?? [], (sticker) => {
				if (!/^\d{1,20}$/.test(sticker.id)) return null;
				const url = `https://cdn.discordapp.com/stickers/${sticker.id}`;
				return sticker.format === 3 ? (
					<a key={sticker.id} href={`${url}.json`} rel="noreferrer" target="_blank">
						{sticker.name}
					</a>
				) : (
					<img
						key={sticker.id}
						className="archive-sticker"
						alt={sticker.name}
						title={sticker.name}
						width={160}
						height={160}
						src={url + (sticker.format === 4 ? '.gif' : '.png')}
					/>
				);
			})}
			{poll && (
				<DiscordPoll
					question={poll.question.text}
					multiSelect={poll.allowMultiselect}
					selectionLabel={
						ended
							? false
							: poll.allowMultiselect
								? polish
									? 'Wybierz co najmniej jedną odpowiedź'
									: 'Select one or more answers'
								: polish
									? 'Wybierz jedną odpowiedź'
									: 'Select one answer'
					}
					{...(pollFooter && { footer: pollFooter })}
					votesLabel={voteLabel(totalVotes, locale)}
					answers={votes.map((answer) => ({
						...(answer.id !== undefined && { id: answer.id }),
						selected: answer.selected ?? false,
						text: answer.text ?? '',
						votes: answer.voteCount,
						...(answer.emoji && { emoji: emojiNode(answer.emoji) }),
					}))}
				/>
			)}
			{thread && (
				<DiscordThreadCard
					name={thread.name}
					messageCount={thread.messageCount}
					{...(last && {
						lastAuthor: (
							<span className="archive-thread-author">
								{last.author.displayName ?? last.author.username}
								{guildTagOf(last.author) && (
									<span className="archive-thread-tag">{guildTagOf(last.author)}</span>
								)}
							</span>
						),
						lastMessagePreview:
							last.content.replace(/\|\|.*?\|\|/gs, '[spoiler]') ||
							(lastHasMedia
								? polish
									? 'Kliknij, aby zobaczyć załącznik'
									: 'Click to view attachment'
								: undefined),
						...(lastAvatar && { lastAuthorAvatar: lastAvatar }),
					})}
				>
					{threadHistory.length > 0 ? (
						<DiscordMessages theme={theme}>{threadHistory}</DiscordMessages>
					) : thread.preview ? (
						markdown(thread.preview.content)
					) : undefined}
					{thread.status && (
						<small className="archive-thread-status">
							{
								(polish
									? {
											unavailable: 'Brak dostępu do historii wątku.',
											partial: 'Wyświetlono część historii wątku.',
											empty: 'Brak odpowiedzi w wybranym zakresie.',
											metadata: 'Historia wątku nie została pobrana.',
										}
									: {
											unavailable: 'Thread history unavailable.',
											partial: 'Showing part of this thread.',
											empty: 'No replies in this range.',
											metadata: 'Thread history was not fetched.',
										})[thread.status]
							}
						</small>
					)}
				</DiscordThreadCard>
			)}
			{reactions.length > 0 && (
				<DiscordReactions>
					{reactions.map(({ emoji, count, me }) => (
						<DiscordReaction
							key={emoji.id ?? emoji.name}
							count={count}
							active={me ?? false}
							emoji={emojiNode(emoji)}
						/>
					))}
				</DiscordReactions>
			)}
		</>
	);
}

export async function prepareTicket<M extends DiscordMessageSource>(
	messages: readonly M[],
	channel: TranscriptChannel,
	options: ExportOptions<M>,
): Promise<TicketTranscript> {
	const locale = options.language ?? 'en';
	const timeZone = options.timeZone ?? 'UTC';
	const hour = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone });
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone });
	const time = archiveTime(options);
	const fullDate = new Intl.DateTimeFormat(locale, {
		dateStyle: 'long',
		timeStyle: 'long',
		timeZone,
		...(options.hour12 !== undefined && { hour12: options.hour12 }),
	});
	const isoDay = new Intl.DateTimeFormat('sv-SE', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		timeZone,
	});

	const threads = new Map<string, History>();
	const all: DiscordMessageSource[] = [];
	for (const message of messages) {
		options.signal?.throwIfAborted();
		all.push(message);
		if (!message.thread && !message.hasThread) continue;
		const thread = await readThread(message, channel, options);
		if (thread) {
			threads.set(message.id, thread);
			for (const row of thread.rows) all.push(row);
		}
	}
	const members: Members = new Map();
	for (const message of all) {
		const id = message.author.id;
		if (!id || members.has(id)) continue;
		options.signal?.throwIfAborted();
		members.set(id, (await options.callbacks?.resolveMember?.(id)) ?? message.member);
	}
	const resolveMention = await resolveNames(all, options, members);
	const filesByMessage = new Map<DiscordMessageSource, MessageFiles>();
	for (const message of all) {
		if (!message.attachments) continue;
		const files = await resolveFiles(message, message, options);
		if (files.entries.length) filesByMessage.set(message, files);
	}
	const included = new Map(messages.map((message) => [message.id, message]));
	const entries: TranscriptEntry[] = [];
	const polish = locale.startsWith('pl');
	let groupStart: M | undefined;
	const participants = new Map<
		string,
		{ name: string; count: number; bot?: boolean; avatar?: string; id?: string }
	>();
	let previousDay = '';
	for (const message of messages) {
		options.signal?.throwIfAborted();
		const thread = threads.get(message.id);
		const day = date.format(message.createdTimestamp);
		const sameDay = day === previousDay;
		if (!sameDay) entries.push({ kind: 'date', id: `date-${message.id}`, label: day });
		const grouped = sameDay && groupWithPrevious(message, groupStart, options.groupWindowMs);
		if (!grouped) groupStart = message;
		const guildTag = message.guildTag ?? guildTagOf(message.author);
		previousDay = day;
		const avatar = safeUrl(message.author.displayAvatarURL?.());
		const member = memberOf(message, members);
		const color = member?.displayHexColor;
		const author = member?.displayName ?? message.author.displayName ?? message.author.username;
		const timestamp = time.format(message.createdTimestamp);
		const meta = {
			timestampTitle: fullDate.format(message.createdTimestamp),
			day: isoDay.format(message.createdTimestamp),
			...(options.timeline && { hour: hour.format(message.createdTimestamp) }),
			bot: message.author.bot ?? false,
		};
		if (options.showParticipants) {
			const key = message.author.id ?? message.author.username;
			participants.set(key, {
				id: key,
				name: author,
				bot: message.author.bot ?? false,
				count: (participants.get(key)?.count ?? 0) + 1,
				...(avatar && { avatar }),
			});
		}
		if (!thread && simpleEvent(message, options)) {
			entries.push({
				kind: 'system',
				...describeEvent(message, included, polish),
				username: message.author.username,
				...(message.author.id && { authorId: message.author.id }),
				...(guildTag && { guildTag }),
				id: message.id,
				author,
				timestamp,
				...meta,
			});
			continue;
		}
		entries.push({
			kind: 'message',
			...meta,
			grouped,
			...(message.pinned && {
				pinned: true,
				excerpt:
					(
						message.content ||
						visibleEmbeds(message, options)[0]?.title ||
						message.poll?.question.text
					)?.replace(/\|\|.*?\|\|/gs, '[spoiler]') ||
					(polish ? 'Załącznik lub komponent' : 'Attachment or component'),
			}),
			...(thread && {
				threadName: thread.name,
				...(thread.messageCount != null && { threadCount: thread.messageCount }),
			}),

			id: message.id,
			author,
			timestamp,
			silent: isSilent(message),
			edited: message.editedTimestamp != null,
			username: message.author.username,
			...(message.author.id && { authorId: message.author.id }),
			...(options.profiles && {
				profile: {
					...(await options.callbacks?.resolveProfile?.(message)),
					username: message.author.username,
					...(message.author.id && { id: message.author.id }),
				},
			}),
			...(avatar && { avatar }),
			...(color && color !== '#000000' && { roleColor: color }),
			isReply:
				message.type === MessageType.Reply ||
				Boolean(message.reference?.messageId && !message.messageSnapshots?.values().next().value),
			reply: replyHeader(message, included, members, resolveMention, options, filesByMessage),
			...(guildTag && { guildTag }),
			body: await messageBody(
				message,
				options,
				resolveMention,
				options.theme ?? 'dark',
				message,
				members,
				filesByMessage,
				thread,
			),
		});
	}
	const name = channel.name ?? channel.id;
	const footer = (
		options.footerText ?? (polish ? 'Liczba wiadomości: {number}' : 'Exported {number} message{s}.')
	)
		.replaceAll('{number}', String(messages.length))
		.replaceAll('{s}', messages.length === 1 ? '' : 's');
	return {
		id: channel.id,
		channel: name,
		...(options.showTopic !== false && channel.topic?.trim() && { topic: channel.topic }),
		subject: options.title ?? [channel.guild?.name, name].filter(Boolean).join(' / '),
		language: locale,
		...(participants.size > 0 && {
			participants: [...participants.values()].sort((a, b) => b.count - a.count),
		}),
		entries,
		...(options.status && { status: options.status }),
		footer: [footer, options.poweredBy !== false && 'CordKit'].filter(Boolean).join(' · '),
	};
}

export async function generateFromMessages<
	M extends DiscordMessageSource,
	T extends Output = 'attachment',
>(source: Values<M>, channel: TranscriptChannel, options: Options<M, T> = {}): Promise<Result<T>> {
	validateExport(options, options.returnType);
	options = { ...options, archivedAt: options.archivedAt ?? new Date() };
	const messages = await selectRows(source, options, validateRange(options));
	const ticket = options.anonymize
		? new AnonymousArchive(options.anonymize, options.language).fromMessages(messages)
		: await prepareTicket(messages, channel, options);
	const icon = options.anonymize
		? false
		: options.favicon === undefined || options.favicon === 'guild'
			? channel.guild?.iconURL()
			: options.favicon;
	const html = await renderTicketTranscript(ticket, {
		...options,
		anonymize: false,
		rememberPosition: !options.anonymize && (options.rememberPosition ?? false),
		saveImages: false,
		saveMedia: false,
		favicon: safeUrl(icon || undefined) ?? false,
	});
	if (
		!options.mode &&
		!options.saveMedia &&
		!options.saveImages &&
		!options.onReport &&
		options.maxOutputBytes === undefined &&
		options.returnType === 'string'
	)
		return html as Result<T>;
	const packaged = await packageExport(html, options);
	const { buffer, format } = packaged;
	if (options.returnType === 'string') return buffer.toString('utf8') as Result<T>;
	const filename = (
		options.anonymize ? 'transcript.html' : (options.filename ?? `transcript-${channel.id}.html`)
	).replace(/[\\/:*?"<>|\p{Cc}]/gu, '_');
	const safeName = filename && !/^\.+$/.test(filename) ? filename : 'transcript.html';
	const output =
		options.returnType === 'buffer'
			? buffer
			: {
					attachment: buffer,
					name: format === 'zip' ? `${safeName.replace(/\.(?:html?|zip)$/i, '')}.zip` : safeName,
				};
	return output as Result<T>;
}
