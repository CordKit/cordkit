import type {
	ComponentEmbedPayload,
	ComponentsV2MessagePayload,
	ComponentType,
	MessageComponent,
	ModalComponent,
	ModalPayload,
} from '@cordkit/core';

export type PreviewTheme = 'dark' | 'ash' | 'darker' | 'onyx' | 'light';
export type PreviewMode = 'message' | 'modal';

export interface PreviewProfile {
	username: string;
	displayName?: string;
	tag?: string;
	guildTag?: PreviewGuildTag | string;
	avatar?: string;
	bannerColor?: string;
	bannerImage?: string;
	bio?: string;
	bot?: boolean;
	verified?: boolean;
	botBadgeLabel?: string;
	supportsCommands?: boolean;
	mutualServers?: string;
	actionLabel?: string;
	activity?: { header: string; text: string; emoji?: string };
	messagePlaceholder?: string;
	status?: 'online' | 'idle' | 'dnd' | 'offline';
	roles?: readonly { name: string; color?: string }[];
	memberSince?: string;
}
export interface PreviewGuildTag {
	label: string;
	icon?: string;
	serverName?: string;
	serverIcon?: string;
	bannerColor?: string;
	bannerImage?: string;
	verified?: boolean;
	onlineCount?: number | string;
	memberCount?: number | string;
	onlineLabel?: string;
	membersLabel?: string;
	established?: string;
	description?: string;
	traits?: readonly (string | { label: string; emoji?: string })[];
	ctaLabel?: string;
	ctaHref?: string;
	ctaVariant?: 'success' | 'primary' | 'secondary';
	interactive?: boolean;
}
export interface PreviewAuthor {
	author?: string;
	avatar?: string;
	authorProfile?: PreviewProfile;
	roleColor?: string;
	guildTag?: PreviewGuildTag | string;
	bot?: boolean;
	verified?: boolean;
	botBadgeLabel?: string;
}
export interface PreviewTimestamp {
	timestamp?: string | number | Date;
	timestampFormat?: {
		locale?: string;
		timeZone?: string;
		dateStyle?: 'short' | 'long' | 'medium' | 'full';
		timeStyle?: 'short' | 'long' | 'medium' | 'full';
	};
	timestampTitle?: string;
}
export interface PreviewEmbed {
	title?: string;
	url?: string;
	color?: number | string;
	author?: { name: string; url?: string; icon_url?: string };
	description?: string;
	fields?: readonly { name: string; value: string; inline?: boolean }[];
	thumbnail?: { url: string };
	image?: { url: string };
	footer?: { text: string; icon_url?: string };
	timestamp?: string | number;
}
export interface PreviewAttachment {
	captions?: { url: string; language: string; label?: string };
	poster?: string;
	filename: string;
	url: string;
	content_type?: string;
	size?: number;
	spoiler?: boolean;
	description?: string;
}
export type PreviewEmoji = string | { name: string; url: string; animated?: boolean };
export interface PreviewMessage extends PreviewAuthor, PreviewTimestamp {
	id?: string;
	content?: string;
	components?: readonly MessageComponent[];
	flags?: number;
	edited?: boolean;
	editedLabel?: string;
	highlighted?: boolean | 'jump' | 'mention';
	silentLabel?: string;
	ephemeral?: boolean;
	ephemeralNotice?: string | false;
	ephemeralDismissLabel?: string;
	reply?: PreviewAuthor & {
		targetMessageId?: string;
		content?: string;
		deleted?: boolean;
		highlightDurationMs?: number;
		jumpLabel?: string;
	};
	command?: PreviewAuthor & {
		command: string;
		commandDetails?: string;
		usedLabel?: string | false;
		showCommandIcon?: boolean;
	};
	forwarded?: PreviewTimestamp & { label?: string; originChannel?: string; content: string };
	embeds?: readonly PreviewEmbed[];
	attachments?: readonly PreviewAttachment[];
	reactions?: readonly { emoji: PreviewEmoji; count?: number; active?: boolean }[];
	poll?: {
		question: string;
		answers: readonly {
			id?: string | number;
			text: string;
			votes: number;
			emoji?: PreviewEmoji;
			selected?: boolean;
		}[];
		multiSelect?: boolean;
		multiSelectLabel?: string;
		selectionLabel?: string;
		votesLabel?: string;
		footer?: string;
	};
	voice?: {
		src?: string;
		duration?: string;
		waveform?: readonly number[];
		playbackRates?: readonly number[];
		title?: string;
	};
	thread?: PreviewTimestamp & {
		name: string;
		messageCount?: number | string;
		lastAuthor?: string;
		lastAuthorAvatar?: string;
		lastMessagePreview?: string;
		defaultOpen?: boolean;
		messages?: readonly PreviewMessage[];
	};
}
export type PreviewEntry =
	| PreviewMessage
	| { kind: 'date'; label: string }
	| (PreviewAuthor &
			PreviewTimestamp & {
				kind: 'system';
				type?:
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
				content: string;
			});
