import {
	type ComponentType,
	UnfurledMediaItemContentScanMetadataFlag,
	UnfurledMediaItemFlag,
} from '../constants';
import type {
	ChoiceOption,
	ComponentBase,
	PartialEmoji,
	StringSelectOption,
	UnfurledMediaItem,
} from '../types';
import { type ValidationIssue, ValidationIssueCode } from './types';

export interface ValidationState {
	issues: ValidationIssue[];
	componentCount: number;
	textDisplayLength: number;
	componentIds: Map<number, string>;
	customIds: Map<string, string>;
}

export function createValidationState(): ValidationState {
	return {
		issues: [],
		componentCount: 0,
		textDisplayLength: 0,
		componentIds: new Map<number, string>(),
		customIds: new Map<string, string>(),
	};
}

export function addIssue(
	state: ValidationState,
	code: ValidationIssue['code'],
	path: string,
	message: string,
): void {
	state.issues.push({ code, path, message });
}

export function visitComponentBase(
	component: ComponentBase<ComponentType>,
	path: string,
	state: ValidationState,
): void {
	state.componentCount += 1;
	if (component.id === undefined || component.id === 0) return;
	if (!Number.isInteger(component.id) || component.id < 0 || component.id > 4_294_967_295) {
		addIssue(
			state,
			ValidationIssueCode.InvalidComponentId,
			`${path}.id`,
			'Component id must be a 32-bit unsigned integer.',
		);
		return;
	}
	const firstPath = state.componentIds.get(component.id);
	if (firstPath !== undefined) {
		addIssue(
			state,
			ValidationIssueCode.DuplicateComponentId,
			`${path}.id`,
			`Component id ${component.id} is already used at ${firstPath}.`,
		);
		return;
	}
	state.componentIds.set(component.id, `${path}.id`);
}

export function validateCustomId(customId: string, path: string, state: ValidationState): void {
	validateStringLength(customId, 1, 100, path, state);
	const firstPath = state.customIds.get(customId);
	if (firstPath !== undefined) {
		addIssue(
			state,
			ValidationIssueCode.DuplicateCustomId,
			path,
			`custom_id is already used at ${firstPath}.`,
		);
		return;
	}
	state.customIds.set(customId, path);
}

export function validateStringLength(
	value: string,
	minimum: number,
	maximum: number,
	path: string,
	state: ValidationState,
): void {
	if (value.length < minimum || value.length > maximum) {
		addIssue(
			state,
			ValidationIssueCode.InvalidStringLength,
			path,
			`Expected ${minimum}-${maximum} characters, received ${value.length}.`,
		);
	}
}

export function validateIntegerRange(
	value: number,
	minimum: number,
	maximum: number,
	path: string,
	state: ValidationState,
): void {
	if (!Number.isInteger(value) || value < minimum || value > maximum) {
		addIssue(
			state,
			ValidationIssueCode.InvalidNumberRange,
			path,
			`Expected an integer from ${minimum} to ${maximum}, received ${value}.`,
		);
	}
}

export function validateArrayLength(
	length: number,
	minimum: number,
	maximum: number,
	path: string,
	state: ValidationState,
): void {
	if (length < minimum || length > maximum) {
		addIssue(
			state,
			ValidationIssueCode.InvalidArrayLength,
			path,
			`Expected ${minimum}-${maximum} items, received ${length}.`,
		);
	}
}

export function validateMinMax(
	minimum: number | undefined,
	maximum: number | undefined,
	limit: number,
	path: string,
	state: ValidationState,
	options?: {
		enforceRequiredWhenMinimumZero?: boolean;
		required?: boolean | undefined;
		maximumDefault?: number;
	},
): void {
	const effectiveMinimum = minimum ?? 1;
	const effectiveMaximum = maximum ?? options?.maximumDefault ?? 1;
	if (minimum !== undefined) validateIntegerRange(minimum, 0, limit, `${path}.min_values`, state);
	if (maximum !== undefined) validateIntegerRange(maximum, 1, limit, `${path}.max_values`, state);
	if (effectiveMinimum > effectiveMaximum) {
		addIssue(
			state,
			ValidationIssueCode.InvalidMinMax,
			path,
			`min_values (${effectiveMinimum}) cannot exceed max_values (${effectiveMaximum}).`,
		);
	}
	if (
		options?.enforceRequiredWhenMinimumZero === true &&
		options.required !== false &&
		effectiveMinimum === 0
	) {
		addIssue(
			state,
			ValidationIssueCode.InvalidMinMax,
			`${path}.min_values`,
			'min_values may be 0 only when required is false.',
		);
	}
}

