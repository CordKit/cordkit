import {
	type ButtonComponent,
	ButtonStyle,
	type CheckboxComponent,
	type CheckboxGroupComponent,
	type CollapsibleComponent,
	type CollapsibleItem as CollapsibleItemData,
	type ColorPickerComponent,
	ComponentType,
	type FileUploadComponent,
	type InteractiveButtonComponent,
	type InteractiveMenuActionItemComponent,
	type LabelChild,
	type LabelComponent,
	type LinkButtonComponent,
	type LinkMenuActionItemComponent,
	type MediaGalleryItem,
	type MenuActionItemComponent,
	MenuActionItemStyle,
	type MessageComponent,
	type MessageSelectComponent,
	type ModalComponent,
	type ModalSelectComponent,
	type OverflowMenuComponent,
	type OverflowMenuGroup as OverflowMenuGroupData,
	type PartialEmoji,
	type PremiumButtonComponent,
	type RadioGroupComponent,
	type SectionAccessory,
	type TextDisplayComponent,
	type TextInputComponent,
	TextInputStyle,
	type ThemeInput,
	type ThumbnailComponent,
	ThumbnailSize,
	themeName,
	themeVariables,
	type UnfurledMediaItem,
	UnfurledMediaItemContentScanMetadataFlag,
	UnfurledMediaItemFlag,
} from '@cordkit/core';
import type { ReactNode } from 'react';
import type { MentionClickEvent, MentionResolver, RenderMarkdownOptions } from './markdown';

import {
	ActionRow,
	type AttachmentUrlResolver,
	Button,
	ChannelSelect,
	Checkbox,
	CheckboxGroup,
	Collapsible,
	CollapsibleItem,
	ColorPicker,
	Container,
	File,
	FileUpload,
	Label,
	MediaGallery,
	MentionableSelect,
	MenuActionItem,
	OverflowMenu,
	OverflowMenuGroup,
	RadioGroup,
	RoleSelect,
	Section,
	Separator,
	StringSelect,
	TextDisplay,
	TextInput,
	Thumbnail,
	UserSelect,
} from './v2';

export type ComponentInteractionEvent =
	| {
			component:
				| InteractiveButtonComponent
				| InteractiveMenuActionItemComponent
				| MessageSelectComponent;
			customId: string;
			values?: readonly string[];
	  }
	| {
			component: LinkButtonComponent | LinkMenuActionItemComponent | PremiumButtonComponent;
			customId: undefined;
	  };

export interface UnknownComponentFallbackProps {
	component: unknown;
	path: string;
}

export type UnknownComponentFallback = (props: UnknownComponentFallbackProps) => ReactNode;

function DefaultFallback({ path }: UnknownComponentFallbackProps) {
	return <div className="zdc-unknown-component">Unsupported component at {path}</div>;
}

interface RuntimeFailure {
	success: false;
	component: unknown;
	path: string;
}

interface RuntimeSuccess<T> {
	success: true;
	value: T;
}

type RuntimeResult<T> = RuntimeFailure | RuntimeSuccess<T>;

function failure(component: unknown, path: string): RuntimeFailure {
	return { success: false, component, path };
}

function success<T>(value: T): RuntimeSuccess<T> {
	return { success: true, value };
}

function validated<T>(value: Record<PropertyKey, unknown>): T {
	return value as unknown as T;
}

function isRecord(value: unknown): value is Record<PropertyKey, unknown> {
	return typeof value === 'object' && value !== null;
}

function isUnknownArray(value: unknown): value is ReadonlyArray<unknown> {
	return Array.isArray(value);
}

function isIntegerInRange(value: unknown, minimum: number, maximum: number): value is number {
	return (
		typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum
	);
}

function isSupportedUnfurledMediaFlags(value: unknown): value is 0 | UnfurledMediaItemFlag {
	return value === UnfurledMediaItemFlag.None || value === UnfurledMediaItemFlag.IsAnimated;
}

const VALID_CONTENT_SCAN_MASK =
	UnfurledMediaItemContentScanMetadataFlag.IsExplicitContent |
	UnfurledMediaItemContentScanMetadataFlag.IsGoreContent |
	UnfurledMediaItemContentScanMetadataFlag.IsSelfHarmContent;

function isStringInRange(value: unknown, minimum: number, maximum: number): value is string {
	return typeof value === 'string' && value.length >= minimum && value.length <= maximum;
}

function containsWhitespaceOrControl(value: string): boolean {
	for (const character of value) {
		const code = character.charCodeAt(0);
		if (code <= 0x20 || code === 0x7f) return true;
	}
	return false;
}

