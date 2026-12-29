import { type ThemeInput, themeName, themeVariables } from '@cordkit/core';
import {
	type ButtonHTMLAttributes,
	Children,
	type CSSProperties,
	type HTMLAttributes,
	type ImgHTMLAttributes,
	isValidElement,
	type ReactNode,
} from 'react';
import {
	CommandPillControl,
	type DiscordGuildTag,
	type DiscordGuildTagTrait,
	type DiscordUserProfile,
	EphemeralDismissBoundary,
	EphemeralDismissButton,
	GuildTagTrigger,
	type GuildTagTriggerProps,
	jumpToDiscordMessage,
	MentionPopoverTrigger,
	ReplyJumpControl,
	ThreadCardControl,
	type UserPopoutActivity,
	type UserPopoutRole,
	UserPopoutTrigger,
	type UserPopoutTriggerProps,
	VoiceMessageControl,
} from './client-controls';
import {
	formatTimestamp,
	normalizeColor,
	normalizeLinkUrl,
	normalizeMediaUrl,
	type TimestampFormatOptions,
	type TimestampValue,
} from './safety';

export {
	type DiscordGuildTag,
	type DiscordGuildTagTrait,
	type DiscordUserProfile,
	GuildTagTrigger,
	type GuildTagTriggerProps,
	jumpToDiscordMessage,
	type UserPopoutActivity,
	type UserPopoutRole,
	UserPopoutTrigger,
	type UserPopoutTriggerProps,
};

function renderGuildTagBadge(guildTag: DiscordGuildTag | string | undefined): ReactNode {
	if (guildTag === undefined) return null;
	return <GuildTagTrigger tag={guildTag} />;
}

export type DiscordTheme = 'dark' | 'ash' | 'darker' | 'onyx' | 'light';

function classes(...values: ReadonlyArray<string | false | undefined>): string {
	return values
		.filter((value): value is string => typeof value === 'string' && value.length > 0)
		.join(' ');
}

export interface DiscordMessagesProps extends HTMLAttributes<HTMLDivElement> {
	theme?: ThemeInput;
	children: ReactNode;
}

export function DiscordMessages({ children, className, theme, ...props }: DiscordMessagesProps) {
	return (
		<div
			{...props}
			className={classes('zdc-root', 'zdc-messages', className)}
			data-theme={themeName(theme)}
			style={{ ...props.style, ...themeVariables(theme) }}
		>
			{children}
		</div>
	);
}

export interface DiscordModalProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
	title: ReactNode;
	appIcon?: string;
	appIconLoading?: ImgHTMLAttributes<HTMLImageElement>['loading'];
	appName?: ReactNode;
	submissionNotice?: ReactNode;
	showCloseButton?: boolean;
	submitLabel?: ReactNode;
	cancelLabel?: ReactNode;
	onClose?: () => void;
	onCancel?: () => void;
	onSubmit?: () => void;
	theme?: ThemeInput;
	children: ReactNode;
}

export function DiscordModal({
	title,
	appIcon,
	appIconLoading,
	appName,
	submissionNotice,
	showCloseButton = true,
	submitLabel = 'Submit',
	cancelLabel = 'Cancel',
	onClose,
	onCancel,
	onSubmit,
	theme,
	children,
	className,
	...props
}: DiscordModalProps) {
	const iconUrl = normalizeMediaUrl(appIcon);
	const resolvedNotice =
		submissionNotice !== undefined ? (
			submissionNotice
		) : appName !== undefined ? (
			<>
				This form will be submitted to <strong>{appName}</strong>. Do not share passwords or other
				sensitive information.
			</>
		) : undefined;

	return (
		<section
			{...props}
			aria-label={typeof title === 'string' ? title : 'Discord modal'}
			className={classes('zdc-root', 'zdc-modal', className)}
			data-theme={themeName(theme)}
			style={{ ...props.style, ...themeVariables(theme) }}
			role="dialog"
		>
			<header className="zdc-modal-header">
				<div className="zdc-modal-header-title">
					{iconUrl !== undefined && !iconUrl.startsWith('attachment://') && (
						<img
							alt=""
							className="zdc-modal-app-icon"
							height={24}
							loading={appIconLoading}
							src={iconUrl}
							width={24}
						/>
					)}
					<h2 className="zdc-modal-title">{title}</h2>
				</div>
				{showCloseButton && (
					<button
						aria-label="Close"
						className="zdc-modal-close"
						onClick={onClose ?? onCancel}
						type="button"
					>
						✕
					</button>
				)}
			</header>
			<div className="zdc-modal-body">
				{resolvedNotice !== undefined && (
					<div className="zdc-modal-notice">
						<span aria-hidden="true" className="zdc-modal-notice-icon">
							▲
						</span>
						<span>{resolvedNotice}</span>
					</div>
				)}
				{children}
			</div>
			<footer className="zdc-modal-footer">
				<button
					className="zdc-button zdc-button-2 zdc-modal-btn"
					onClick={onCancel ?? onClose}
					type="button"
				>
					{cancelLabel}
				</button>
				<button className="zdc-button zdc-button-1 zdc-modal-btn" onClick={onSubmit} type="button">
					{submitLabel}
				</button>
			</footer>
		</section>
	);
}

