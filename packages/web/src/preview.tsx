import {
	ComponentType,
	type MessageComponent,
	type ModalComponent,
	validateComponentEmbed,
	validateMessageComponents,
	validateModalComponents,
} from '@cordkit/core';
import {
	type ComponentInteractionEvent,
	DiscordAttachments,
	DiscordCommand,
	DiscordComponents,
	DiscordCustomEmoji,
	DiscordDateDivider,
	DiscordEmbed,
	DiscordEmbedDescription,
	DiscordEmbedField,
	DiscordEmbedFields,
	DiscordEmbedFooter,
	DiscordForwardedMessage,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	DiscordPoll,
	DiscordReaction,
	DiscordReactions,
	DiscordReply,
	DiscordSystemMessage,
	DiscordThreadCard,
	DiscordVoiceMessage,
	type ModalValueChange,
	normalizeLinkUrl,
	normalizeMediaUrl,
	renderDiscordMarkdown,
	TextDisplay,
} from '@cordkit/react';
import { type ReactNode, useState } from 'react';
import { isPreviewPayload } from './payload';
import type {
	PreviewAttachment,
	PreviewEmbed,
	PreviewEmoji,
	PreviewEntry,
	PreviewInteractionDetail,
	PreviewMessage,
	PreviewPayloadInput,
	PreviewRenderOptions,
} from './types';

export interface CordKitPreviewProps {
	payload: PreviewPayloadInput;
	options?: PreviewRenderOptions;
	onComponentInteraction?: (event: ComponentInteractionEvent) => void;
}