function isAbsoluteHttpUrl(value: string, maximumLength: number): boolean {
	if (value.length === 0 || value.length > maximumLength || containsWhitespaceOrControl(value)) {
		return false;
	}
	try {
		const parsed = new URL(value);
		return (
			(parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
		);
	} catch {
		return false;
	}
}

function isAbsoluteLinkUrl(value: string, maximumLength: number): boolean {
	if (isAbsoluteHttpUrl(value, maximumLength)) return true;
	if (value.length === 0 || value.length > maximumLength || containsWhitespaceOrControl(value)) {
		return false;
	}
	try {
		const parsed = new URL(value);
		return (
			parsed.protocol === 'discord:' && (parsed.hostname.length > 0 || parsed.pathname.length > 0)
		);
	} catch {
		return false;
	}
}

function isAttachmentUrl(value: string): boolean {
	if (!value.startsWith('attachment://')) return false;
	const name = value.slice('attachment://'.length);
	return name.length > 0 && !containsWhitespaceOrControl(name) && !/[/?#]/u.test(name);
}

function isSnowflake(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		/^[1-9]\d{0,19}$/u.test(value) &&
		BigInt(value) <= 18_446_744_073_709_551_615n
	);
}

function parseComponentBase(
	value: unknown,
	type: number,
	path: string,
): RuntimeResult<Record<PropertyKey, unknown>> {
	if (!isRecord(value)) return failure(value, path);
	if (value.type !== type) return failure(value.type, `${path}.type`);
	if (value.id !== undefined && !isIntegerInRange(value.id, 0, 4_294_967_295)) {
		return failure(value.id, `${path}.id`);
	}
	return success(value);
}

function parseOptionalBoolean(
	record: Record<PropertyKey, unknown>,
	field: string,
	path: string,
): RuntimeFailure | undefined {
	const value = record[field];
	return value !== undefined && typeof value !== 'boolean'
		? failure(value, `${path}.${field}`)
		: undefined;
}

function parseOptionalInteger(
	record: Record<PropertyKey, unknown>,
	field: string,
	minimum: number,
	maximum: number,
	path: string,
	nullable = false,
): RuntimeFailure | undefined {
	const value = record[field];
	if (value === undefined || (nullable && value === null)) return undefined;
	return isIntegerInRange(value, minimum, maximum) ? undefined : failure(value, `${path}.${field}`);
}

function parseOptionalString(
	record: Record<PropertyKey, unknown>,
	field: string,
	minimum: number,
	maximum: number,
	path: string,
	nullable = false,
): RuntimeFailure | undefined {
	const value = record[field];
	if (value === undefined || (nullable && value === null)) return undefined;
	return isStringInRange(value, minimum, maximum) ? undefined : failure(value, `${path}.${field}`);
}

function parseEmoji(value: unknown, path: string): RuntimeResult<PartialEmoji> {
	if (!isRecord(value)) return failure(value, path);
	if (value.id !== undefined && value.id !== null && !isSnowflake(value.id)) {
		return failure(value.id, `${path}.id`);
	}
	if (value.name !== undefined && value.name !== null && typeof value.name !== 'string') {
		return failure(value.name, `${path}.name`);
	}
	const animatedFailure = parseOptionalBoolean(value, 'animated', path);
	if (animatedFailure !== undefined) return animatedFailure;
	if (
		(value.id === undefined || value.id === null) &&
		(value.name === undefined || value.name === null)
	) {
		return failure(value, path);
	}
	return success(value as PartialEmoji);
}

function parseMedia(value: unknown, path: string): RuntimeResult<UnfurledMediaItem> {
	if (!isRecord(value)) return failure(value, path);
	if (typeof value.url !== 'string') return failure(value.url, `${path}.url`);
	const validAttachment = isAttachmentUrl(value.url);
	if (!validAttachment && !isAbsoluteHttpUrl(value.url, 2_048)) {
		return failure(value.url, `${path}.url`);
	}
	if (
		value.proxy_url !== undefined &&
		(typeof value.proxy_url !== 'string' || !isAbsoluteHttpUrl(value.proxy_url, 2_048))
	) {
		return failure(value.proxy_url, `${path}.proxy_url`);
	}
	for (const field of ['height', 'width'] as const) {
		const fieldFailure = parseOptionalInteger(value, field, 0, 2_147_483_647, path, true);
		if (fieldFailure !== undefined) return fieldFailure;
	}
	const placeholderFailure = parseOptionalString(value, 'placeholder', 0, 2_048, path, true);
	if (placeholderFailure !== undefined) return placeholderFailure;
	const placeholderVersionFailure = parseOptionalInteger(
		value,
		'placeholder_version',
		0,
		2_147_483_647,
		path,
		true,
	);
	if (placeholderVersionFailure !== undefined) return placeholderVersionFailure;
	const contentTypeFailure = parseOptionalString(value, 'content_type', 1, 255, path, true);
	if (contentTypeFailure !== undefined) return contentTypeFailure;
	if (value.flags !== undefined && !isSupportedUnfurledMediaFlags(value.flags)) {
		return failure(value.flags, `${path}.flags`);
	}
	if (value.content_scan_metadata !== undefined) {
		if (!isRecord(value.content_scan_metadata)) {
			return failure(value.content_scan_metadata, `${path}.content_scan_metadata`);
		}
		const scanFlags = value.content_scan_metadata.flags;
		if (
			typeof scanFlags !== 'number' ||
			!Number.isInteger(scanFlags) ||
			scanFlags < 0 ||
			(scanFlags & ~VALID_CONTENT_SCAN_MASK) !== 0
		) {
			return failure(scanFlags, `${path}.content_scan_metadata.flags`);
		}
	}
	if (value.attachment_id !== undefined && !isSnowflake(value.attachment_id)) {
		return failure(value.attachment_id, `${path}.attachment_id`);
	}
	return success(validated<UnfurledMediaItem>(value));
}

function parseButton(value: unknown, path: string): RuntimeResult<ButtonComponent> {
	const base = parseComponentBase(value, ComponentType.Button, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isIntegerInRange(record.style, ButtonStyle.Primary, ButtonStyle.Premium)) {
		return failure(record.style, `${path}.style`);
	}
	const disabledFailure = parseOptionalBoolean(record, 'disabled', path);
	if (disabledFailure !== undefined) return disabledFailure;
	const labelFailure = parseOptionalString(record, 'label', 1, 80, path);
	if (labelFailure !== undefined) return labelFailure;
	if (record.emoji !== undefined) {
		const emoji = parseEmoji(record.emoji, `${path}.emoji`);
		if (!emoji.success) return emoji;
	}
	if (record.style === ButtonStyle.Link) {
		if (typeof record.url !== 'string' || !isAbsoluteLinkUrl(record.url, 512)) {
			return failure(record.url, `${path}.url`);
		}
		if (record.custom_id !== undefined) return failure(record.custom_id, `${path}.custom_id`);
		if (record.sku_id !== undefined) return failure(record.sku_id, `${path}.sku_id`);
	} else if (record.style === ButtonStyle.Premium) {
		if (!isSnowflake(record.sku_id)) return failure(record.sku_id, `${path}.sku_id`);
		for (const field of ['custom_id', 'url', 'label', 'emoji'] as const) {
			if (record[field] !== undefined) return failure(record[field], `${path}.${field}`);
		}
	} else {
		if (!isStringInRange(record.custom_id, 1, 100)) {
			return failure(record.custom_id, `${path}.custom_id`);
		}
		if (record.url !== undefined) return failure(record.url, `${path}.url`);
		if (record.sku_id !== undefined) return failure(record.sku_id, `${path}.sku_id`);
	}
	if (
		record.style !== ButtonStyle.Premium &&
		record.label === undefined &&
		record.emoji === undefined
	) {
		return failure(record, path);
	}
	return success(validated<ButtonComponent>(record));
}

function parseMenuActionItem(value: unknown, path: string): RuntimeResult<MenuActionItemComponent> {
	const base = parseComponentBase(value, ComponentType.MenuActionItem, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.label, 1, 80)) {
		return failure(record.label, `${path}.label`);
	}
	const descriptionFailure = parseOptionalString(record, 'description', 1, 100, path);
	if (descriptionFailure !== undefined) return descriptionFailure;
	const disabledFailure = parseOptionalBoolean(record, 'disabled', path);
	if (disabledFailure !== undefined) return disabledFailure;
	if (record.emoji !== undefined) {
		const emoji = parseEmoji(record.emoji, `${path}.emoji`);
		if (!emoji.success) return emoji;
	}
	const style = record.style ?? MenuActionItemStyle.Default;
	if (
		style !== MenuActionItemStyle.Default &&
		style !== MenuActionItemStyle.Danger &&
		style !== MenuActionItemStyle.Link
	) {
		return failure(record.style, `${path}.style`);
	}
	if (style === MenuActionItemStyle.Link) {
		if (typeof record.url !== 'string' || !isAbsoluteLinkUrl(record.url, 512)) {
			return failure(record.url, `${path}.url`);
		}
		if (record.custom_id !== undefined) return failure(record.custom_id, `${path}.custom_id`);
	} else {
		if (!isStringInRange(record.custom_id, 1, 100)) {
			return failure(record.custom_id, `${path}.custom_id`);
		}
		if (record.url !== undefined) return failure(record.url, `${path}.url`);
	}
	return success(validated<MenuActionItemComponent>(record));
}

function parseOverflowMenuGroup(
	value: unknown,
	path: string,
): RuntimeResult<OverflowMenuGroupData> {
	if (!isRecord(value)) return failure(value, path);
	const labelFailure = parseOptionalString(value, 'label', 1, 80, path);
	if (labelFailure !== undefined) return labelFailure;
	if (
		!isUnknownArray(value.components) ||
		value.components.length < 1 ||
		value.components.length > 8
	) {
		return failure(value.components, `${path}.components`);
	}
	for (const [index, item] of value.components.entries()) {
		const parsed = parseMenuActionItem(item, `${path}.components[${index}]`);
		if (!parsed.success) return parsed;
	}
	return success(validated<OverflowMenuGroupData>(value));
}

function parseOverflowMenu(value: unknown, path: string): RuntimeResult<OverflowMenuComponent> {
	const base = parseComponentBase(value, ComponentType.OverflowMenu, path);
	if (!base.success) return base;
	const groups = base.value.groups;
	if (!isUnknownArray(groups) || groups.length < 1 || groups.length > 8) {
		return failure(groups, `${path}.groups`);
	}
	let totalItems = 0;
	for (const [index, group] of groups.entries()) {
		const parsed = parseOverflowMenuGroup(group, `${path}.groups[${index}]`);
		if (!parsed.success) return parsed;
		totalItems += parsed.value.components.length;
	}
	if (totalItems > 8) return failure(groups, `${path}.groups`);
	return success(validated<OverflowMenuComponent>(base.value));
}