const MAX_SNOWFLAKE = 18_446_744_073_709_551_615n;

export function validateSnowflake(value: string, path: string, state: ValidationState): void {
	if (!/^[1-9]\d{0,19}$/u.test(value)) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			path,
			'Snowflakes must be positive decimal integer strings.',
		);
		return;
	}
	if (BigInt(value) > MAX_SNOWFLAKE) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			path,
			'Snowflake exceeds the unsigned 64-bit integer range.',
		);
	}
}

function containsWhitespaceOrControl(value: string): boolean {
	for (const character of value) {
		const code = character.charCodeAt(0);
		if (code <= 0x20 || code === 0x7f) return true;
	}
	return false;
}

function isAbsoluteHttpUrl(value: string): boolean {
	if (containsWhitespaceOrControl(value)) return false;
	try {
		const parsed = new URL(value);
		return (
			(parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
		);
	} catch {
		return false;
	}
}

function isAbsoluteDiscordUrl(value: string): boolean {
	if (containsWhitespaceOrControl(value)) return false;
	try {
		const parsed = new URL(value);
		return (
			parsed.protocol === 'discord:' && (parsed.hostname.length > 0 || parsed.pathname.length > 0)
		);
	} catch {
		return false;
	}
}

function isCompleteAttachmentUrl(value: string): boolean {
	if (!value.startsWith('attachment://')) return false;
	const name = value.slice('attachment://'.length);
	return name.length > 0 && !containsWhitespaceOrControl(name) && !/[/?#]/u.test(name);
}

function validateAbsoluteHttpUrl(
	value: string,
	maximumLength: number,
	path: string,
	state: ValidationState,
): void {
	validateStringLength(value, 1, maximumLength, path, state);
	if (!isAbsoluteHttpUrl(value)) {
		addIssue(
			state,
			ValidationIssueCode.InvalidUrl,
			path,
			'Expected an absolute HTTP or HTTPS URL with a valid host.',
		);
	}
}

export function validateHttpUrl(value: string, path: string, state: ValidationState): void {
	validateAbsoluteHttpUrl(value, 512, path, state);
}

export function validateLinkUrl(value: string, path: string, state: ValidationState): void {
	validateStringLength(value, 1, 512, path, state);
	if (!isAbsoluteHttpUrl(value) && !isAbsoluteDiscordUrl(value)) {
		addIssue(
			state,
			ValidationIssueCode.InvalidUrl,
			path,
			'Expected an absolute http://, https://, or discord:// URL.',
		);
	}
}

const VALID_CONTENT_SCAN_MASK =
	UnfurledMediaItemContentScanMetadataFlag.IsExplicitContent |
	UnfurledMediaItemContentScanMetadataFlag.IsGoreContent |
	UnfurledMediaItemContentScanMetadataFlag.IsSelfHarmContent;

export function validateMedia(
	media: UnfurledMediaItem,
	path: string,
	state: ValidationState,
	attachmentOnly = false,
): void {
	const urlPath = `${path}.url`;
	validateStringLength(media.url, 1, 2_048, urlPath, state);
	const validAttachment = isCompleteAttachmentUrl(media.url);
	if (attachmentOnly) {
		if (!validAttachment) {
			addIssue(
				state,
				ValidationIssueCode.InvalidUrl,
				urlPath,
				'File components must use a complete, non-empty attachment:// reference.',
			);
		}
	} else if (!validAttachment && !isAbsoluteHttpUrl(media.url)) {
		addIssue(
			state,
			ValidationIssueCode.InvalidUrl,
			urlPath,
			'Media URLs must be absolute HTTP(S) URLs or complete attachment:// references.',
		);
	}
	if (media.proxy_url !== undefined) {
		validateAbsoluteHttpUrl(media.proxy_url, 2_048, `${path}.proxy_url`, state);
	}
	if (media.attachment_id !== undefined) {
		validateSnowflake(media.attachment_id, `${path}.attachment_id`, state);
	}
	if (media.height !== undefined && media.height !== null) {
		validateIntegerRange(media.height, 0, 2_147_483_647, `${path}.height`, state);
	}
	if (media.width !== undefined && media.width !== null) {
		validateIntegerRange(media.width, 0, 2_147_483_647, `${path}.width`, state);
	}
	if (media.placeholder !== undefined && media.placeholder !== null) {
		validateStringLength(media.placeholder, 0, 2_048, `${path}.placeholder`, state);
	}
	if (media.placeholder_version !== undefined && media.placeholder_version !== null) {
		validateIntegerRange(
			media.placeholder_version,
			0,
			2_147_483_647,
			`${path}.placeholder_version`,
			state,
		);
	}
	if (media.content_type !== undefined && media.content_type !== null) {
		validateStringLength(media.content_type, 1, 255, `${path}.content_type`, state);
	}
	if (
		media.flags !== undefined &&
		media.flags !== UnfurledMediaItemFlag.None &&
		media.flags !== UnfurledMediaItemFlag.IsAnimated
	) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			`${path}.flags`,
			'Only the IS_ANIMATED unfurled-media flag is supported.',
		);
	}
	if (media.content_scan_metadata !== undefined) {
		const scanFlags = media.content_scan_metadata.flags;
		if (
			!Number.isInteger(scanFlags) ||
			scanFlags < 0 ||
			(scanFlags & ~VALID_CONTENT_SCAN_MASK) !== 0
		) {
			addIssue(
				state,
				ValidationIssueCode.InvalidValue,
				`${path}.content_scan_metadata.flags`,
				'Unsupported content scan metadata flags bitmask.',
			);
		}
	}
}