export interface DiscordDateDividerProps extends HTMLAttributes<HTMLDivElement> {
	children: ReactNode;
}

export function DiscordDateDivider({ children, className, ...props }: DiscordDateDividerProps) {
	return (
		<div {...props} className={classes('zdc-date-divider', className)}>
			<span>{children}</span>
		</div>
	);
}

export type DiscordSystemMessageType =
	| 'join'
	| 'pin'
	| 'boost'
	| 'thread'
	| 'call'
	| 'leave'
	| 'channel'
	| 'stage'
	| 'moderation'
	| 'poll'
	| 'notice';

export interface DiscordSystemMessageProps extends HTMLAttributes<HTMLDivElement> {
	type?: DiscordSystemMessageType;
	author?: ReactNode;
	authorProfile?: DiscordUserProfile;
	guildTag?: DiscordGuildTag | string;
	roleColor?: string;
	timestamp?: TimestampValue;
	timestampFormat?: TimestampFormatOptions;
	timestampTitle?: string;
	children: ReactNode;
}

const SYSTEM_ICONS: Record<DiscordSystemMessageType, string> = {
	join: '→',
	pin: '📌',
	boost: '✦',
	thread: '🧵',
	call: '📞',
	leave: '←',
	channel: '#',
	stage: '🎙',
	moderation: '🛡',
	poll: '▥',
	notice: 'ⓘ',
};

export function DiscordSystemMessage({
	type = 'join',
	author,
	authorProfile,
	guildTag,
	roleColor,
	timestamp,
	timestampFormat,
	timestampTitle,
	children,
	className,
	...props
}: DiscordSystemMessageProps) {
	const formattedTimestamp =
		timestamp === undefined ? undefined : formatTimestamp(timestamp, timestampFormat);
	const resolvedRoleColor = normalizeColor(roleColor);
	const authorStyle =
		resolvedRoleColor === undefined ? undefined : ({ color: resolvedRoleColor } as CSSProperties);
	const effectiveGuildTag = guildTag ?? authorProfile?.guildTag;
	const authorNode =
		author === undefined ? undefined : authorProfile !== undefined ? (
			<UserPopoutTrigger
				profile={{
					...authorProfile,
					...(effectiveGuildTag !== undefined && { guildTag: effectiveGuildTag }),
				}}
				trigger={<strong className="zdc-system-author">{author}</strong>}
				{...(authorStyle !== undefined && { triggerStyle: authorStyle })}
			/>
		) : (
			<strong className="zdc-system-author" style={authorStyle}>
				{author}
			</strong>
		);
	return (
		<div {...props} className={classes('zdc-system-message', `zdc-system-${type}`, className)}>
			<span aria-hidden="true" className="zdc-system-icon">
				{SYSTEM_ICONS[type]}
			</span>
			<span className="zdc-system-body">
				{authorNode}
				{effectiveGuildTag !== undefined && authorNode !== undefined && (
					<> {renderGuildTagBadge(effectiveGuildTag)}</>
				)}
				{authorNode !== undefined && ' '}
				{children}
			</span>
			{formattedTimestamp !== undefined && formattedTimestamp.length > 0 && (
				<time className="zdc-system-time" title={timestampTitle}>
					{formattedTimestamp}
				</time>
			)}
		</div>
	);
}

export interface DiscordForwardedMessageProps extends HTMLAttributes<HTMLDivElement> {
	label?: ReactNode;
	originChannel?: ReactNode;
	timestamp?: TimestampValue;
	timestampFormat?: TimestampFormatOptions;
	children: ReactNode;
}

export function DiscordForwardedMessage({
	label = 'Forwarded',
	originChannel,
	timestamp,
	timestampFormat,
	children,
	className,
	...props
}: DiscordForwardedMessageProps) {
	const formattedTimestamp =
		timestamp === undefined ? undefined : formatTimestamp(timestamp, timestampFormat);
	return (
		<div {...props} className={classes('zdc-forwarded', className)}>
			<div className="zdc-forwarded-header">
				<span aria-hidden="true">↪</span>
				<span>{label}</span>
			</div>
			<div className="zdc-forwarded-body">{children}</div>
			{(originChannel !== undefined || formattedTimestamp !== undefined) && (
				<div className="zdc-forwarded-footer">
					{originChannel !== undefined && <span>{originChannel}</span>}
					{originChannel !== undefined && formattedTimestamp !== undefined && (
						<span aria-hidden="true"> • </span>
					)}
					{formattedTimestamp !== undefined && <time>{formattedTimestamp}</time>}
				</div>
			)}
		</div>
	);
}