// Payloads may come from an untrusted JSON editor. Only pass known fields to
// components which forward additional attributes to a DOM element.
function pick<T, K extends keyof T>(source: T, ...keys: K[]): Pick<T, K> {
	const result = {} as Pick<T, K>;
	for (const key of keys) if (source[key] !== undefined) result[key] = source[key];
	return result;
}
function sourceUrl(source: string | undefined, options: PreviewRenderOptions) {
	const url = normalizeMediaUrl(source);
	if (!url?.startsWith('attachment://')) return url;
	const resolved = normalizeMediaUrl(options.resolveAttachmentUrl?.(url));
	return resolved?.startsWith('attachment://') ? undefined : resolved;
}
function emoji(value: PreviewEmoji | undefined) {
	return typeof value === 'string' || value === undefined ? (
		value
	) : (
		<DiscordCustomEmoji {...pick(value, 'name', 'url', 'animated')} />
	);
}
function markdownOptions(options: PreviewRenderOptions) {
	return {
		...pick(options, 'locale', 'timeZone', 'referenceTime', 'resolveMention'),
		onMentionClick: (event: Parameters<NonNullable<PreviewRenderOptions['onMentionClick']>>[0]) => {
			options.onMentionClick?.(event);
			options.onInteraction?.({
				source: 'mention',
				label: event.label,
				...(event.id && { value: event.id }),
			});
		},
	};
}
function Embed({ embed, options }: { embed: PreviewEmbed; options: PreviewRenderOptions }) {
	const md = (text: string) => renderDiscordMarkdown(text, markdownOptions(options));
	const fieldOccurrences = new Map<string, number>();
	function fieldKey(name: string) {
		const occurrence = fieldOccurrences.get(name) ?? 0;
		fieldOccurrences.set(name, occurrence + 1);
		return name + String(occurrence);
	}
	const thumbnail = sourceUrl(embed.thumbnail?.url, options);
	const image = sourceUrl(embed.image?.url, options);
	const authorImage = sourceUrl(embed.author?.icon_url, options);
	const footerImage = sourceUrl(embed.footer?.icon_url, options);
	return (
		<DiscordEmbed
			{...pick(embed, 'color', 'url')}
			{...(embed.title && { embedTitle: md(embed.title) })}
			{...(embed.author && { authorName: embed.author.name })}
			{...(embed.author?.url && { authorUrl: embed.author.url })}
			{...(authorImage && { authorImage })}
			{...(thumbnail && { thumbnail })}
			{...(image && { image })}
		>
			{embed.description && (
				<DiscordEmbedDescription>{md(embed.description)}</DiscordEmbedDescription>
			)}
			{embed.fields?.length ? (
				<DiscordEmbedFields>
					{embed.fields.map((field, index) => (
						<DiscordEmbedField
							key={fieldKey(field.name)}
							fieldTitle={md(field.name)}
							{...pick(field, 'inline')}
							inlineIndex={(index % 3) + 1}
						>
							{md(field.value)}
						</DiscordEmbedField>
					))}
				</DiscordEmbedFields>
			) : null}
			{(embed.footer || embed.timestamp !== undefined) && (
				<DiscordEmbedFooter
					{...pick(embed, 'timestamp')}
					{...pick(options, 'timestampFormat')}
					{...(footerImage && { footerImage })}
				>
					{embed.footer?.text}
				</DiscordEmbedFooter>
			)}
		</DiscordEmbed>
	);
}
function Attachment({ file, options }: { file: PreviewAttachment; options: PreviewRenderOptions }) {
	const [revealed, setRevealed] = useState(false);
	const url = sourceUrl(file.url, options);
	const captions = sourceUrl(file.captions?.url, options);
	if (!revealed && (file.spoiler || file.filename.startsWith('SPOILER_')))
		return (
			<button type="button" className="zdc-button zdc-button-2" onClick={() => setRevealed(true)}>
				SPOILER
			</button>
		);
	if (!url) return <span>{file.filename}</span>;
	const link = (
		<a href={url} target="_blank" rel="noopener noreferrer">
			{file.filename}
		</a>
	);
	if (file.content_type?.startsWith('image/'))
		return (
			<a href={url} target="_blank" rel="noopener noreferrer">
				<img
					alt={file.description ?? file.filename}
					src={url}
					loading="lazy"
					style={{ maxWidth: '100%', maxHeight: 400, objectFit: 'contain' }}
				/>
			</a>
		);
	if (file.content_type?.startsWith('video/') || file.content_type?.startsWith('audio/')) {
		const Player = file.content_type.startsWith('video/') ? 'video' : 'audio';
		return (
			<Player
				{...(Player === 'video' && { poster: sourceUrl(file.poster, options) })}
				controls
				preload="metadata"
				src={url}
				style={{ maxWidth: '100%' }}
			>
				{file.captions && captions && (
					<track
						kind="captions"
						src={captions}
						srcLang={file.captions.language}
						label={file.captions.label}
					/>
				)}
				{link}
			</Player>
		);
	}
	return (
		<div className="zdc-file">
			{link}
			{file.size !== undefined && <small>{file.size} B</small>}
		</div>
	);
}
function validationError(
	validate: () => ReturnType<typeof validateMessageComponents>,
): string | undefined {
	try {
		const result = validate();
		return result.success ? undefined : (result.issues[0]?.message ?? 'Validation failed.');
	} catch {
		return 'Invalid component structure.';
	}
}
function errorBox(message: string) {
	return <div className="zdc-unknown-component">{message}</div>;
}
function interaction(event: ComponentInteractionEvent): PreviewInteractionDetail {
	const { component, customId } = event;
	if (component.type === ComponentType.Button || component.type === ComponentType.MenuActionItem) {
		const href = 'url' in component ? normalizeLinkUrl(component.url) : undefined;
		return {
			source: component.type === ComponentType.Button ? 'button' : 'overflow-item',
			componentType: component.type,
			...(customId !== undefined && { customId }),
			...(component.label && { label: component.label }),
			...(href && { href }),
		};
	}
	const values = 'values' in event ? (event.values ?? []) : [];
	return {
		source: 'select',
		customId: component.custom_id,
		componentType: component.type,
		value: (component.max_values ?? 1) > 1 ? values : (values[0] ?? ''),
	};
}
function MessageView({
	message,
	options,
	onComponentInteraction,
	depth = 0,
}: {
	message: PreviewMessage;
	options: PreviewRenderOptions;
	depth?: number;
	onComponentInteraction?: CordKitPreviewProps['onComponentInteraction'];
}) {
	const [dismissed, setDismissed] = useState(false);
	if (dismissed) return null;
	const fields = { ...message, ...options };
	const messageId = options.messageId ?? message.id;
	const emit = (detail: PreviewInteractionDetail) =>
		options.onInteraction?.({ ...detail, ...(messageId && { messageId }) });
	const md = markdownOptions({ ...options, onInteraction: emit });
	const { reply, command, forwarded, poll, voice, thread } = message;
	const components = message.components ?? [];
	const failure = validationError(() => validateMessageComponents(components));
	const author = fields.author ?? 'ZombieBot';
	const bot = fields.bot ?? message.author === undefined;
	const body = (
		<>
			{message.content && <TextDisplay content={message.content} markdownOptions={md} />}
			{forwarded && (
				<DiscordForwardedMessage
					{...pick(forwarded, 'label', 'originChannel', 'timestamp', 'timestampFormat')}
				>
					{renderDiscordMarkdown(forwarded.content, md)}
				</DiscordForwardedMessage>
			)}
			{message.embeds?.map((embed, index) => (
				<Embed key={`${String(index)}-${embed.title ?? ''}`} embed={embed} options={options} />
			))}
			{message.attachments?.length ? (
				<DiscordAttachments>
					{message.attachments.map((file) => (
						<Attachment key={file.filename + file.url} file={file} options={options} />
					))}
				</DiscordAttachments>
			) : null}
			{voice && (
				<DiscordVoiceMessage
					{...pick(voice, 'src', 'duration', 'title', 'waveform', 'playbackRates')}
					onPlayStateChange={(value) => emit({ source: 'voice', value })}
				/>
			)}
			{poll && (
				<DiscordPoll
					{...pick(
						poll,
						'question',
						'multiSelect',
						'multiSelectLabel',
						'selectionLabel',
						'votesLabel',
						'footer',
					)}
					answers={poll.answers.map((answer) => ({
						...pick(answer, 'id', 'text', 'votes', 'selected'),
						emoji: emoji(answer.emoji),
					}))}
					onVote={(value) =>
						emit({ source: 'vote', value, label: poll.answers[value]?.text ?? '' })
					}
				/>
			)}
			{components.length > 0 &&
				(failure !== undefined && !options.fallback ? (
					errorBox(`Invalid message payload: ${failure}`)
				) : (
					<DiscordComponents
						components={components}
						{...pick(options, 'theme', 'className', 'resolveAttachmentUrl', 'fallback')}
						markdownOptions={md}
						onCollapsibleChange={(label, value) =>
							emit({
								source: 'collapsible',
								componentType: ComponentType.Collapsible,
								label,
								value,
							})
						}
						onInteraction={(event) => {
							onComponentInteraction?.(event);
							emit(interaction(event));
						}}
					/>
				))}
			{message.reactions?.length ? (
				<DiscordReactions>
					{message.reactions.map((reaction, index) => (
						<DiscordReaction
							key={typeof reaction.emoji === 'string' ? reaction.emoji : reaction.emoji.name}
							{...pick(reaction, 'count', 'active')}
							emoji={emoji(reaction.emoji)}
							onClick={() => emit({ source: 'reaction', value: index })}
						/>
					))}
				</DiscordReactions>
			) : null}
			{thread && (
				<DiscordThreadCard
					{...pick(
						thread,
						'name',
						'messageCount',
						'lastAuthor',
						'lastAuthorAvatar',
						'lastMessagePreview',
						'timestamp',
						'timestampFormat',
						'defaultOpen',
					)}
					onOpenChange={(value) => emit({ source: 'thread', value, label: thread.name })}
				>
					{depth < 8 &&
						thread.messages?.map((child, index) => (
							<MessageView
								key={child.id ?? `${child.author}-${index}`}
								message={child}
								options={pick(
									options,
									'theme',
									'locale',
									'timeZone',
									'referenceTime',
									'onInteraction',
									'onMentionClick',
									'resolveMention',
									'resolveAttachmentUrl',
									'fallback',
								)}
								onComponentInteraction={onComponentInteraction}
								depth={depth + 1}
							/>
						))}
				</DiscordThreadCard>
			)}
		</>
	);
	if (options.showHeader === false) return <div className="zdc-message-content">{body}</div>;
	return (
		<DiscordMessage
			{...pick(
				fields,
				'avatar',
				'authorProfile',
				'roleColor',
				'guildTag',
				'botBadgeLabel',
				'timestampFormat',
				'timestampTitle',
				'edited',
				'editedLabel',
				'silentLabel',
				'highlighted',
				'ephemeralNotice',
				'ephemeralDismissLabel',
			)}
			author={author}
			bot={bot}
			verified={fields.verified ?? bot}
			timestamp={fields.timestamp ?? 'Today at 14:30'}
			{...(messageId && { messageId })}
			ephemeral={fields.ephemeral ?? Boolean((message.flags ?? 0) & 64)}
			onDismiss={() => {
				setDismissed(true);
				emit({ source: 'dismiss' });
			}}
		>
			{reply && (
				<DiscordReply
					{...pick(
						reply,
						'author',
						'authorProfile',
						'guildTag',
						'avatar',
						'roleColor',
						'targetMessageId',
						'highlightDurationMs',
						'deleted',
						'jumpLabel',
					)}
					{...(reply.targetMessageId && {
						onJumpToMessage: (value: string) => emit({ source: 'reply', value }),
					})}
				>
					{reply.content && renderDiscordMarkdown(reply.content, md)}
				</DiscordReply>
			)}
			{command && (
				<DiscordCommand
					{...pick(
						command,
						'author',
						'avatar',
						'authorProfile',
						'guildTag',
						'roleColor',
						'command',
						'commandDetails',
						'usedLabel',
						'showCommandIcon',
					)}
				/>
			)}
			{body}
		</DiscordMessage>
	);
}