function parseStringSelectOption(value: unknown, path: string): RuntimeFailure | undefined {
	if (!isRecord(value)) return failure(value, path);
	if (!isStringInRange(value.label, 1, 100)) return failure(value.label, `${path}.label`);
	if (!isStringInRange(value.value, 1, 100)) return failure(value.value, `${path}.value`);
	const descriptionFailure = parseOptionalString(value, 'description', 1, 100, path);
	if (descriptionFailure !== undefined) return descriptionFailure;
	const defaultFailure = parseOptionalBoolean(value, 'default', path);
	if (defaultFailure !== undefined) return defaultFailure;
	if (value.emoji !== undefined) {
		const emoji = parseEmoji(value.emoji, `${path}.emoji`);
		if (!emoji.success) return emoji;
	}
	return undefined;
}

function parseSelectDefaults(
	record: Record<PropertyKey, unknown>,
	type: number,
	path: string,
): RuntimeFailure | undefined {
	if (record.default_values === undefined) return undefined;
	if (!isUnknownArray(record.default_values)) {
		return failure(record.default_values, `${path}.default_values`);
	}
	if (record.default_values.length > 25) {
		return failure(record.default_values, `${path}.default_values`);
	}
	for (const [index, item] of record.default_values.entries()) {
		const itemPath = `${path}.default_values[${index}]`;
		if (!isRecord(item)) return failure(item, itemPath);
		if (!isSnowflake(item.id)) return failure(item.id, `${itemPath}.id`);
		const validKind =
			(type === ComponentType.UserSelect && item.type === 'user') ||
			(type === ComponentType.RoleSelect && item.type === 'role') ||
			(type === ComponentType.MentionableSelect &&
				(item.type === 'user' || item.type === 'role')) ||
			(type === ComponentType.ChannelSelect && item.type === 'channel');
		if (!validKind) return failure(item.type, `${itemPath}.type`);
	}
	return undefined;
}