export interface DiscordPollAnswer {
	id?: string | number;
	text: string;
	emoji?: ReactNode;
	votes: number;
	selected?: boolean;
}

export interface DiscordPollProps extends HTMLAttributes<HTMLDivElement> {
	question: ReactNode;
	answers: ReadonlyArray<DiscordPollAnswer>;
	footer?: ReactNode;
	multiSelect?: boolean;
	multiSelectLabel?: ReactNode;
	selectionLabel?: ReactNode;
	votesLabel?: ReactNode;
	onVote?: (answerIndex: number) => void;
}

export function DiscordPoll({
	question,
	answers,
	footer,
	multiSelect,
	multiSelectLabel = 'Select one or more answers',
	selectionLabel,
	votesLabel,
	onVote,
	className,
	...props
}: DiscordPollProps) {
	const occurrences = new Map<string, number>();
	const totalVotes = answers.reduce((sum, answer) => sum + Math.max(0, answer.votes), 0);
	const resolvedVotesLabel = votesLabel ?? `${totalVotes} ${totalVotes === 1 ? 'vote' : 'votes'}`;
	return (
		<section {...props} className={classes('zdc-poll', className)}>
			<div className="zdc-poll-question">{question}</div>
			{(selectionLabel ?? (multiSelect ? multiSelectLabel : undefined)) && (
				<div className="zdc-poll-subtitle">{selectionLabel ?? multiSelectLabel}</div>
			)}
			<div className="zdc-poll-answers">
				{answers.map((answer, answerIndex) => {
					const occurrence = occurrences.get(answer.text) ?? 0;
					occurrences.set(answer.text, occurrence + 1);
					const pct = totalVotes > 0 ? Math.round((answer.votes / totalVotes) * 100) : 0;
					return (
						<button
							aria-pressed={answer.selected === true}
							className={classes('zdc-poll-answer', answer.selected && 'zdc-poll-answer-selected')}
							key={answer.id ?? `${answer.text}:${occurrence}`}
							onClick={onVote !== undefined ? () => onVote(answerIndex) : undefined}
							type="button"
						>
							<span aria-hidden="true" className="zdc-poll-bar" style={{ width: `${pct}%` }} />
							<span className="zdc-poll-answer-label">
								{answer.emoji !== undefined && <span>{answer.emoji}</span>}
								<span>{answer.text}</span>
							</span>
							<span className="zdc-poll-answer-stats">
								{answer.votes} ({pct}%)
							</span>
						</button>
					);
				})}
			</div>
			<div className="zdc-poll-footer">
				<span>{resolvedVotesLabel}</span>
				{footer !== undefined && (
					<>
						<span aria-hidden="true"> • </span>
						<span>{footer}</span>
					</>
				)}
			</div>
		</section>
	);
}

export interface DiscordThreadCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	name: ReactNode;
	messageCount?: ReactNode;
	lastAuthor?: ReactNode;
	lastAuthorAvatar?: string;
	lastMessagePreview?: ReactNode;
	timestamp?: TimestampValue;
	timestampFormat?: TimestampFormatOptions;
	defaultOpen?: boolean;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	onOpenThread?: () => void;
	children?: ReactNode;
}

export function DiscordThreadCard({
	name,
	messageCount,
	lastAuthor,
	lastAuthorAvatar,
	lastMessagePreview,
	timestamp,
	timestampFormat,
	defaultOpen,
	open,
	onOpenChange,
	onOpenThread,
	children,
	className,
	...props
}: DiscordThreadCardProps) {
	const formattedTimestamp =
		timestamp === undefined ? undefined : formatTimestamp(timestamp, timestampFormat);
	return (
		<ThreadCardControl
			{...props}
			{...(className !== undefined && { className })}
			{...(defaultOpen !== undefined && { defaultOpen })}
			{...(formattedTimestamp !== undefined && { formattedTimestamp })}
			{...(lastAuthor !== undefined && { lastAuthor })}
			{...(lastAuthorAvatar !== undefined && { lastAuthorAvatar })}
			{...(lastMessagePreview !== undefined && { lastMessagePreview })}
			{...(messageCount !== undefined && { messageCount })}
			name={name}
			{...(onOpenChange !== undefined && { onOpenChange })}
			{...(onOpenThread !== undefined && { onOpenThread })}
			{...(open !== undefined && { open })}
		>
			{children}
		</ThreadCardControl>
	);
}

export interface DiscordVoiceMessageProps
	extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'title'> {
	duration?: string;
	src?: string;
	waveform?: ReadonlyArray<number>;
	playbackRates?: ReadonlyArray<number>;
	title?: string;
	onPlayStateChange?: (playing: boolean) => void;
}

