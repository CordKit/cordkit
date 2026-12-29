import type { ComponentType, SelectDefaultValueType } from '../constants';

export type Snowflake = string;

export interface ComponentBase<TType extends ComponentType> {
	type: TType;
	id?: number;
}

export interface PartialEmoji {
	id?: Snowflake | null;
	name?: string | null;
	animated?: boolean;
}

// Component payloads omit missing fields. Discord can send nulls in received emoji data.
export interface ComponentEmoji {
	id?: Snowflake;
	name?: string;
	animated?: boolean;
}

/** @deprecated Use PartialEmoji. */
export type DiscordEmoji = PartialEmoji;

export interface UnfurledMediaItemContentScanMetadata {
	flags: number;
}

export interface UnfurledMediaItem {
	url: string;
	proxy_url?: string;
	height?: number | null;
	width?: number | null;
	placeholder?: string | null;
	placeholder_version?: number | null;
	content_type?: string | null;
	flags?: number;
	content_scan_metadata?: UnfurledMediaItemContentScanMetadata;
	attachment_id?: Snowflake;
}

export interface StringSelectOption {
	label: string;
	value: string;
	description?: string;
	emoji?: PartialEmoji;
	default?: boolean;
}

/** @deprecated Use StringSelectOption. */
export type DiscordSelectOption = StringSelectOption;

export interface SelectDefaultValue<TType extends SelectDefaultValueType> {
	id: Snowflake;
	type: TType;
}

export type UserSelectDefaultValue = SelectDefaultValue<'user'>;
export type RoleSelectDefaultValue = SelectDefaultValue<'role'>;
export type MentionableSelectDefaultValue = SelectDefaultValue<'user' | 'role'>;
export type ChannelSelectDefaultValue = SelectDefaultValue<'channel'>;

export interface ChoiceOption {
	value: string;
	label: string;
	description?: string;
	default?: boolean;
}