function entryView(
	entry: PreviewEntry,
	index: number,
	options: PreviewRenderOptions,
	onComponentInteraction: CordKitPreviewProps['onComponentInteraction'],
): ReactNode {
	if ('kind' in entry) {
		if (entry.kind === 'date')
			return <DiscordDateDivider key={`date-${index}`}>{entry.label}</DiscordDateDivider>;
		if (entry.kind === 'system')
			return (
				<DiscordSystemMessage
					key={`system-${index}`}
					{...pick(
						entry,
						'type',
						'author',
						'authorProfile',
						'roleColor',
						'guildTag',
						'timestamp',
						'timestampFormat',
						'timestampTitle',
					)}
				>
					{renderDiscordMarkdown(entry.content, markdownOptions(options))}
				</DiscordSystemMessage>
			);
		return errorBox('Invalid entry.');
	}
	return (
		<MessageView
			key={entry.id ?? `message-${index}`}
			message={entry}
			options={options}
			onComponentInteraction={onComponentInteraction}
		/>
	);
}

function arrayPayload(
	value: PreviewPayloadInput,
): value is readonly MessageComponent[] | readonly ModalComponent[] {
	return Array.isArray(value);
}
export function CordKitPreview({
	payload,
	options: provided,
	onComponentInteraction,
}: CordKitPreviewProps) {
	if (!isPreviewPayload(payload)) return errorBox('Invalid CordKit payload.');
	const options = { theme: 'dark' as const, ...provided };
	const emit = options.onInteraction;
	const modal = 'title' in payload && 'custom_id' in payload;
	if ((options.mode ?? (modal ? 'modal' : 'message')) === 'modal') {
		const components = arrayPayload(payload)
			? payload
			: 'components' in payload
				? payload.components
				: undefined;
		if (!components) return errorBox('Missing modal components.');
		const items = components as readonly ModalComponent[];
		const failure = validationError(() => validateModalComponents(items));
		const onValueChange: ModalValueChange = (child, value) => {
			const source =
				child.type === ComponentType.RadioGroup
					? 'radio'
					: child.type === ComponentType.Checkbox || child.type === ComponentType.CheckboxGroup
						? 'checkbox'
						: child.type === ComponentType.TextInput
							? 'text-input'
							: child.type === ComponentType.FileUpload
								? 'file-upload'
								: child.type === ComponentType.ColorPicker
									? 'color-picker'
									: 'select';
			emit?.({
				source,
				componentType: child.type,
				customId: child.custom_id,
				value:
					source === 'select' &&
					Array.isArray(value) &&
					(!('max_values' in child) || (child.max_values ?? 1) === 1)
						? String(value[0] ?? '')
						: value,
			});
		};
		return (
			<DiscordModal
				part="modal"
				title={options.modalTitle ?? (modal ? payload.title : 'Discord Modal')}
				{...pick(
					options,
					'theme',
					'appIcon',
					'appIconLoading',
					'appName',
					'submissionNotice',
					'showCloseButton',
					'cancelLabel',
					'submitLabel',
				)}
				onClose={() => emit?.({ source: 'modal-close', label: 'Close' })}
				onCancel={() => emit?.({ source: 'modal-cancel', label: options.cancelLabel ?? 'Cancel' })}
				onSubmit={() =>
					emit?.({
						source: 'modal-submit',
						label: options.submitLabel ?? 'Submit',
						...(modal && { customId: payload.custom_id }),
					})
				}
			>
				{failure !== undefined && !options.fallback ? (
					errorBox(`Invalid modal payload: ${failure}`)
				) : (
					<DiscordModalComponents
						components={items}
						{...pick(options, 'theme', 'className', 'fallback')}
						markdownOptions={markdownOptions(options)}
						onValueChange={onValueChange}
					/>
				)}
			</DiscordModal>
		);
	}
	let entries: readonly PreviewEntry[];
	if (arrayPayload(payload)) entries = [{ components: payload as readonly MessageComponent[] }];
	else if ('messages' in payload) entries = payload.messages;
	else if ('component' in payload) {
		const failure = validationError(() => validateComponentEmbed(payload));
		if (failure !== undefined) return errorBox(`Invalid link embed: ${failure}`);
		entries = [{ components: [payload.component] }];
	} else if (modal) return errorBox('Modal payload requires modal mode.');
	else entries = [payload];
	return (
		<DiscordMessages theme={options.theme}>
			{entries.map((entry, index) => entryView(entry, index, options, onComponentInteraction))}
		</DiscordMessages>
	);
}