export function DiscordVoiceMessage({
	duration,
	src,
	waveform,
	playbackRates,
	title,
	onPlayStateChange,
	className,
	...props
}: DiscordVoiceMessageProps) {
	return (
		<VoiceMessageControl
			{...props}
			{...(className !== undefined && { className })}
			{...(duration !== undefined && { duration })}
			{...(onPlayStateChange !== undefined && { onPlayStateChange })}
			{...(playbackRates !== undefined && { playbackRates })}
			{...(src !== undefined && { src })}
			{...(title !== undefined && { title })}
			{...(waveform !== undefined && { waveform })}
		/>
	);
}

export interface DiscordMessageProps extends HTMLAttributes<HTMLElement> {
	messageId?: string;
	author: ReactNode;
	avatar?: string;
	roleColor?: string;
	guildTag?: DiscordGuildTag | string;
	bot?: boolean;
	verified?: boolean;
	botBadgeLabel?: string;
	silentLabel?: string;
	authorProfile?: DiscordUserProfile;
	timestamp?: TimestampValue;
	timestampFormat?: TimestampFormatOptions;
	timestampTitle?: string;
	edited?: boolean;
	editedLabel?: string;
	highlighted?: boolean | 'jump' | 'mention';
	reply?: ReactNode;
	ephemeral?: boolean;
	ephemeralNotice?: ReactNode | false;
	ephemeralDismissLabel?: ReactNode;
	onDismiss?: () => void;
	children?: ReactNode;
}

function isMessageReplyChild(child: ReactNode): boolean {
	if (!isValidElement(child)) return false;
	if (child.type === DiscordReply) return true;
	if (child.type === DiscordCommand) {
		return isCommandReply(child.props as DiscordCommandProps);
	}
	return false;
}

export function DiscordMessage({
	messageId,
	author,
	avatar,
	roleColor,
	guildTag,
	bot,
	verified,
	botBadgeLabel = 'APP',
	silentLabel,
	authorProfile,
	timestamp,
	timestampFormat,
	timestampTitle,
	edited,
	editedLabel = '(edited)',
	highlighted,
	reply,
	ephemeral,
	ephemeralNotice,
	ephemeralDismissLabel,
	onDismiss,
	children,
	className,
	...props
}: DiscordMessageProps) {
	const avatarUrl = normalizeMediaUrl(avatar);
	const resolvedRoleColor = normalizeColor(roleColor);
	const formattedTimestamp =
		timestamp === undefined ? undefined : formatTimestamp(timestamp, timestampFormat);
	const resolvedEphemeralNotice =
		ephemeralNotice === undefined ? 'Only you can see this' : ephemeralNotice;
	const effectiveGuildTag = guildTag ?? authorProfile?.guildTag;
	const effectiveMessageId = messageId ?? props.id;

	const liftedReplies: Array<ReactNode> = [];
	const bodyChildren: Array<ReactNode> = [];
	for (const child of Children.toArray(children)) {
		if (isMessageReplyChild(child)) {
			liftedReplies.push(child);
		} else {
			bodyChildren.push(child);
		}
	}
	const hasReplyHeader = reply !== undefined || liftedReplies.length > 0;

	const resolvedProfile: DiscordUserProfile | undefined =
		authorProfile === undefined
			? undefined
			: {
					...authorProfile,
					...(avatarUrl !== undefined &&
						authorProfile.avatar === undefined && { avatar: avatarUrl }),
					...(effectiveGuildTag !== undefined && { guildTag: effectiveGuildTag }),
					...(bot !== undefined && authorProfile.bot === undefined && { bot }),
					...(verified !== undefined && authorProfile.verified === undefined && { verified }),
					...(authorProfile.botBadgeLabel === undefined && { botBadgeLabel }),
				};

	const avatarGraphic = (
		<div aria-hidden="true" className="zdc-avatar">
			{avatarUrl !== undefined && !avatarUrl.startsWith('attachment://') ? (
				<img alt="" src={avatarUrl} />
			) : (
				<span>{typeof author === 'string' ? author.slice(0, 1).toUpperCase() : '?'}</span>
			)}
		</div>
	);

	const avatarNode =
		resolvedProfile !== undefined ? (
			<UserPopoutTrigger
				profile={resolvedProfile}
				trigger={avatarGraphic}
				triggerClassName="zdc-avatar-trigger"
			/>
		) : (
			avatarGraphic
		);

	const authorStyle =
		resolvedRoleColor === undefined ? undefined : ({ color: resolvedRoleColor } as CSSProperties);

	const authorNode =
		resolvedProfile !== undefined ? (
			<UserPopoutTrigger
				profile={resolvedProfile}
				trigger={
					<strong className="zdc-author" style={authorStyle}>
						{author}
					</strong>
				}
				{...(authorStyle !== undefined && { triggerStyle: authorStyle })}
			/>
		) : (
			<strong className="zdc-author" style={authorStyle}>
				{author}
			</strong>
		);

	const article = (
		<article
			{...props}
			className={classes(
				'zdc-message',
				hasReplyHeader && 'zdc-message-has-reply',
				ephemeral && 'zdc-message-ephemeral',
				(highlighted === true || highlighted === 'jump') && 'zdc-message-highlighted',
				highlighted === 'mention' && 'zdc-message-mentioned',
				className,
			)}
			data-zdc-message-id={effectiveMessageId}
		>
			{hasReplyHeader && (
				<div className="zdc-message-reply-slot">
					{reply}
					{liftedReplies}
				</div>
			)}
			{avatarNode}
			<div className="zdc-message-body">
				<header className="zdc-message-header">
					{authorNode}
					{renderGuildTagBadge(effectiveGuildTag)}
					{bot && (
						<span className="zdc-app-badge">
							{verified && (
								<span aria-label="Verified" className="zdc-app-check" role="img">
									✓
								</span>
							)}
							{botBadgeLabel}
						</span>
					)}
					{formattedTimestamp !== undefined && formattedTimestamp.length > 0 && (
						<time title={timestampTitle}>{formattedTimestamp}</time>
					)}
					{silentLabel && (
						<svg
							className="zdc-silent"
							role="img"
							aria-label={silentLabel}
							width="14"
							height="14"
							viewBox="0 0 16 16"
							fill="currentColor"
						>
							<title>{silentLabel}</title>
							<path d="M7 2a4 4 0 0 0-4 4v2l-1.6 2.4A1 1 0 0 0 2.2 12h9.6a1 1 0 0 0 .8-1.6L11 8H8V5H7V2Zm-2 11a2 2 0 0 0 4 0Z" />
							<path
								d="M9 1h5l-4 5h5"
								stroke="currentColor"
								fill="none"
								strokeWidth="1.5"
								strokeLinejoin="round"
							/>
						</svg>
					)}
					{edited && <span className="zdc-edited-label">{editedLabel}</span>}
				</header>
				<div className="zdc-message-content">{bodyChildren}</div>
				{ephemeral && resolvedEphemeralNotice !== false && (
					<div className="zdc-ephemeral-bar">
						<span aria-hidden="true" className="zdc-ephemeral-eye">
							👁
						</span>
						<span>{resolvedEphemeralNotice}</span>
						{ephemeralDismissLabel !== undefined && (
							<>
								<span aria-hidden="true">•</span>
								<EphemeralDismissButton
									label={ephemeralDismissLabel}
									{...(onDismiss !== undefined && { onDismiss })}
								/>
							</>
						)}
					</div>
				)}
			</div>
		</article>
	);

	if (ephemeral && ephemeralDismissLabel !== undefined && onDismiss === undefined) {
		return <EphemeralDismissBoundary>{article}</EphemeralDismissBoundary>;
	}

	return article;
}

