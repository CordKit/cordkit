import { ButtonStyle, ComponentType, MenuActionItemStyle, TextInputStyle } from '../constants';
import type {
	ButtonComponent,
	ChannelSelectComponent,
	CheckboxComponent,
	CheckboxGroupComponent,
	ColorPickerComponent,
	FileUploadComponent,
	MenuActionItemComponent,
	OverflowMenuComponent,
	RadioGroupComponent,
	SelectComponent,
	TextInputComponent,
} from '../types';
import {
	addIssue,
	type ValidationState,
	validateArrayLength,
	validateChoiceOptions,
	validateCustomId,
	validateEmoji,
	validateIntegerRange,
	validateLinkUrl,
	validateMinMax,
	validateSnowflake,
	validateStringLength,
	validateStringSelectOptions,
	visitComponentBase,
} from './shared';
import { ValidationIssueCode } from './types';

export function validateButton(
	component: ButtonComponent,
	path: string,
	state: ValidationState,
): void {
	if (![1, 2, 3, 4, 5, 6].includes(component.style)) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			`${path}.style`,
			'Button style must be an integer from 1 through 6.',
		);
		return;
	}
	if (component.style === ButtonStyle.Link) {
		validateLinkUrl(component.url, `${path}.url`, state);
		if (component.custom_id !== undefined) forbidden('custom_id', path, state);
		if (component.sku_id !== undefined) forbidden('sku_id', path, state);
	} else if (component.style === ButtonStyle.Premium) {
		validateSnowflake(component.sku_id, `${path}.sku_id`, state);
		if (component.custom_id !== undefined) forbidden('custom_id', path, state);
		if (component.url !== undefined) forbidden('url', path, state);
		if (component.label !== undefined) forbidden('label', path, state);
		if (component.emoji !== undefined) forbidden('emoji', path, state);
	} else {
		validateCustomId(component.custom_id, `${path}.custom_id`, state);
		if (component.url !== undefined) forbidden('url', path, state);
		if (component.sku_id !== undefined) forbidden('sku_id', path, state);
	}
	if (component.label !== undefined)
		validateStringLength(component.label, 1, 80, `${path}.label`, state);
	if (component.style !== ButtonStyle.Premium && component.emoji !== undefined) {
		validateEmoji(component.emoji, `${path}.emoji`, state);
	}
	if (
		component.style !== ButtonStyle.Premium &&
		component.label === undefined &&
		component.emoji === undefined
	) {
		addIssue(
			state,
			ValidationIssueCode.MissingRequiredField,
			path,
			'Non-premium buttons require a label or emoji.',
		);
	}
}

export function validateMenuActionItem(
	component: MenuActionItemComponent,
	path: string,
	state: ValidationState,
): void {
	validateStringLength(component.label, 1, 80, `${path}.label`, state);
	if (component.description !== undefined) {
		validateStringLength(component.description, 1, 100, `${path}.description`, state);
	}
	if (component.emoji !== undefined) {
		validateEmoji(component.emoji, `${path}.emoji`, state);
	}
	const style = component.style ?? MenuActionItemStyle.Default;
	if (
		style !== MenuActionItemStyle.Default &&
		style !== MenuActionItemStyle.Danger &&
		style !== MenuActionItemStyle.Link
	) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			`${path}.style`,
			'MenuActionItem style must be Default (1), Danger (2), or Link (3).',
		);
		return;
	}
	if (component.style === MenuActionItemStyle.Link) {
		validateLinkUrl(component.url, `${path}.url`, state);
		if (component.custom_id !== undefined) forbidden('custom_id', path, state);
	} else {
		validateCustomId(component.custom_id, `${path}.custom_id`, state);
		if (component.url !== undefined) forbidden('url', path, state);
	}
}