function parseSelect(
	value: unknown,
	path: string,
	context: 'message' | 'modal',
): RuntimeResult<MessageSelectComponent | ModalSelectComponent> {
	if (!isRecord(value)) return failure(value, path);
	if (
		value.type !== ComponentType.StringSelect &&
		value.type !== ComponentType.UserSelect &&
		value.type !== ComponentType.RoleSelect &&
		value.type !== ComponentType.MentionableSelect &&
		value.type !== ComponentType.ChannelSelect
	) {
		return failure(value.type, `${path}.type`);
	}
	const selectType = value.type;
	const base = parseComponentBase(value, selectType, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	const placeholderFailure = parseOptionalString(record, 'placeholder', 1, 150, path);
	if (placeholderFailure !== undefined) return placeholderFailure;
	const minimumFailure = parseOptionalInteger(record, 'min_values', 0, 25, path);
	if (minimumFailure !== undefined) return minimumFailure;
	const maximumFailure = parseOptionalInteger(record, 'max_values', 1, 25, path);
	if (maximumFailure !== undefined) return maximumFailure;
	if (
		typeof record.min_values === 'number' &&
		typeof record.max_values === 'number' &&
		record.min_values > record.max_values
	) {
		return failure(record.min_values, `${path}.min_values`);
	}
	const effectiveMinimum = typeof record.min_values === 'number' ? record.min_values : 1;
	const effectiveMaximum = typeof record.max_values === 'number' ? record.max_values : 1;
	const disabledFailure = parseOptionalBoolean(record, 'disabled', path);
	if (disabledFailure !== undefined) return disabledFailure;
	const requiredFailure = parseOptionalBoolean(record, 'required', path);
	if (requiredFailure !== undefined) return requiredFailure;
	if (context === 'message' && record.required !== undefined) {
		return failure(record.required, `${path}.required`);
	}
	if (context === 'modal' && record.disabled !== undefined) {
		return failure(record.disabled, `${path}.disabled`);
	}
	if (record.type === ComponentType.StringSelect) {
		if (!isUnknownArray(record.options)) return failure(record.options, `${path}.options`);
		if (record.options.length < 1 || record.options.length > 25) {
			return failure(record.options, `${path}.options`);
		}
		const values = new Set<string>();
		let defaultCount = 0;
		for (const [index, option] of record.options.entries()) {
			const optionPath = `${path}.options[${index}]`;
			const optionFailure = parseStringSelectOption(option, optionPath);
			if (optionFailure !== undefined) return optionFailure;
			if (isRecord(option) && typeof option.value === 'string') {
				if (values.has(option.value)) return failure(option.value, `${optionPath}.value`);
				values.add(option.value);
				if (option.default === true) defaultCount += 1;
			}
		}
		if (typeof record.min_values === 'number' && record.min_values > record.options.length) {
			return failure(record.min_values, `${path}.min_values`);
		}
		if (typeof record.max_values === 'number' && record.max_values > record.options.length) {
			return failure(record.max_values, `${path}.max_values`);
		}
		if (defaultCount > 0 && (defaultCount < effectiveMinimum || defaultCount > effectiveMaximum)) {
			return failure(record.options, `${path}.options`);
		}
		if (record.default_values !== undefined) {
			return failure(record.default_values, `${path}.default_values`);
		}
	} else {
		if (record.options !== undefined) return failure(record.options, `${path}.options`);
		const defaultsFailure = parseSelectDefaults(record, selectType, path);
		if (defaultsFailure !== undefined) return defaultsFailure;
		const defaultCount = isUnknownArray(record.default_values) ? record.default_values.length : 0;
		if (defaultCount > 0 && (defaultCount < effectiveMinimum || defaultCount > effectiveMaximum)) {
			return failure(record.default_values, `${path}.default_values`);
		}
		if (record.type === ComponentType.ChannelSelect && record.channel_types !== undefined) {
			if (
				!isUnknownArray(record.channel_types) ||
				record.channel_types.length < 1 ||
				record.channel_types.length > 25
			) {
				return failure(record.channel_types, `${path}.channel_types`);
			}
			for (const [index, channelType] of record.channel_types.entries()) {
				if (!isIntegerInRange(channelType, 0, 255)) {
					return failure(channelType, `${path}.channel_types[${index}]`);
				}
			}
		} else if (record.type !== ComponentType.ChannelSelect && record.channel_types !== undefined) {
			return failure(record.channel_types, `${path}.channel_types`);
		}
	}
	return success(validated<MessageSelectComponent>(record));
}

function parseTextDisplay(value: unknown, path: string): RuntimeResult<TextDisplayComponent> {
	const base = parseComponentBase(value, ComponentType.TextDisplay, path);
	if (!base.success) return base;
	if (!isStringInRange(base.value.content, 1, 4_000)) {
		return failure(base.value.content, `${path}.content`);
	}
	return success(validated<TextDisplayComponent>(base.value));
}

function parseThumbnail(value: unknown, path: string): RuntimeResult<ThumbnailComponent> {
	const base = parseComponentBase(value, ComponentType.Thumbnail, path);
	if (!base.success) return base;
	const media = parseMedia(base.value.media, `${path}.media`);
	if (!media.success) return media;
	const descriptionFailure = parseOptionalString(base.value, 'description', 1, 1_024, path, true);
	if (descriptionFailure !== undefined) return descriptionFailure;
	const spoilerFailure = parseOptionalBoolean(base.value, 'spoiler', path);
	if (spoilerFailure !== undefined) return spoilerFailure;
	const sizeFailure = parseOptionalInteger(
		base.value,
		'size',
		ThumbnailSize.LargeResponsive,
		ThumbnailSize.Small,
		path,
	);
	if (sizeFailure !== undefined) return sizeFailure;
	return success(validated<ThumbnailComponent>(base.value));
}

function parseAccessory(value: unknown, path: string): RuntimeResult<SectionAccessory> {
	if (!isRecord(value)) return failure(value, path);
	if (value.type === ComponentType.Button) return parseButton(value, path);
	if (value.type === ComponentType.Thumbnail) return parseThumbnail(value, path);
	if (value.type === ComponentType.OverflowMenu) return parseOverflowMenu(value, path);
	return failure(value.type, `${path}.type`);
}

function parseGalleryItem(value: unknown, path: string): RuntimeResult<MediaGalleryItem> {
	if (!isRecord(value)) return failure(value, path);
	const media = parseMedia(value.media, `${path}.media`);
	if (!media.success) return media;
	const descriptionFailure = parseOptionalString(value, 'description', 1, 1_024, path, true);
	if (descriptionFailure !== undefined) return descriptionFailure;
	const spoilerFailure = parseOptionalBoolean(value, 'spoiler', path);
	if (spoilerFailure !== undefined) return spoilerFailure;
	return success(validated<MediaGalleryItem>(value));
}

function parseCollapsibleItem(value: unknown, path: string): RuntimeResult<CollapsibleItemData> {
	if (!isRecord(value)) return failure(value, path);
	if (!isStringInRange(value.label, 1, 100)) return failure(value.label, `${path}.label`);
	const descriptionFailure = parseOptionalString(value, 'description', 1, 100, path, true);
	if (descriptionFailure !== undefined) return descriptionFailure;
	const expandedFailure = parseOptionalBoolean(value, 'expanded', path);
	if (expandedFailure !== undefined) return expandedFailure;
	if (
		!isUnknownArray(value.components) ||
		value.components.length < 1 ||
		value.components.length > 39
	) {
		return failure(value.components, `${path}.components`);
	}
	for (const [index, child] of value.components.entries()) {
		const parsed = parseMessageComponent(child, `${path}.components[${index}]`, {
			allowContainer: false,
			allowCollapsible: false,
		});
		if (!parsed.success) return parsed;
	}
	return success(
		validated<CollapsibleItemData>(
			value.description === null ? { ...value, description: undefined } : value,
		),
	);
}

function parseCollapsible(value: unknown, path: string): RuntimeResult<CollapsibleComponent> {
	const base = parseComponentBase(value, ComponentType.Collapsible, path);
	if (!base.success) return base;
	if (
		!isUnknownArray(base.value.items) ||
		base.value.items.length < 1 ||
		base.value.items.length > 10
	) {
		return failure(base.value.items, `${path}.items`);
	}
	for (const [index, item] of base.value.items.entries()) {
		const parsed = parseCollapsibleItem(item, `${path}.items[${index}]`);
		if (!parsed.success) return parsed;
	}
	return success(validated<CollapsibleComponent>(base.value));
}

function parseMessageComponent(
	value: unknown,
	path: string,
	options: { allowContainer: boolean; allowCollapsible: boolean } = {
		allowContainer: true,
		allowCollapsible: true,
	},
): RuntimeResult<MessageComponent> {
	if (!isRecord(value)) return failure(value, path);
	if (value.type === ComponentType.ActionRow) {
		const base = parseComponentBase(value, ComponentType.ActionRow, path);
		if (!base.success) return base;
		const children = base.value.components;
		if (!isUnknownArray(children)) return failure(children, `${path}.components`);
		if (children.length < 1 || children.length > 5) {
			return failure(children, `${path}.components`);
		}
		const first = children[0];
		if (!isRecord(first)) return failure(first, `${path}.components[0]`);
		const buttonLike =
			first.type === ComponentType.Button || first.type === ComponentType.OverflowMenu;
		if (!buttonLike && children.length !== 1) return failure(children, `${path}.components`);
		for (const [index, child] of children.entries()) {
			const childPath = `${path}.components[${index}]`;
			if (!isRecord(child)) return failure(child, childPath);
			const childIsButtonLike =
				child.type === ComponentType.Button || child.type === ComponentType.OverflowMenu;
			if (buttonLike !== childIsButtonLike) return failure(child, childPath);
			const parsed =
				child.type === ComponentType.Button
					? parseButton(child, childPath)
					: child.type === ComponentType.OverflowMenu
						? parseOverflowMenu(child, childPath)
						: parseSelect(child, childPath, 'message');
			if (!parsed.success) return parsed;
		}
		return success(validated<MessageComponent>(base.value));
	}
	if (value.type === ComponentType.Collapsible) {
		if (!options.allowCollapsible) return failure(value, path);
		return parseCollapsible(value, path);
	}
	if (value.type === ComponentType.Section) {
		const base = parseComponentBase(value, ComponentType.Section, path);
		if (!base.success) return base;
		const children = base.value.components;
		if (!isUnknownArray(children) || children.length < 1 || children.length > 3) {
			return failure(children, `${path}.components`);
		}
		for (const [index, child] of children.entries()) {
			const parsed = parseTextDisplay(child, `${path}.components[${index}]`);
			if (!parsed.success) return parsed;
		}
		const accessory = parseAccessory(base.value.accessory, `${path}.accessory`);
		if (!accessory.success) return accessory;
		return success(validated<MessageComponent>(base.value));
	}
	if (value.type === ComponentType.TextDisplay) return parseTextDisplay(value, path);
	if (value.type === ComponentType.MediaGallery) {
		const base = parseComponentBase(value, ComponentType.MediaGallery, path);
		if (!base.success) return base;
		if (
			!isUnknownArray(base.value.items) ||
			base.value.items.length < 1 ||
			base.value.items.length > 10
		) {
			return failure(base.value.items, `${path}.items`);
		}
		for (const [index, item] of base.value.items.entries()) {
			const parsed = parseGalleryItem(item, `${path}.items[${index}]`);
			if (!parsed.success) return parsed;
		}
		return success(validated<MessageComponent>(base.value));
	}
	if (value.type === ComponentType.File) {
		const base = parseComponentBase(value, ComponentType.File, path);
		if (!base.success) return base;
		const media = parseMedia(base.value.file, `${path}.file`);
		if (!media.success) return media;
		const spoilerFailure = parseOptionalBoolean(base.value, 'spoiler', path);
		if (spoilerFailure !== undefined) return spoilerFailure;
		const nameFailure = parseOptionalString(base.value, 'name', 1, 255, path);
		if (nameFailure !== undefined) return nameFailure;
		const sizeFailure = parseOptionalInteger(base.value, 'size', 0, Number.MAX_SAFE_INTEGER, path);
		if (sizeFailure !== undefined) return sizeFailure;
		return success(validated<MessageComponent>(base.value));
	}
	if (value.type === ComponentType.Separator) {
		const base = parseComponentBase(value, ComponentType.Separator, path);
		if (!base.success) return base;
		const dividerFailure = parseOptionalBoolean(base.value, 'divider', path);
		if (dividerFailure !== undefined) return dividerFailure;
		if (base.value.spacing !== undefined && base.value.spacing !== 1 && base.value.spacing !== 2) {
			return failure(base.value.spacing, `${path}.spacing`);
		}
		return success(validated<MessageComponent>(base.value));
	}
	if (value.type === ComponentType.Container) {
		if (!options.allowContainer) return failure(value, path);
		const base = parseComponentBase(value, ComponentType.Container, path);
		if (!base.success) return base;
		if (!isUnknownArray(base.value.components) || base.value.components.length === 0) {
			return failure(base.value.components, `${path}.components`);
		}
		const accentFailure = parseOptionalInteger(base.value, 'accent_color', 0, 0xffffff, path, true);
		if (accentFailure !== undefined) return accentFailure;
		const spoilerFailure = parseOptionalBoolean(base.value, 'spoiler', path);
		if (spoilerFailure !== undefined) return spoilerFailure;
		for (const [index, child] of base.value.components.entries()) {
			const parsed = parseMessageComponent(child, `${path}.components[${index}]`, {
				allowContainer: false,
				allowCollapsible: true,
			});
			if (!parsed.success) return parsed;
		}
		return success(validated<MessageComponent>(base.value));
	}
	return failure(value.type, `${path}.type`);
}

function stableKey(component: { type: number; id?: number }, path: string): string {
	return `${component.type}:${component.id ?? 'none'}:${path}`;
}

function groupStableKey(group: OverflowMenuGroupData, path: string): string {
	const first = group.components[0];
	const firstToken =
		first === undefined
			? 'empty'
			: first.style === MenuActionItemStyle.Link
				? first.url
				: first.custom_id;
	return `${group.label ?? 'group'}:${firstToken}:${path}`;
}

function collapsibleItemStableKey(item: CollapsibleItemData, path: string): string {
	const first = item.components[0];
	const firstToken = first === undefined ? 'empty' : `${first.type}:${first.id ?? 'none'}`;
	return `${item.label}:${firstToken}:${path}`;
}

function runtimeKey(component: unknown, path: string): string {
	return isRecord(component) && typeof component.type === 'number'
		? `${component.type}:${typeof component.id === 'number' ? component.id : 'none'}:${path}`
		: `unknown:${path}`;
}

function emitButtonInteraction(
	component: ButtonComponent,
	callback: ((event: ComponentInteractionEvent) => void) | undefined,
): void {
	if (component.style === ButtonStyle.Link || component.style === ButtonStyle.Premium) {
		callback?.({ component, customId: undefined });
	} else callback?.({ component, customId: component.custom_id });
}

function emitMenuActionInteraction(
	component: MenuActionItemComponent,
	callback: ((event: ComponentInteractionEvent) => void) | undefined,
): void {
	if (component.style === MenuActionItemStyle.Link) {
		callback?.({ component, customId: undefined });
	} else callback?.({ component, customId: component.custom_id });
}

function renderButton(
	component: ButtonComponent,
	path: string,
	onInteraction: ((event: ComponentInteractionEvent) => void) | undefined,
): ReactNode {
	const common = {
		...(onInteraction !== undefined && {
			onComponentInteraction: (source: ButtonComponent) =>
				emitButtonInteraction(source, onInteraction),
		}),
	};
	const key = stableKey(component, path);
	if (component.style === ButtonStyle.Link) {
		return (
			<Button
				{...common}
				{...(component.disabled !== undefined && { disabled: component.disabled })}
				{...(component.emoji !== undefined && { emoji: component.emoji })}
				{...(component.id !== undefined && { id: component.id })}
				{...(component.label !== undefined && { label: component.label })}
				key={key}
				style={component.style}
				url={component.url}
			/>
		);
	}
	if (component.style === ButtonStyle.Premium) {
		return (
			<Button
				{...common}
				{...(component.disabled !== undefined && { disabled: component.disabled })}
				{...(component.id !== undefined && { id: component.id })}
				key={key}
				skuId={component.sku_id}
				style={component.style}
			/>
		);
	}
	return (
		<Button
			{...common}
			{...(component.disabled !== undefined && { disabled: component.disabled })}
			{...(component.emoji !== undefined && { emoji: component.emoji })}
			{...(component.id !== undefined && { id: component.id })}
			{...(component.label !== undefined && { label: component.label })}
			customId={component.custom_id}
			key={key}
			style={component.style}
		/>
	);
}

function renderMenuActionItem(
	component: MenuActionItemComponent,
	path: string,
	onInteraction: ((event: ComponentInteractionEvent) => void) | undefined,
): ReactNode {
	const common = {
		...(onInteraction !== undefined && {
			onComponentInteraction: (source: MenuActionItemComponent) =>
				emitMenuActionInteraction(source, onInteraction),
		}),
		...(component.description !== undefined && { description: component.description }),
		...(component.disabled !== undefined && { disabled: component.disabled }),
		...(component.emoji !== undefined && { emoji: component.emoji }),
		...(component.id !== undefined && { id: component.id }),
	};
	const key = stableKey(component, path);
	if (component.style === MenuActionItemStyle.Link) {
		return (
			<MenuActionItem
				{...common}
				key={key}
				label={component.label}
				style={MenuActionItemStyle.Link}
				url={component.url}
			/>
		);
	}
	return (
		<MenuActionItem
			{...common}
			{...(component.style !== undefined && { style: component.style })}
			customId={component.custom_id}
			key={key}
			label={component.label}
		/>
	);
}

function renderOverflowMenu(
	component: OverflowMenuComponent,
	path: string,
	onInteraction: ((event: ComponentInteractionEvent) => void) | undefined,
): ReactNode {
	const key = stableKey(component, path);
	return (
		<OverflowMenu {...(component.id !== undefined && { id: component.id })} key={key}>
			{component.groups.map((group, groupIndex) => (
				<OverflowMenuGroup
					{...(group.label !== undefined && { label: group.label })}
					key={groupStableKey(group, `${path}.groups[${groupIndex}]`)}
				>
					{group.components.map((item, itemIndex) =>
						renderMenuActionItem(
							item,
							`${path}.groups[${groupIndex}].components[${itemIndex}]`,
							onInteraction,
						),
					)}
				</OverflowMenuGroup>
			))}
		</OverflowMenu>
	);
}

function renderSelect(
	component: MessageSelectComponent | ModalSelectComponent,
	path: string,
	onInteraction: ((event: ComponentInteractionEvent) => void) | undefined,
	onValueChange?: (values: readonly string[]) => void,
): ReactNode {
	const contextProps =
		component.required !== undefined
			? { required: component.required }
			: component.disabled !== undefined
				? { disabled: component.disabled }
				: {};
	const common = {
		...contextProps,
		...(onValueChange && { onValueChange }),
		...(onInteraction !== undefined && {
			onComponentInteraction: (source: MessageSelectComponent, values: readonly string[]) =>
				onInteraction({ component: source, customId: source.custom_id, values }),
		}),
		...(component.id !== undefined && { id: component.id }),
		...(component.max_values !== undefined && { maxValues: component.max_values }),
		...(component.min_values !== undefined && { minValues: component.min_values }),
		...(component.placeholder !== undefined && { placeholder: component.placeholder }),
	};
	const key = stableKey(component, path);
	switch (component.type) {
		case ComponentType.StringSelect:
			return (
				<StringSelect
					{...common}
					customId={component.custom_id}
					key={key}
					options={component.options}
				/>
			);
		case ComponentType.UserSelect:
			return (
				<UserSelect
					{...common}
					{...(component.default_values !== undefined && {
						defaultValues: component.default_values,
					})}
					customId={component.custom_id}
					key={key}
				/>
			);
		case ComponentType.RoleSelect:
			return (
				<RoleSelect
					{...common}
					{...(component.default_values !== undefined && {
						defaultValues: component.default_values,
					})}
					customId={component.custom_id}
					key={key}
				/>
			);
		case ComponentType.MentionableSelect:
			return (
				<MentionableSelect
					{...common}
					{...(component.default_values !== undefined && {
						defaultValues: component.default_values,
					})}
					customId={component.custom_id}
					key={key}
				/>
			);
		case ComponentType.ChannelSelect:
			return (
				<ChannelSelect
					{...common}
					{...(component.channel_types !== undefined && {
						channelTypes: component.channel_types,
					})}
					{...(component.default_values !== undefined && {
						defaultValues: component.default_values,
					})}
					customId={component.custom_id}
					key={key}
				/>
			);
	}
}

function renderAccessory(
	accessory: SectionAccessory,
	path: string,
	onInteraction: ((event: ComponentInteractionEvent) => void) | undefined,
	resolveAttachmentUrl: AttachmentUrlResolver | undefined,
): ReactNode {
	if (accessory.type === ComponentType.Button) {
		return renderButton(accessory, path, onInteraction);
	}
	if (accessory.type === ComponentType.OverflowMenu) {
		return renderOverflowMenu(accessory, path, onInteraction);
	}
	return (
		<Thumbnail
			{...(accessory.description !== undefined && { description: accessory.description })}
			{...(accessory.id !== undefined && { id: accessory.id })}
			{...(accessory.size !== undefined && { size: accessory.size })}
			{...(accessory.spoiler !== undefined && { spoiler: accessory.spoiler })}
			{...(resolveAttachmentUrl !== undefined && { resolveAttachmentUrl })}
			media={accessory.media}
		/>
	);
}

export interface ComponentRendererProps {
	component: MessageComponent;
	path?: string;
	onInteraction?: (event: ComponentInteractionEvent) => void;
	onCollapsibleChange?: (label: string, open: boolean) => void;
	onMentionClick?: (event: MentionClickEvent) => void;
	markdownOptions?: RenderMarkdownOptions;
	resolveAttachmentUrl?: AttachmentUrlResolver;
	resolveMention?: MentionResolver;
	fallback?: UnknownComponentFallback;
}

export function ComponentRenderer({
	component,
	path = 'component',
	onCollapsibleChange,
	onInteraction,
	markdownOptions,
	onMentionClick,
	resolveAttachmentUrl,
	resolveMention,
	fallback = DefaultFallback,
}: ComponentRendererProps): ReactNode {
	const parsed = parseMessageComponent(component, path);
	if (!parsed.success) return fallback({ component: parsed.component, path: parsed.path });
	const safeComponent = parsed.value;
	switch (safeComponent.type) {
		case ComponentType.ActionRow:
			return (
				<ActionRow {...(safeComponent.id !== undefined && { id: safeComponent.id })}>
					{safeComponent.components.map((child, index) =>
						child.type === ComponentType.Button
							? renderButton(child, `${path}.components[${index}]`, onInteraction)
							: child.type === ComponentType.OverflowMenu
								? renderOverflowMenu(child, `${path}.components[${index}]`, onInteraction)
								: renderSelect(child, `${path}.components[${index}]`, onInteraction),
					)}
				</ActionRow>
			);
		case ComponentType.Collapsible:
			return (
				<Collapsible {...(safeComponent.id !== undefined && { id: safeComponent.id })}>
					{safeComponent.items.map((item, itemIndex) => (
						<CollapsibleItem
							{...(onCollapsibleChange && {
								onOpenChange: (open: boolean) => onCollapsibleChange(item.label, open),
							})}
							{...(item.description !== undefined && { description: item.description })}
							{...(item.expanded !== undefined && { expanded: item.expanded })}
							key={collapsibleItemStableKey(item, `${path}.items[${itemIndex}]`)}
							label={item.label}
						>
							{item.components.map((child, childIndex) => (
								<ComponentRenderer
									component={child}
									fallback={fallback}
									key={stableKey(child, `${path}.items[${itemIndex}].components[${childIndex}]`)}
									{...(onCollapsibleChange && { onCollapsibleChange })}
									{...(onInteraction !== undefined && { onInteraction })}
									{...(markdownOptions && { markdownOptions })}
									{...(onMentionClick !== undefined && { onMentionClick })}
									{...(resolveAttachmentUrl !== undefined && { resolveAttachmentUrl })}
									{...(resolveMention !== undefined && { resolveMention })}
									path={`${path}.items[${itemIndex}].components[${childIndex}]`}
								/>
							))}
						</CollapsibleItem>
					))}
				</Collapsible>
			);
		case ComponentType.Section:
			return (
				<Section
					accessory={renderAccessory(
						safeComponent.accessory,
						`${path}.accessory`,
						onInteraction,
						resolveAttachmentUrl,
					)}
					{...(safeComponent.id !== undefined && { id: safeComponent.id })}
				>
					{safeComponent.components.map((child, index) => (
						<TextDisplay
							content={child.content}
							{...(child.id !== undefined && { id: child.id })}
							key={stableKey(child, `${path}.components[${index}]`)}
							{...(markdownOptions && { markdownOptions })}
							{...(onMentionClick !== undefined && { onMentionClick })}
							{...(resolveMention !== undefined && { resolveMention })}
						/>
					))}
				</Section>
			);
		case ComponentType.TextDisplay:
			return (
				<TextDisplay
					content={safeComponent.content}
					{...(safeComponent.id !== undefined && { id: safeComponent.id })}
					{...(markdownOptions && { markdownOptions })}
					{...(onMentionClick !== undefined && { onMentionClick })}
					{...(resolveMention !== undefined && { resolveMention })}
				/>
			);
		case ComponentType.MediaGallery:
			return (
				<MediaGallery
					{...(safeComponent.id !== undefined && { id: safeComponent.id })}
					{...(resolveAttachmentUrl !== undefined && { resolveAttachmentUrl })}
					items={safeComponent.items}
				/>
			);
		case ComponentType.File:
			return (
				<File
					file={safeComponent.file}
					{...(safeComponent.id !== undefined && { id: safeComponent.id })}
					{...(safeComponent.name !== undefined && { name: safeComponent.name })}
					{...(safeComponent.size !== undefined && { size: safeComponent.size })}
					{...(safeComponent.spoiler !== undefined && { spoiler: safeComponent.spoiler })}
					{...(resolveAttachmentUrl !== undefined && { resolveAttachmentUrl })}
				/>
			);
		case ComponentType.Separator:
			return (
				<Separator
					{...(safeComponent.divider !== undefined && { divider: safeComponent.divider })}
					{...(safeComponent.id !== undefined && { id: safeComponent.id })}
					{...(safeComponent.spacing !== undefined && { spacing: safeComponent.spacing })}
				/>
			);
		case ComponentType.Container:
			return (
				<Container
					{...(safeComponent.accent_color !== undefined && {
						accentColor: safeComponent.accent_color,
					})}
					{...(safeComponent.id !== undefined && { id: safeComponent.id })}
					{...(safeComponent.spoiler !== undefined && { spoiler: safeComponent.spoiler })}
				>
					{safeComponent.components.map((child, index) => (
						<ComponentRenderer
							component={child}
							fallback={fallback}
							key={stableKey(child, `${path}.components[${index}]`)}
							{...(onCollapsibleChange && { onCollapsibleChange })}
							{...(onInteraction !== undefined && { onInteraction })}
							{...(markdownOptions && { markdownOptions })}
							{...(onMentionClick !== undefined && { onMentionClick })}
							{...(resolveAttachmentUrl !== undefined && { resolveAttachmentUrl })}
							{...(resolveMention !== undefined && { resolveMention })}
							path={`${path}.components[${index}]`}
						/>
					))}
				</Container>
			);
	}
}

export interface DiscordComponentsProps {
	components: ReadonlyArray<MessageComponent>;
	className?: string;
	theme?: ThemeInput;
	onInteraction?: (event: ComponentInteractionEvent) => void;
	onCollapsibleChange?: (label: string, open: boolean) => void;
	onMentionClick?: (event: MentionClickEvent) => void;
	markdownOptions?: RenderMarkdownOptions;
	resolveAttachmentUrl?: AttachmentUrlResolver;
	resolveMention?: MentionResolver;
	fallback?: UnknownComponentFallback;
}

export function DiscordComponents({
	components,
	className,
	theme,
	onCollapsibleChange,
	onInteraction,
	markdownOptions,
	onMentionClick,
	resolveAttachmentUrl,
	resolveMention,
	fallback = DefaultFallback,
}: DiscordComponentsProps) {
	const runtimeComponents: unknown = components;
	return (
		<div
			className={className === undefined ? 'zdc-components' : `zdc-components ${className}`}
			data-theme={themeName(theme)}
			style={{ ...themeVariables(theme) }}
		>
			{isUnknownArray(runtimeComponents)
				? runtimeComponents.map((component, index) => (
						<ComponentRenderer
							component={component as MessageComponent}
							fallback={fallback}
							key={runtimeKey(component, `components[${index}]`)}
							{...(onCollapsibleChange && { onCollapsibleChange })}
							{...(onInteraction !== undefined && { onInteraction })}
							{...(markdownOptions && { markdownOptions })}
							{...(onMentionClick !== undefined && { onMentionClick })}
							{...(resolveAttachmentUrl !== undefined && { resolveAttachmentUrl })}
							{...(resolveMention !== undefined && { resolveMention })}
							path={`components[${index}]`}
						/>
					))
				: fallback({ component: runtimeComponents, path: 'components' })}
		</div>
	);
}

export type ModalValueChange = (
	child: LabelChild,
	value: string | boolean | number | readonly string[] | null,
) => void;
function renderLabelChild(
	child: LabelChild,
	path: string,
	onValueChange?: ModalValueChange,
): ReactNode {
	switch (child.type) {
		case ComponentType.TextInput:
			return (
				<TextInput
					{...(onValueChange && {
						onChange: (event) => onValueChange(child, event.currentTarget.value),
					})}
					customId={child.custom_id}
					{...(child.id !== undefined && { id: child.id })}
					{...(child.max_length !== undefined && { maxLength: child.max_length })}
					{...(child.min_length !== undefined && { minLength: child.min_length })}
					{...(child.placeholder !== undefined && { placeholder: child.placeholder })}
					{...(child.required !== undefined && { required: child.required })}
					style={child.style}
					{...(child.value !== undefined && { value: child.value })}
				/>
			);
		case ComponentType.StringSelect:
		case ComponentType.UserSelect:
		case ComponentType.RoleSelect:
		case ComponentType.MentionableSelect:
		case ComponentType.ChannelSelect:
			return renderSelect(
				child,
				path,
				undefined,
				onValueChange && ((values) => onValueChange(child, values)),
			);
		case ComponentType.FileUpload:
			return (
				<FileUpload
					{...(onValueChange && { onFilesChange: (names) => onValueChange(child, names) })}
					customId={child.custom_id}
					{...(child.file_types !== undefined && { fileTypes: child.file_types })}
					{...(child.id !== undefined && { id: child.id })}
					{...(child.max_values !== undefined && { maxValues: child.max_values })}
					{...(child.min_values !== undefined && { minValues: child.min_values })}
					{...(child.required !== undefined && { required: child.required })}
				/>
			);
		case ComponentType.RadioGroup:
			return (
				<RadioGroup
					{...(onValueChange && {
						onChange: (event) => onValueChange(child, event.currentTarget.value),
					})}
					customId={child.custom_id}
					{...(child.id !== undefined && { id: child.id })}
					options={child.options}
					{...(child.required !== undefined && { required: child.required })}
				/>
			);
		case ComponentType.CheckboxGroup:
			return (
				<CheckboxGroup
					{...(onValueChange && {
						onChange: (event) => onValueChange(child, event.currentTarget.value),
					})}
					customId={child.custom_id}
					{...(child.id !== undefined && { id: child.id })}
					{...(child.max_values !== undefined && { maxValues: child.max_values })}
					{...(child.min_values !== undefined && { minValues: child.min_values })}
					options={child.options}
					{...(child.required !== undefined && { required: child.required })}
				/>
			);
		case ComponentType.Checkbox:
			return (
				<Checkbox
					{...(onValueChange && {
						onChange: (event) => onValueChange(child, event.currentTarget.checked),
					})}
					customId={child.custom_id}
					{...(child.default !== undefined && { default: child.default })}
					{...(child.id !== undefined && { id: child.id })}
				/>
			);
		case ComponentType.ColorPicker:
			return (
				<ColorPicker
					{...(onValueChange && { onValueChange: (color) => onValueChange(child, color) })}
					customId={child.custom_id}
					{...(child.default !== undefined && { default: child.default })}
					{...(child.id !== undefined && { id: child.id })}
					{...(child.required !== undefined && { required: child.required })}
				/>
			);
	}
}

function parseChoiceOptions(
	value: unknown,
	minimum: number,
	allowMultipleDefaults: boolean,
	path: string,
): RuntimeResult<number> {
	if (!isUnknownArray(value) || value.length < minimum || value.length > 10) {
		return failure(value, path);
	}
	const values = new Set<string>();
	let defaultCount = 0;
	for (const [index, option] of value.entries()) {
		const optionPath = `${path}[${index}]`;
		if (!isRecord(option)) return failure(option, optionPath);
		if (!isStringInRange(option.label, 1, 100)) return failure(option.label, `${optionPath}.label`);
		if (!isStringInRange(option.value, 1, 100)) return failure(option.value, `${optionPath}.value`);
		const descriptionFailure = parseOptionalString(option, 'description', 1, 100, optionPath);
		if (descriptionFailure !== undefined) return descriptionFailure;
		const defaultFailure = parseOptionalBoolean(option, 'default', optionPath);
		if (defaultFailure !== undefined) return defaultFailure;
		if (values.has(option.value)) return failure(option.value, `${optionPath}.value`);
		values.add(option.value);
		if (option.default === true) defaultCount += 1;
	}
	if (!allowMultipleDefaults && defaultCount > 1) return failure(value, path);
	return success(defaultCount);
}

function parseTextInput(value: unknown, path: string): RuntimeResult<TextInputComponent> {
	const base = parseComponentBase(value, ComponentType.TextInput, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	if (record.style !== TextInputStyle.Short && record.style !== TextInputStyle.Paragraph) {
		return failure(record.style, `${path}.style`);
	}
	const minFailure = parseOptionalInteger(record, 'min_length', 0, 4_000, path);
	if (minFailure !== undefined) return minFailure;
	const maxFailure = parseOptionalInteger(record, 'max_length', 1, 4_000, path);
	if (maxFailure !== undefined) return maxFailure;
	if (
		typeof record.min_length === 'number' &&
		typeof record.max_length === 'number' &&
		record.min_length > record.max_length
	) {
		return failure(record.min_length, `${path}.min_length`);
	}
	const requiredFailure = parseOptionalBoolean(record, 'required', path);
	if (requiredFailure !== undefined) return requiredFailure;
	const valueFailure = parseOptionalString(record, 'value', 0, 4_000, path);
	if (valueFailure !== undefined) return valueFailure;
	const placeholderFailure = parseOptionalString(record, 'placeholder', 1, 100, path);
	if (placeholderFailure !== undefined) return placeholderFailure;
	return success(validated<TextInputComponent>(record));
}

function parseFileUpload(value: unknown, path: string): RuntimeResult<FileUploadComponent> {
	const base = parseComponentBase(value, ComponentType.FileUpload, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	const minFailure = parseOptionalInteger(record, 'min_values', 0, 10, path);
	if (minFailure !== undefined) return minFailure;
	const maxFailure = parseOptionalInteger(record, 'max_values', 1, 10, path);
	if (maxFailure !== undefined) return maxFailure;
	const requiredFailure = parseOptionalBoolean(record, 'required', path);
	if (requiredFailure !== undefined) return requiredFailure;
	const effectiveMinimum = typeof record.min_values === 'number' ? record.min_values : 1;
	const effectiveMaximum = typeof record.max_values === 'number' ? record.max_values : 1;
	if (effectiveMinimum > effectiveMaximum) return failure(record.min_values, `${path}.min_values`);
	if (effectiveMinimum === 0 && record.required !== false) {
		return failure(record.min_values, `${path}.min_values`);
	}
	if (record.file_types !== undefined) {
		if (
			!isUnknownArray(record.file_types) ||
			record.file_types.length < 1 ||
			record.file_types.length > 10
		) {
			return failure(record.file_types, `${path}.file_types`);
		}
		for (const [index, fileType] of record.file_types.entries()) {
			if (
				typeof fileType !== 'string' ||
				!/^(image|video|audio|\.[a-z0-9][a-z0-9.+_-]*)$/i.test(fileType)
			) {
				return failure(fileType, `${path}.file_types[${index}]`);
			}
		}
	}
	return success(validated<FileUploadComponent>(record));
}

function parseRadioGroup(value: unknown, path: string): RuntimeResult<RadioGroupComponent> {
	const base = parseComponentBase(value, ComponentType.RadioGroup, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	const requiredFailure = parseOptionalBoolean(record, 'required', path);
	if (requiredFailure !== undefined) return requiredFailure;
	const optionsResult = parseChoiceOptions(record.options, 2, false, `${path}.options`);
	if (!optionsResult.success) return optionsResult;
	return success(validated<RadioGroupComponent>(record));
}

function parseCheckboxGroup(value: unknown, path: string): RuntimeResult<CheckboxGroupComponent> {
	const base = parseComponentBase(value, ComponentType.CheckboxGroup, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	const requiredFailure = parseOptionalBoolean(record, 'required', path);
	if (requiredFailure !== undefined) return requiredFailure;
	const optionsResult = parseChoiceOptions(record.options, 1, true, `${path}.options`);
	if (!optionsResult.success) return optionsResult;
	const optionCount = isUnknownArray(record.options) ? record.options.length : 0;
	const minFailure = parseOptionalInteger(record, 'min_values', 0, 10, path);
	if (minFailure !== undefined) return minFailure;
	const maxFailure = parseOptionalInteger(record, 'max_values', 1, 10, path);
	if (maxFailure !== undefined) return maxFailure;
	const effectiveMinimum = typeof record.min_values === 'number' ? record.min_values : 1;
	const effectiveMaximum = typeof record.max_values === 'number' ? record.max_values : optionCount;
	if (effectiveMinimum > effectiveMaximum || effectiveMinimum > optionCount) {
		return failure(record.min_values, `${path}.min_values`);
	}
	if (effectiveMaximum > optionCount) return failure(record.max_values, `${path}.max_values`);
	if (effectiveMinimum === 0 && record.required !== false) {
		return failure(record.min_values, `${path}.min_values`);
	}
	if (
		optionsResult.value > 0 &&
		(optionsResult.value < effectiveMinimum || optionsResult.value > effectiveMaximum)
	) {
		return failure(record.options, `${path}.options`);
	}
	return success(validated<CheckboxGroupComponent>(record));
}

function parseCheckbox(value: unknown, path: string): RuntimeResult<CheckboxComponent> {
	const base = parseComponentBase(value, ComponentType.Checkbox, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	const defaultFailure = parseOptionalBoolean(record, 'default', path);
	if (defaultFailure !== undefined) return defaultFailure;
	return success(validated<CheckboxComponent>(record));
}

function parseColorPicker(value: unknown, path: string): RuntimeResult<ColorPickerComponent> {
	const base = parseComponentBase(value, ComponentType.ColorPicker, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.custom_id, 1, 100)) {
		return failure(record.custom_id, `${path}.custom_id`);
	}
	const requiredFailure = parseOptionalBoolean(record, 'required', path);
	if (requiredFailure !== undefined) return requiredFailure;
	const defaultFailure = parseOptionalInteger(record, 'default', 0, 0xffffff, path);
	if (defaultFailure !== undefined) return defaultFailure;
	return success(validated<ColorPickerComponent>(record));
}

function parseLabelChild(value: unknown, path: string): RuntimeResult<LabelChild> {
	if (!isRecord(value)) return failure(value, path);
	switch (value.type) {
		case ComponentType.TextInput:
			return parseTextInput(value, path);
		case ComponentType.StringSelect:
		case ComponentType.UserSelect:
		case ComponentType.RoleSelect:
		case ComponentType.MentionableSelect:
		case ComponentType.ChannelSelect:
			return parseSelect(value, path, 'modal') as RuntimeResult<ModalSelectComponent>;
		case ComponentType.FileUpload:
			return parseFileUpload(value, path);
		case ComponentType.RadioGroup:
			return parseRadioGroup(value, path);
		case ComponentType.CheckboxGroup:
			return parseCheckboxGroup(value, path);
		case ComponentType.Checkbox:
			return parseCheckbox(value, path);
		case ComponentType.ColorPicker:
			return parseColorPicker(value, path);
		default:
			return failure(value.type, `${path}.type`);
	}
}

function parseLabel(value: unknown, path: string): RuntimeResult<LabelComponent> {
	const base = parseComponentBase(value, ComponentType.Label, path);
	if (!base.success) return base;
	const record = base.value;
	if (!isStringInRange(record.label, 1, 45)) return failure(record.label, `${path}.label`);
	const descriptionFailure = parseOptionalString(record, 'description', 1, 100, path);
	if (descriptionFailure !== undefined) return descriptionFailure;
	const child = parseLabelChild(record.component, `${path}.component`);
	if (!child.success) return child;
	return success(validated<LabelComponent>(record));
}

function parseModalComponent(value: unknown, path: string): RuntimeResult<ModalComponent> {
	if (!isRecord(value)) return failure(value, path);
	if (value.type === ComponentType.TextDisplay) return parseTextDisplay(value, path);
	if (value.type === ComponentType.Label) return parseLabel(value, path);
	return failure(value.type, `${path}.type`);
}

export interface ModalComponentRendererProps {
	onValueChange?: ModalValueChange;
	component: ModalComponent;
	path?: string;
	onMentionClick?: (event: MentionClickEvent) => void;
	markdownOptions?: RenderMarkdownOptions;
	resolveMention?: MentionResolver;
	fallback?: UnknownComponentFallback;
}

export function ModalComponentRenderer({
	onValueChange,
	component,
	path = 'component',
	markdownOptions,
	onMentionClick,
	resolveMention,
	fallback = DefaultFallback,
}: ModalComponentRendererProps): ReactNode {
	const parsed = parseModalComponent(component, path);
	if (!parsed.success) return fallback({ component: parsed.component, path: parsed.path });
	const safeComponent = parsed.value;
	if (safeComponent.type === ComponentType.TextDisplay) {
		return (
			<TextDisplay
				content={safeComponent.content}
				{...(safeComponent.id !== undefined && { id: safeComponent.id })}
				{...(markdownOptions && { markdownOptions })}
				{...(onMentionClick !== undefined && { onMentionClick })}
				{...(resolveMention !== undefined && { resolveMention })}
			/>
		);
	}
	return (
		<Label
			{...(safeComponent.description !== undefined && { description: safeComponent.description })}
			{...(safeComponent.id !== undefined && { id: safeComponent.id })}
			label={safeComponent.label}
		>
			{renderLabelChild(safeComponent.component, `${path}.component`, onValueChange)}
		</Label>
	);
}

export interface DiscordModalComponentsProps {
	onValueChange?: ModalValueChange;
	components: ReadonlyArray<ModalComponent>;
	className?: string;
	theme?: ThemeInput;
	onMentionClick?: (event: MentionClickEvent) => void;
	markdownOptions?: RenderMarkdownOptions;
	resolveMention?: MentionResolver;
	fallback?: UnknownComponentFallback;
}

export function DiscordModalComponents({
	onValueChange,
	components,
	className,
	theme,
	markdownOptions,
	onMentionClick,
	resolveMention,
	fallback = DefaultFallback,
}: DiscordModalComponentsProps) {
	const runtimeComponents: unknown = components;
	return (
		<div
			className={className === undefined ? 'zdc-components' : `zdc-components ${className}`}
			data-theme={themeName(theme)}
			style={{ ...themeVariables(theme) }}
		>
			{isUnknownArray(runtimeComponents)
				? runtimeComponents.map((component, index) => (
						<ModalComponentRenderer
							{...(onValueChange && { onValueChange })}
							component={component as ModalComponent}
							fallback={fallback}
							key={runtimeKey(component, `components[${index}]`)}
							{...(markdownOptions && { markdownOptions })}
							{...(onMentionClick !== undefined && { onMentionClick })}
							{...(resolveMention !== undefined && { resolveMention })}
							path={`components[${index}]`}
						/>
					))
				: fallback({ component: runtimeComponents, path: 'components' })}
		</div>
	);
}