export type PreviewPayloadInput =
	| readonly MessageComponent[]
	| readonly ModalComponent[]
	| ComponentsV2MessagePayload
	| ModalPayload
	| ComponentEmbedPayload
	| PreviewMessage
	| { messages: readonly PreviewEntry[] };
export type PreviewInteractionSource =
	| 'button'
	| 'overflow-item'
	| 'select'
	| 'collapsible'
	| 'color-picker'
	| 'radio'
	| 'checkbox'
	| 'file-upload'
	| 'text-input'
	| 'modal-submit'
	| 'modal-cancel'
	| 'modal-close'
	| 'mention'
	| 'vote'
	| 'reaction'
	| 'thread'
	| 'voice'
	| 'reply'
	| 'dismiss';
export interface PreviewInteractionDetail {
	source: PreviewInteractionSource;
	componentType?: ComponentType;
	customId?: string;
	label?: string;
	href?: string;
	messageId?: string;
	value?: string | readonly string[] | boolean | number | null;
}
export interface PreviewMention {
	type: 'user' | 'role' | 'channel' | 'everyone' | 'here';
	id: string;
}
export interface PreviewRenderOptions extends PreviewAuthor, PreviewTimestamp {
	theme?: import('@cordkit/core').ThemeInput;
	mode?: PreviewMode;
	messageId?: string;
	edited?: boolean;
	editedLabel?: string;
	highlighted?: boolean | 'jump' | 'mention';
	silentLabel?: string;
	ephemeral?: boolean;
	ephemeralNotice?: string | false;
	ephemeralDismissLabel?: string;
	modalTitle?: string;
	appName?: string;
	appIcon?: string;
	appIconLoading?: 'lazy' | 'eager';
	submissionNotice?: string;
	showCloseButton?: boolean;
	submitLabel?: string;
	cancelLabel?: string;
	showHeader?: boolean;
	className?: string;
	locale?: string;
	timeZone?: string;
	referenceTime?: Date;
	resolveMention?: (mention: PreviewMention) =>
		| {
				label?: string;
				color?: string;
				url?: string;
				description?: string;
				profile?: PreviewProfile;
		  }
		| undefined;
	onMentionClick?: (event: {
		type: PreviewMention['type'];
		id: string | undefined;
		label: string;
	}) => void;
	resolveAttachmentUrl?: (url: string) => string | undefined;
	fallback?: (info: { component: unknown; path: string }) => string;
	onInteraction?: (detail: PreviewInteractionDetail) => void;
}
export interface MessagePlaygroundPreset extends PreviewAuthor, PreviewTimestamp {
	id: string;
	label: string;
	mode: 'message';
	components: readonly MessageComponent[];
	message?: PreviewMessage;
}
export interface ModalPlaygroundPreset {
	id: string;
	label: string;
	mode: 'modal';
	appName?: string;
	appIcon?: string;
	modal: ModalPayload;
}
export type PlaygroundPreset = MessagePlaygroundPreset | ModalPlaygroundPreset;