export function validateOverflowMenu(
	component: OverflowMenuComponent,
	path: string,
	state: ValidationState,
): void {
	validateArrayLength(component.groups.length, 1, 8, `${path}.groups`, state);
	let totalItems = 0;
	for (const [groupIndex, group] of component.groups.entries()) {
		const groupPath = `${path}.groups[${groupIndex}]`;
		if (group.label !== undefined) {
			validateStringLength(group.label, 1, 80, `${groupPath}.label`, state);
		}
		validateArrayLength(group.components.length, 1, 8, `${groupPath}.components`, state);
		totalItems += group.components.length;
		for (const [itemIndex, item] of group.components.entries()) {
			const itemPath = `${groupPath}.components[${itemIndex}]`;
			visitComponentBase(item, itemPath, state);
			if (item.type !== ComponentType.MenuActionItem) {
				addIssue(
					state,
					ValidationIssueCode.InvalidParent,
					itemPath,
					'OverflowMenu groups may contain only MenuActionItem components.',
				);
			} else {
				validateMenuActionItem(item, itemPath, state);
			}
		}
	}
	if (totalItems > 8) {
		addIssue(
			state,
			ValidationIssueCode.InvalidArrayLength,
			`${path}.groups`,
			`Overflow menus allow at most 8 MenuActionItem items across all groups; received ${totalItems}.`,
		);
	}
}

function forbidden(field: string, path: string, state: ValidationState): void {
	addIssue(
		state,
		ValidationIssueCode.ForbiddenField,
		`${path}.${field}`,
		`${field} is not allowed for this component variant.`,
	);
}

function validateSelectCommon(
	component: SelectComponent,
	path: string,
	state: ValidationState,
	context: 'message' | 'modal',
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
	if (component.placeholder !== undefined) {
		validateStringLength(component.placeholder, 1, 150, `${path}.placeholder`, state);
	}
	validateMinMax(component.min_values, component.max_values, 25, path, state, {
		enforceRequiredWhenMinimumZero: context === 'modal',
		required: component.required,
	});
	if (context === 'message' && component.required !== undefined) forbidden('required', path, state);
	if (context === 'modal' && component.disabled !== undefined) forbidden('disabled', path, state);
}

export function validateSelect(
	component: SelectComponent,
	path: string,
	state: ValidationState,
	context: 'message' | 'modal',
): void {
	validateSelectCommon(component, path, state, context);
	if (component.type === ComponentType.StringSelect) {
		validateStringSelectOptions(component.options, `${path}.options`, state);
		validateCapacityAgainstOptions(
			component.min_values,
			component.max_values,
			component.options.length,
			path,
			state,
		);
		const defaultCount = component.options.filter((option) => option.default === true).length;
		validateDefaultsAgainstRange(
			defaultCount,
			component.min_values,
			component.max_values,
			`${path}.options`,
			state,
		);
		return;
	}
	const defaults = component.default_values ?? [];
	validateDefaultsAgainstRange(
		defaults.length,
		component.min_values,
		component.max_values,
		`${path}.default_values`,
		state,
	);
	for (const [index, value] of defaults.entries()) {
		validateSnowflake(value.id, `${path}.default_values[${index}].id`, state);
		const allowed =
			(component.type === ComponentType.UserSelect && value.type === 'user') ||
			(component.type === ComponentType.RoleSelect && value.type === 'role') ||
			(component.type === ComponentType.MentionableSelect &&
				(value.type === 'user' || value.type === 'role')) ||
			(component.type === ComponentType.ChannelSelect && value.type === 'channel');
		if (!allowed) {
			addIssue(
				state,
				ValidationIssueCode.InvalidValue,
				`${path}.default_values[${index}].type`,
				'Default value kind does not match the select component type.',
			);
		}
	}
	if (component.type === ComponentType.ChannelSelect) validateChannelTypes(component, path, state);
}

function validateChannelTypes(
	component: ChannelSelectComponent,
	path: string,
	state: ValidationState,
): void {
	if (component.channel_types === undefined) return;
	validateArrayLength(component.channel_types.length, 1, 25, `${path}.channel_types`, state);
	for (const [index, channelType] of component.channel_types.entries()) {
		validateIntegerRange(channelType, 0, 255, `${path}.channel_types[${index}]`, state);
	}
}