type DiscordInlineCommandProps = HTMLAttributes<HTMLSpanElement> & {
	author?: never;
	avatar?: never;
	command?: never;
	commandDetails?: string;
	showCommandIcon?: boolean;
	children?: ReactNode;
};

type DiscordCommandReplyProps = HTMLAttributes<HTMLDivElement> & {
	author?: ReactNode;
	authorProfile?: DiscordUserProfile;
	guildTag?: DiscordGuildTag | string;
	roleColor?: string;
	avatar?: string;
	usedLabel?: ReactNode | false;
	command?: ReactNode;
	commandDetails?: string;
	showCommandIcon?: boolean;
	children?: ReactNode;
};

export type DiscordCommandProps = DiscordInlineCommandProps | DiscordCommandReplyProps;

function isCommandReply(props: DiscordCommandProps): props is DiscordCommandReplyProps {
	return props.author !== undefined || props.avatar !== undefined || props.command !== undefined;
}

function renderInlineCommand(props: DiscordInlineCommandProps) {
	const { children, className, commandDetails, showCommandIcon = true } = props;
	return (
		<CommandPillControl
			{...(className !== undefined && { className })}
			{...(commandDetails !== undefined && { details: commandDetails })}
			label={children}
			showIcon={showCommandIcon}
		/>
	);
}

export function DiscordCommand(props: DiscordCommandProps) {
	if (isCommandReply(props)) {
		const {
			author,
			authorProfile,
			guildTag,
			roleColor,
			avatar,
			usedLabel = 'used',
			command,
			commandDetails,
			showCommandIcon = true,
			children,
			className,
			...replyProps
		} = props;
		const pillLabel = children ?? command;
		return (
			<DiscordReply
				{...replyProps}
				{...(author !== undefined && { author })}
				{...(authorProfile !== undefined && { authorProfile })}
				{...(guildTag !== undefined && { guildTag })}
				{...(roleColor !== undefined && { roleColor })}
				{...(avatar !== undefined && { avatar })}
				className={classes('zdc-reply-command', className)}
			>
				{usedLabel !== false && <span className="zdc-command-used">{usedLabel}</span>}
				<CommandPillControl
					{...(commandDetails !== undefined && { details: commandDetails })}
					label={pillLabel}
					showIcon={showCommandIcon}
				/>
			</DiscordReply>
		);
	}
	return renderInlineCommand(props);
}