export function validateEmoji(emoji: PartialEmoji, path: string, state: ValidationState): void {
	if (emoji.id !== undefined && emoji.id !== null) {
		validateSnowflake(emoji.id, `${path}.id`, state);
	}
	if (
		(emoji.id === undefined || emoji.id === null) &&
		(emoji.name === undefined || emoji.name === null)
	) {
		addIssue(
			state,
			ValidationIssueCode.MissingRequiredField,
			path,
			'Emoji must provide id or name.',
		);
	}
}

export function validateStringSelectOptions(
	options: ReadonlyArray<StringSelectOption>,
	path: string,
	state: ValidationState,
): void {
	validateArrayLength(options.length, 1, 25, path, state);
	const values = new Set<string>();
	let defaultCount = 0;
	for (const [index, option] of options.entries()) {
		const optionPath = `${path}[${index}]`;
		validateStringLength(option.label, 1, 100, `${optionPath}.label`, state);
		validateStringLength(option.value, 1, 100, `${optionPath}.value`, state);
		if (option.description !== undefined) {
			validateStringLength(option.description, 1, 100, `${optionPath}.description`, state);
		}
		if (option.emoji !== undefined) validateEmoji(option.emoji, `${optionPath}.emoji`, state);
		if (option.default === true) defaultCount += 1;
		if (values.has(option.value)) {
			addIssue(
				state,
				ValidationIssueCode.DuplicateOptionValue,
				`${optionPath}.value`,
				`Option value ${JSON.stringify(option.value)} is duplicated.`,
			);
		}
		values.add(option.value);
	}
	if (defaultCount > 25) {
		addIssue(
			state,
			ValidationIssueCode.InvalidDefaultCount,
			path,
			'More than 25 options cannot be selected by default.',
		);
	}
}

export function validateChoiceOptions(
	options: ReadonlyArray<ChoiceOption>,
	minimum: number,
	path: string,
	state: ValidationState,
	allowMultipleDefaults: boolean,
): number {
	validateArrayLength(options.length, minimum, 10, path, state);
	const values = new Set<string>();
	let defaultCount = 0;
	for (const [index, option] of options.entries()) {
		const optionPath = `${path}[${index}]`;
		validateStringLength(option.label, 1, 100, `${optionPath}.label`, state);
		validateStringLength(option.value, 1, 100, `${optionPath}.value`, state);
		if (option.description !== undefined) {
			validateStringLength(option.description, 1, 100, `${optionPath}.description`, state);
		}
		if (option.default === true) defaultCount += 1;
		if (values.has(option.value)) {
			addIssue(
				state,
				ValidationIssueCode.DuplicateOptionValue,
				`${optionPath}.value`,
				`Option value ${JSON.stringify(option.value)} is duplicated.`,
			);
		}
		values.add(option.value);
	}
	if (!allowMultipleDefaults && defaultCount > 1) {
		addIssue(
			state,
			ValidationIssueCode.InvalidDefaultCount,
			path,
			'Radio groups may have at most one default option.',
		);
	}
	return defaultCount;
}