function validateCapacityAgainstOptions(
	minimum: number | undefined,
	maximum: number | undefined,
	optionCount: number,
	path: string,
	state: ValidationState,
): void {
	if (minimum !== undefined && minimum > optionCount) {
		addIssue(
			state,
			ValidationIssueCode.InvalidNumberRange,
			`${path}.min_values`,
			`min_values cannot exceed the ${optionCount} available options.`,
		);
	}
	if (maximum !== undefined && maximum > optionCount) {
		addIssue(
			state,
			ValidationIssueCode.InvalidNumberRange,
			`${path}.max_values`,
			`max_values cannot exceed the ${optionCount} available options.`,
		);
	}
}

function validateDefaultsAgainstRange(
	count: number,
	minimum: number | undefined,
	maximum: number | undefined,
	path: string,
	state: ValidationState,
): void {
	if (count === 0) return;
	const effectiveMinimum = minimum ?? 1;
	const effectiveMaximum = maximum ?? 1;
	if (count < effectiveMinimum || count > effectiveMaximum) {
		addIssue(
			state,
			ValidationIssueCode.InvalidDefaultCount,
			path,
			`Default count ${count} must be between min_values (${effectiveMinimum}) and max_values (${effectiveMaximum}).`,
		);
	}
}

export function validateTextInput(
	component: TextInputComponent,
	path: string,
	state: ValidationState,
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
	if (component.style !== TextInputStyle.Short && component.style !== TextInputStyle.Paragraph) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			`${path}.style`,
			'Text input style must be Short (1) or Paragraph (2).',
		);
	}
	if (component.min_length !== undefined) {
		validateIntegerRange(component.min_length, 0, 4_000, `${path}.min_length`, state);
	}
	if (component.max_length !== undefined) {
		validateIntegerRange(component.max_length, 1, 4_000, `${path}.max_length`, state);
	}
	if (
		component.min_length !== undefined &&
		component.max_length !== undefined &&
		component.min_length > component.max_length
	) {
		addIssue(
			state,
			ValidationIssueCode.InvalidMinMax,
			path,
			'min_length cannot exceed max_length.',
		);
	}
	if (component.value !== undefined)
		validateStringLength(component.value, 0, 4_000, `${path}.value`, state);
	if (component.placeholder !== undefined) {
		validateStringLength(component.placeholder, 1, 100, `${path}.placeholder`, state);
	}
}

export function validateFileUpload(
	component: FileUploadComponent,
	path: string,
	state: ValidationState,
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
	validateMinMax(component.min_values, component.max_values, 10, path, state, {
		enforceRequiredWhenMinimumZero: true,
		required: component.required,
	});
	if (component.file_types === undefined) return;
	validateArrayLength(component.file_types.length, 1, 10, `${path}.file_types`, state);
	for (const [index, fileType] of component.file_types.entries()) {
		if (!/^(image|video|audio|\.[a-z0-9][a-z0-9.+_-]*)$/i.test(fileType)) {
			addIssue(
				state,
				ValidationIssueCode.InvalidValue,
				`${path}.file_types[${index}]`,
				'File type must be image, video, audio, or a dot-prefixed extension.',
			);
		}
	}
}

export function validateRadioGroup(
	component: RadioGroupComponent,
	path: string,
	state: ValidationState,
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
	validateChoiceOptions(component.options, 2, `${path}.options`, state, false);
}

export function validateCheckboxGroup(
	component: CheckboxGroupComponent,
	path: string,
	state: ValidationState,
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
	const defaultCount = validateChoiceOptions(component.options, 1, `${path}.options`, state, true);
	validateMinMax(component.min_values, component.max_values, 10, path, state, {
		enforceRequiredWhenMinimumZero: true,
		required: component.required,
		maximumDefault: component.options.length,
	});
	validateCapacityAgainstOptions(
		component.min_values,
		component.max_values,
		component.options.length,
		path,
		state,
	);
	validateDefaultsAgainstRange(
		defaultCount,
		component.min_values,
		component.max_values ?? component.options.length,
		`${path}.options`,
		state,
	);
}

export function validateCheckbox(
	component: CheckboxComponent,
	path: string,
	state: ValidationState,
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
}

export function validateColorPicker(
	component: ColorPickerComponent,
	path: string,
	state: ValidationState,
): void {
	validateCustomId(component.custom_id, `${path}.custom_id`, state);
	if (component.default !== undefined) {
		validateIntegerRange(component.default, 0, 0xffffff, `${path}.default`, state);
	}
}