export interface DiscordReplyProps extends HTMLAttributes<HTMLDivElement> {
	author?: ReactNode;
	authorProfile?: DiscordUserProfile;
	guildTag?: DiscordGuildTag | string;
	roleColor?: string;
	avatar?: string;
	targetMessageId?: string;
	highlightDurationMs?: number;
	onJumpToMessage?: (targetMessageId: string) => void;
	onReplyClick?: () => void;
	jumpLabel?: string;
	deleted?: boolean;
	children?: ReactNode;
}

export function DiscordReply({
	author,
	authorProfile,
	guildTag,
	roleColor,
	avatar,
	targetMessageId,
	highlightDurationMs,
	onJumpToMessage,
	onReplyClick,
	jumpLabel,
	deleted = false,
	children,
	className,
	...props
}: DiscordReplyProps) {
	const avatarUrl = normalizeMediaUrl(avatar);
	const resolvedRoleColor = normalizeColor(roleColor);
	const authorStyle =
		resolvedRoleColor === undefined ? undefined : ({ color: resolvedRoleColor } as CSSProperties);
	const effectiveGuildTag = guildTag ?? authorProfile?.guildTag;
	const isInteractive =
		!deleted &&
		(targetMessageId !== undefined || onJumpToMessage !== undefined || onReplyClick !== undefined);

	const snippetContent = deleted ? (children ?? 'Original message was deleted') : children;

	return (
		<div
			{...props}
			className={classes(
				'zdc-reply',
				isInteractive && 'zdc-reply-interactive',
				deleted && 'zdc-reply-deleted',
				className,
			)}
		>
			<span aria-hidden="true" className="zdc-reply-line" />
			{deleted ? (
				<span aria-hidden="true" className="zdc-reply-deleted-icon">
					<svg aria-hidden="true" height="12" viewBox="0 0 16 16" width="12">
						<path
							d="M2.5 8a5.5 5.5 0 1 1 11 0 5.5 5.5 0 0 1-11 0Zm8.8-2.2-5.5 5.5a4 4 0 0 0 5.5-5.5Zm-6.6 4.4 5.5-5.5a4 4 0 0 0-5.5 5.5Z"
							fill="currentColor"
						/>
					</svg>
				</span>
			) : (
				avatarUrl !== undefined &&
				!avatarUrl.startsWith('attachment://') && <img alt="" src={avatarUrl} />
			)}
			{!deleted &&
				author !== undefined &&
				(authorProfile !== undefined ? (
					<UserPopoutTrigger
						profile={{
							...authorProfile,
							...(avatarUrl !== undefined &&
								authorProfile.avatar === undefined && { avatar: avatarUrl }),
							...(effectiveGuildTag !== undefined && { guildTag: effectiveGuildTag }),
						}}
						trigger={<strong className="zdc-reply-author">{author}</strong>}
						{...(authorStyle !== undefined && { triggerStyle: authorStyle })}
					/>
				) : (
					<strong className="zdc-reply-author" style={authorStyle}>
						{author}
					</strong>
				))}
			{!deleted && renderGuildTagBadge(effectiveGuildTag)}
			{isInteractive ? (
				<ReplyJumpControl
					{...(jumpLabel !== undefined && { ariaLabel: jumpLabel })}
					className="zdc-reply-snippet"
					{...(highlightDurationMs !== undefined && { highlightDurationMs })}
					{...(onJumpToMessage !== undefined && { onJumpToMessage })}
					{...(onReplyClick !== undefined && { onReplyClick })}
					{...(targetMessageId !== undefined && { targetMessageId })}
				>
					{snippetContent}
				</ReplyJumpControl>
			) : (
				<span className="zdc-reply-snippet">{snippetContent}</span>
			)}
		</div>
	);
}

export interface DiscordEmbedProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
	color?: number | string;
	embedTitle?: ReactNode;
	url?: string;
	authorName?: ReactNode;
	authorUrl?: string;
	authorImage?: string;
	thumbnail?: string;
	image?: string;
	children?: ReactNode;
}

export function DiscordEmbed({
	color,
	embedTitle,
	url,
	authorName,
	authorUrl,
	authorImage,
	thumbnail,
	image,
	children,
	className,
	style,
	...props
}: DiscordEmbedProps) {
	const accent = normalizeColor(color);
	const authorImageUrl = normalizeMediaUrl(authorImage);
	const authorHref = normalizeLinkUrl(authorUrl);
	const thumbnailUrl = normalizeMediaUrl(thumbnail);
	const imageUrl = normalizeMediaUrl(image);
	const content = Children.toArray(children);
	const isFooter = (child: ReactNode) => isValidElement(child) && child.type === DiscordEmbedFooter;
	const titleUrl = normalizeLinkUrl(url);
	const embedStyle = {
		...style,
		...(accent !== undefined && { '--zdc-embed-accent': accent }),
	} as CSSProperties;
	return (
		<div {...props} className={classes('zdc-embed', className)} style={embedStyle}>
			<div className="zdc-embed-main">
				{authorName !== undefined && (
					<div className="zdc-embed-author">
						{authorImageUrl !== undefined && !authorImageUrl.startsWith('attachment://') && (
							<img alt="" src={authorImageUrl} />
						)}
						<strong>
							{authorHref === undefined ? (
								authorName
							) : (
								<a href={authorHref} rel="noreferrer noopener" target="_blank">
									{authorName}
								</a>
							)}
						</strong>
					</div>
				)}
				{embedTitle !== undefined && (
					<div className="zdc-embed-title">
						{titleUrl === undefined ? (
							embedTitle
						) : (
							<a href={titleUrl} rel="noreferrer noopener" target="_blank">
								{embedTitle}
							</a>
						)}
					</div>
				)}
				{content.filter((child) => !isFooter(child))}
			</div>
			{thumbnailUrl !== undefined && !thumbnailUrl.startsWith('attachment://') && (
				<img alt="" className="zdc-embed-thumbnail" src={thumbnailUrl} />
			)}
			{imageUrl !== undefined && !imageUrl.startsWith('attachment://') && (
				<img alt="" className="zdc-embed-image" src={imageUrl} />
			)}
			{content.filter(isFooter)}
		</div>
	);
}

export interface DiscordEmbedDescriptionProps extends HTMLAttributes<HTMLDivElement> {
	children: ReactNode;
}

export function DiscordEmbedDescription({
	children,
	className,
	...props
}: DiscordEmbedDescriptionProps) {
	return (
		<div {...props} className={classes('zdc-embed-description', className)}>
			{children}
		</div>
	);
}

export interface DiscordEmbedFieldsProps extends HTMLAttributes<HTMLDivElement> {
	children: ReactNode;
}

export function DiscordEmbedFields({ children, className, ...props }: DiscordEmbedFieldsProps) {
	return (
		<div {...props} className={classes('zdc-embed-fields', className)}>
			{children}
		</div>
	);
}

export interface DiscordEmbedFieldProps extends HTMLAttributes<HTMLDivElement> {
	fieldTitle: ReactNode;
	inline?: boolean;
	inlineIndex?: number;
	children: ReactNode;
}

export function DiscordEmbedField({
	fieldTitle,
	inline,
	inlineIndex,
	children,
	className,
	style,
	...props
}: DiscordEmbedFieldProps) {
	const fieldStyle = {
		...style,
		...(inline && inlineIndex !== undefined && { '--zdc-inline-index': inlineIndex }),
	} as CSSProperties;
	return (
		<div
			{...props}
			className={classes('zdc-embed-field', inline && 'zdc-embed-field-inline', className)}
			style={fieldStyle}
		>
			<strong>{fieldTitle}</strong>
			<div>{children}</div>
		</div>
	);
}

export interface DiscordEmbedFooterProps extends HTMLAttributes<HTMLDivElement> {
	footerImage?: string;
	timestamp?: TimestampValue;
	timestampFormat?: TimestampFormatOptions;
	children?: ReactNode;
}

export function DiscordEmbedFooter({
	footerImage,
	timestamp,
	timestampFormat,
	children,
	className,
	...props
}: DiscordEmbedFooterProps) {
	const imageUrl = normalizeMediaUrl(footerImage);
	const formattedTimestamp =
		timestamp === undefined ? undefined : formatTimestamp(timestamp, timestampFormat);
	return (
		<div {...props} className={classes('zdc-embed-footer', className)}>
			{imageUrl !== undefined && !imageUrl.startsWith('attachment://') && (
				<img alt="" src={imageUrl} />
			)}
			{children}
			{children !== undefined &&
				formattedTimestamp !== undefined &&
				formattedTimestamp.length > 0 && <span aria-hidden="true"> • </span>}
			{formattedTimestamp !== undefined && formattedTimestamp.length > 0 && (
				<time>{formattedTimestamp}</time>
			)}
		</div>
	);
}

export interface FormattingProps extends HTMLAttributes<HTMLElement> {
	children: ReactNode;
}

export interface DiscordMentionProps extends FormattingProps {
	type?: 'channel' | 'role' | 'user';
	profile?: DiscordUserProfile;
	color?: string;
	description?: string;
	mentionId?: string;
	onMentionClick?: () => void;
}

export function DiscordMention({
	type = 'user',
	profile,
	color,
	description,
	mentionId,
	onMentionClick,
	children,
	className,
	...props
}: DiscordMentionProps) {
	if (type === 'user' && profile !== undefined) {
		return (
			<UserPopoutTrigger
				{...(onMentionClick !== undefined && { onTriggerClick: onMentionClick })}
				profile={profile}
				trigger={children}
				triggerClassName={classes(
					'zdc-mention',
					'zdc-mention-interactive',
					'zdc-mention-user',
					className,
				)}
			/>
		);
	}
	if (
		(type === 'channel' || type === 'role') &&
		typeof children === 'string' &&
		(description !== undefined || mentionId !== undefined || onMentionClick !== undefined)
	) {
		const safeColor = normalizeColor(color);
		return (
			<MentionPopoverTrigger
				{...(className !== undefined && { className })}
				{...(safeColor !== undefined && { color: safeColor })}
				{...(description !== undefined && { description })}
				{...(mentionId !== undefined && { id: mentionId })}
				kind={type}
				label={children}
				{...(onMentionClick !== undefined && { onTriggerClick: onMentionClick })}
			/>
		);
	}
	return (
		<span {...props} className={classes('zdc-mention', className)}>
			{children}
		</span>
	);
}

export function DiscordBold({ children, className, ...props }: FormattingProps) {
	return (
		<strong {...props} className={classes('zdc-bold', className)}>
			{children}
		</strong>
	);
}

export function DiscordItalic({ children, className, ...props }: FormattingProps) {
	return (
		<em {...props} className={classes('zdc-italic', className)}>
			{children}
		</em>
	);
}

export function DiscordStrikethrough({ children, className, ...props }: FormattingProps) {
	return (
		<s {...props} className={classes('zdc-strikethrough', className)}>
			{children}
		</s>
	);
}

export interface DiscordSpoilerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	children: ReactNode;
}

export function DiscordSpoiler({ children, className, type, ...props }: DiscordSpoilerProps) {
	return (
		<button {...props} className={classes('zdc-inline-spoiler', className)} type={type ?? 'button'}>
			{children}
		</button>
	);
}

export interface DiscordTimeProps extends Omit<HTMLAttributes<HTMLTimeElement>, 'children'> {
	timestamp: TimestampValue;
	format?: TimestampFormatOptions;
}

export function DiscordTime({ timestamp, format, className, ...props }: DiscordTimeProps) {
	const value = formatTimestamp(timestamp, format);
	return (
		<time {...props} className={classes('zdc-time', className)}>
			{value}
		</time>
	);
}

export interface DiscordAttachmentsProps extends HTMLAttributes<HTMLDivElement> {
	children: ReactNode;
}

export function DiscordAttachments({ children, className, ...props }: DiscordAttachmentsProps) {
	return (
		<div {...props} className={classes('zdc-attachments', className)}>
			{children}
		</div>
	);
}

export interface DiscordCustomEmojiProps
	extends Omit<HTMLAttributes<HTMLImageElement>, 'children'> {
	name: string;
	url: string;
	animated?: boolean;
}

export function DiscordCustomEmoji({
	name,
	url,
	animated,
	className,
	...props
}: DiscordCustomEmojiProps) {
	const source = normalizeMediaUrl(url);
	if (source === undefined || source.startsWith('attachment://')) {
		return <span className={classes('zdc-custom-emoji', className)}>:{name}:</span>;
	}
	return (
		<img
			{...props}
			alt={`:${name}:`}
			className={classes('zdc-custom-emoji', animated && 'zdc-custom-emoji-animated', className)}
			src={source}
		/>
	);
}

export interface DiscordReactionsProps extends HTMLAttributes<HTMLDivElement> {
	children: ReactNode;
}

export function DiscordReactions({ children, className, ...props }: DiscordReactionsProps) {
	return (
		<div {...props} className={classes('zdc-reactions', className)}>
			{children}
		</div>
	);
}

export interface DiscordReactionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	emoji: ReactNode;
	count?: number;
	active?: boolean;
}

export function DiscordReaction({
	emoji,
	count,
	active,
	className,
	type,
	...props
}: DiscordReactionProps) {
	return (
		<button
			{...props}
			className={classes('zdc-reaction', active && 'zdc-reaction-active', className)}
			type={type ?? 'button'}
		>
			<span>{emoji}</span>
			{count !== undefined && <span>{count}</span>}
		</button>
	);
}

export interface DiscordActionRowProps extends HTMLAttributes<HTMLDivElement> {
	children: ReactNode;
}

export function DiscordActionRow({ children, className, ...props }: DiscordActionRowProps) {
	return (
		<div {...props} className={classes('zdc-action-row', 'zdc-shell-action-row', className)}>
			{children}
		</div>
	);
}

export type DiscordButtonType = 'primary' | 'secondary' | 'success' | 'destructive';

export interface DiscordButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
	type?: DiscordButtonType;
}

export function DiscordButton({
	type = 'secondary',
	children,
	className,
	...props
}: DiscordButtonProps) {
	return (
		<button
			{...props}
			className={classes('zdc-button', `zdc-shell-button-${type}`, className)}
			type="button"
		>
			{children}
		</button>
	);
}
