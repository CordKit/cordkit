import type { TextInputStyle } from '../constants';
import { ButtonStyle, ComponentType, MenuActionItemStyle } from '../constants';
import type {
	ButtonComponent,
	ChannelSelectDefaultValue,
	CheckboxComponent,
	CheckboxGroupComponent,
	ChoiceOption,
	ColorPickerComponent,
	ComponentEmoji,
	FileUploadComponent,
	InteractiveButtonComponent,
	LinkButtonComponent,
	MentionableSelectDefaultValue,
	MenuActionItemComponent,
	MessageChannelSelectComponent,
	MessageMentionableSelectComponent,
	MessageRoleSelectComponent,
	MessageStringSelectComponent,
	MessageUserSelectComponent,
	ModalChannelSelectComponent,
	ModalMentionableSelectComponent,
	ModalRoleSelectComponent,
	ModalStringSelectComponent,
	ModalUserSelectComponent,
	NeutralChannelSelectComponent,
	NeutralMentionableSelectComponent,
	NeutralRoleSelectComponent,
	NeutralStringSelectComponent,
	NeutralUserSelectComponent,
	OverflowMenuComponent,
	OverflowMenuGroup,
	PartialEmoji,
	PremiumButtonComponent,
	RadioGroupComponent,
	RoleSelectDefaultValue,
	Snowflake,
	StringSelectOption,
	TextInputComponent,
	UserSelectDefaultValue,
} from '../types';

interface BuilderBaseOptions {
	id?: number;
}

interface ButtonBuilderBaseOptions extends BuilderBaseOptions {
	disabled?: boolean;
}

export interface InteractiveButtonBuilderOptions extends ButtonBuilderBaseOptions {
	style:
		| typeof ButtonStyle.Primary
		| typeof ButtonStyle.Secondary
		| typeof ButtonStyle.Success
		| typeof ButtonStyle.Danger;
	customId: string;
	label?: string;
	emoji?: PartialEmoji;
	url?: never;
	skuId?: never;
}

export interface LinkButtonBuilderOptions extends ButtonBuilderBaseOptions {
	style: typeof ButtonStyle.Link;
	url: string;
	label?: string;
	emoji?: PartialEmoji;
	customId?: never;
	skuId?: never;
}

export interface PremiumButtonBuilderOptions extends ButtonBuilderBaseOptions {
	style: typeof ButtonStyle.Premium;
	skuId: Snowflake;
	customId?: never;
	url?: never;
	label?: never;
	emoji?: never;
}

export type ButtonBuilderOptions =
	InteractiveButtonBuilderOptions | LinkButtonBuilderOptions | PremiumButtonBuilderOptions;

function componentEmoji({ id, name, animated }: PartialEmoji): ComponentEmoji {
	return {
		...(id != null && { id }),
		...(name != null && { name }),
		...(animated !== undefined && { animated }),
	};
}

export function button(options: LinkButtonBuilderOptions): LinkButtonComponent;
export function button(options: InteractiveButtonBuilderOptions): InteractiveButtonComponent;
export function button(options: PremiumButtonBuilderOptions): PremiumButtonComponent;
export function button(options: ButtonBuilderOptions): ButtonComponent;
export function button(options: ButtonBuilderOptions): ButtonComponent {
	const common = {
		type: ComponentType.Button,
		style: options.style,
		...(options.id !== undefined && { id: options.id }),
		...(options.disabled !== undefined && { disabled: options.disabled }),
	};

	if (options.style === ButtonStyle.Link) {
		return {
			...common,
			style: ButtonStyle.Link,
			url: options.url,
			...(options.label !== undefined && { label: options.label }),
			...(options.emoji !== undefined && { emoji: componentEmoji(options.emoji) }),
		};
	}

	if (options.style === ButtonStyle.Premium) {
		return {
			...common,
			style: ButtonStyle.Premium,
			sku_id: options.skuId,
		};
	}

	return {
		...common,
		style: options.style,
		custom_id: options.customId,
		...(options.label !== undefined && { label: options.label }),
		...(options.emoji !== undefined && { emoji: componentEmoji(options.emoji) }),
	};
}

interface MenuActionItemBuilderBaseOptions extends BuilderBaseOptions {
	label: string;
	description?: string;
	emoji?: PartialEmoji;
	disabled?: boolean;
}

export interface InteractiveMenuActionItemBuilderOptions extends MenuActionItemBuilderBaseOptions {
	style?: typeof MenuActionItemStyle.Default | typeof MenuActionItemStyle.Danger;
	customId: string;
	url?: never;
}

export interface LinkMenuActionItemBuilderOptions extends MenuActionItemBuilderBaseOptions {
	style: typeof MenuActionItemStyle.Link;
	url: string;
	customId?: never;
}

export type MenuActionItemBuilderOptions =
	InteractiveMenuActionItemBuilderOptions | LinkMenuActionItemBuilderOptions;

export function menuActionItem(options: MenuActionItemBuilderOptions): MenuActionItemComponent {
	const common = {
		type: ComponentType.MenuActionItem,
		label: options.label,
		...(options.id !== undefined && { id: options.id }),
		...(options.description !== undefined && { description: options.description }),
		...(options.emoji !== undefined && { emoji: componentEmoji(options.emoji) }),
		...(options.disabled !== undefined && { disabled: options.disabled }),
	};

	if (options.style === MenuActionItemStyle.Link) {
		return {
			...common,
			style: MenuActionItemStyle.Link,
			url: options.url,
		};
	}

	return {
		...common,
		...(options.style !== undefined && { style: options.style }),
		custom_id: options.customId,
	};
}

export interface OverflowMenuGroupBuilderOptions {
	label?: string;
	components: ReadonlyArray<MenuActionItemComponent>;
}

export function overflowMenuGroup(options: OverflowMenuGroupBuilderOptions): OverflowMenuGroup {
	return {
		...(options.label !== undefined && { label: options.label }),
		components: options.components,
	};
}

export interface OverflowMenuBuilderOptions extends BuilderBaseOptions {
	groups: ReadonlyArray<OverflowMenuGroup>;
}

export function overflowMenu(options: OverflowMenuBuilderOptions): OverflowMenuComponent {
	return {
		type: ComponentType.OverflowMenu,
		groups: options.groups,
		...(options.id !== undefined && { id: options.id }),
	};
}

interface SelectBuilderBaseOptions extends BuilderBaseOptions {
	customId: string;
	placeholder?: string;
	minValues?: number;
	maxValues?: number;
}

export interface NeutralSelectBuilderContext {
	required?: never;
	disabled?: never;
}

export interface MessageSelectBuilderContext {
	required?: never;
	disabled?: boolean;
}

export interface ModalSelectBuilderContext {
	required?: boolean;
	disabled?: never;
}

type SelectBuilderContext =
	NeutralSelectBuilderContext | MessageSelectBuilderContext | ModalSelectBuilderContext;

type StringSelectBuilderShape = SelectBuilderBaseOptions & {
	options: ReadonlyArray<StringSelectOption>;
};

export type NeutralStringSelectBuilderOptions = StringSelectBuilderShape &
	NeutralSelectBuilderContext;
export type MessageStringSelectBuilderOptions =
	NeutralStringSelectBuilderOptions | (StringSelectBuilderShape & MessageSelectBuilderContext);
export type ModalStringSelectBuilderOptions =
	NeutralStringSelectBuilderOptions | (StringSelectBuilderShape & ModalSelectBuilderContext);
export type StringSelectBuilderOptions =
	MessageStringSelectBuilderOptions | ModalStringSelectBuilderOptions;

function selectFields(options: SelectBuilderBaseOptions & SelectBuilderContext) {
	return {
		custom_id: options.customId,
		...(options.id !== undefined && { id: options.id }),
		...(options.placeholder !== undefined && { placeholder: options.placeholder }),
		...(options.minValues !== undefined && { min_values: options.minValues }),
		...(options.maxValues !== undefined && { max_values: options.maxValues }),
		...(options.required !== undefined && { required: options.required }),
		...(options.disabled !== undefined && { disabled: options.disabled }),
	};
}

export function stringSelect(
	options: NeutralStringSelectBuilderOptions,
): NeutralStringSelectComponent;
export function stringSelect(
	options: MessageStringSelectBuilderOptions,
): MessageStringSelectComponent;
export function stringSelect(options: ModalStringSelectBuilderOptions): ModalStringSelectComponent;
export function stringSelect(options: StringSelectBuilderOptions) {
	return {
		type: ComponentType.StringSelect,
		...selectFields(options),
		options: options.options,
	};
}

type UserSelectBuilderShape = SelectBuilderBaseOptions & {
	defaultValues?: ReadonlyArray<UserSelectDefaultValue>;
};

export type NeutralUserSelectBuilderOptions = UserSelectBuilderShape & NeutralSelectBuilderContext;
export type MessageUserSelectBuilderOptions =
	NeutralUserSelectBuilderOptions | (UserSelectBuilderShape & MessageSelectBuilderContext);
export type ModalUserSelectBuilderOptions =
	NeutralUserSelectBuilderOptions | (UserSelectBuilderShape & ModalSelectBuilderContext);
export type UserSelectBuilderOptions =
	MessageUserSelectBuilderOptions | ModalUserSelectBuilderOptions;

export function userSelect(options: NeutralUserSelectBuilderOptions): NeutralUserSelectComponent;
export function userSelect(options: MessageUserSelectBuilderOptions): MessageUserSelectComponent;
export function userSelect(options: ModalUserSelectBuilderOptions): ModalUserSelectComponent;
export function userSelect(options: UserSelectBuilderOptions) {
	return {
		type: ComponentType.UserSelect,
		...selectFields(options),
		...(options.defaultValues !== undefined && { default_values: options.defaultValues }),
	};
}

type RoleSelectBuilderShape = SelectBuilderBaseOptions & {
	defaultValues?: ReadonlyArray<RoleSelectDefaultValue>;
};

export type NeutralRoleSelectBuilderOptions = RoleSelectBuilderShape & NeutralSelectBuilderContext;
export type MessageRoleSelectBuilderOptions =
	NeutralRoleSelectBuilderOptions | (RoleSelectBuilderShape & MessageSelectBuilderContext);
export type ModalRoleSelectBuilderOptions =
	NeutralRoleSelectBuilderOptions | (RoleSelectBuilderShape & ModalSelectBuilderContext);
export type RoleSelectBuilderOptions =
	MessageRoleSelectBuilderOptions | ModalRoleSelectBuilderOptions;

export function roleSelect(options: NeutralRoleSelectBuilderOptions): NeutralRoleSelectComponent;
export function roleSelect(options: MessageRoleSelectBuilderOptions): MessageRoleSelectComponent;
export function roleSelect(options: ModalRoleSelectBuilderOptions): ModalRoleSelectComponent;
export function roleSelect(options: RoleSelectBuilderOptions) {
	return {
		type: ComponentType.RoleSelect,
		...selectFields(options),
		...(options.defaultValues !== undefined && { default_values: options.defaultValues }),
	};
}

type MentionableSelectBuilderShape = SelectBuilderBaseOptions & {
	defaultValues?: ReadonlyArray<MentionableSelectDefaultValue>;
};

export type NeutralMentionableSelectBuilderOptions = MentionableSelectBuilderShape &
	NeutralSelectBuilderContext;
export type MessageMentionableSelectBuilderOptions =
	| NeutralMentionableSelectBuilderOptions
	| (MentionableSelectBuilderShape & MessageSelectBuilderContext);
export type ModalMentionableSelectBuilderOptions =
	| NeutralMentionableSelectBuilderOptions
	| (MentionableSelectBuilderShape & ModalSelectBuilderContext);
export type MentionableSelectBuilderOptions =
	MessageMentionableSelectBuilderOptions | ModalMentionableSelectBuilderOptions;

export function mentionableSelect(
	options: NeutralMentionableSelectBuilderOptions,
): NeutralMentionableSelectComponent;
export function mentionableSelect(
	options: MessageMentionableSelectBuilderOptions,
): MessageMentionableSelectComponent;
export function mentionableSelect(
	options: ModalMentionableSelectBuilderOptions,
): ModalMentionableSelectComponent;
export function mentionableSelect(options: MentionableSelectBuilderOptions) {
	return {
		type: ComponentType.MentionableSelect,
		...selectFields(options),
		...(options.defaultValues !== undefined && { default_values: options.defaultValues }),
	};
}

type ChannelSelectBuilderShape = SelectBuilderBaseOptions & {
	channelTypes?: ReadonlyArray<number>;
	defaultValues?: ReadonlyArray<ChannelSelectDefaultValue>;
};

export type NeutralChannelSelectBuilderOptions = ChannelSelectBuilderShape &
	NeutralSelectBuilderContext;
export type MessageChannelSelectBuilderOptions =
	NeutralChannelSelectBuilderOptions | (ChannelSelectBuilderShape & MessageSelectBuilderContext);
export type ModalChannelSelectBuilderOptions =
	NeutralChannelSelectBuilderOptions | (ChannelSelectBuilderShape & ModalSelectBuilderContext);
export type ChannelSelectBuilderOptions =
	MessageChannelSelectBuilderOptions | ModalChannelSelectBuilderOptions;

export function channelSelect(
	options: NeutralChannelSelectBuilderOptions,
): NeutralChannelSelectComponent;
export function channelSelect(
	options: MessageChannelSelectBuilderOptions,
): MessageChannelSelectComponent;
export function channelSelect(
	options: ModalChannelSelectBuilderOptions,
): ModalChannelSelectComponent;
export function channelSelect(options: ChannelSelectBuilderOptions) {
	return {
		type: ComponentType.ChannelSelect,
		...selectFields(options),
		...(options.channelTypes !== undefined && { channel_types: options.channelTypes }),
		...(options.defaultValues !== undefined && { default_values: options.defaultValues }),
	};
}

export interface TextInputBuilderOptions extends BuilderBaseOptions {
	customId: string;
	style: TextInputStyle;
	minLength?: number;
	maxLength?: number;
	required?: boolean;
	value?: string;
	placeholder?: string;
}

export function textInput(options: TextInputBuilderOptions): TextInputComponent {
	return {
		type: ComponentType.TextInput,
		custom_id: options.customId,
		style: options.style,
		...(options.id !== undefined && { id: options.id }),
		...(options.minLength !== undefined && { min_length: options.minLength }),
		...(options.maxLength !== undefined && { max_length: options.maxLength }),
		...(options.required !== undefined && { required: options.required }),
		...(options.value !== undefined && { value: options.value }),
		...(options.placeholder !== undefined && { placeholder: options.placeholder }),
	};
}

export interface FileUploadBuilderOptions extends BuilderBaseOptions {
	customId: string;
	minValues?: number;
	maxValues?: number;
	required?: boolean;
	fileTypes?: ReadonlyArray<string>;
}

export function fileUpload(options: FileUploadBuilderOptions): FileUploadComponent {
	return {
		type: ComponentType.FileUpload,
		custom_id: options.customId,
		...(options.id !== undefined && { id: options.id }),
		...(options.minValues !== undefined && { min_values: options.minValues }),
		...(options.maxValues !== undefined && { max_values: options.maxValues }),
		...(options.required !== undefined && { required: options.required }),
		...(options.fileTypes !== undefined && { file_types: options.fileTypes }),
	};
}

export interface RadioGroupBuilderOptions extends BuilderBaseOptions {
	customId: string;
	options: ReadonlyArray<ChoiceOption>;
	required?: boolean;
}

export function radioGroup(options: RadioGroupBuilderOptions): RadioGroupComponent {
	return {
		type: ComponentType.RadioGroup,
		custom_id: options.customId,
		options: options.options,
		...(options.id !== undefined && { id: options.id }),
		...(options.required !== undefined && { required: options.required }),
	};
}

export interface CheckboxGroupBuilderOptions extends BuilderBaseOptions {
	customId: string;
	options: ReadonlyArray<ChoiceOption>;
	minValues?: number;
	maxValues?: number;
	required?: boolean;
}

export function checkboxGroup(options: CheckboxGroupBuilderOptions): CheckboxGroupComponent {
	return {
		type: ComponentType.CheckboxGroup,
		custom_id: options.customId,
		options: options.options,
		...(options.id !== undefined && { id: options.id }),
		...(options.minValues !== undefined && { min_values: options.minValues }),
		...(options.maxValues !== undefined && { max_values: options.maxValues }),
		...(options.required !== undefined && { required: options.required }),
	};
}

export interface CheckboxBuilderOptions extends BuilderBaseOptions {
	customId: string;
	default?: boolean;
}

export function checkbox(options: CheckboxBuilderOptions): CheckboxComponent {
	return {
		type: ComponentType.Checkbox,
		custom_id: options.customId,
		...(options.id !== undefined && { id: options.id }),
		...(options.default !== undefined && { default: options.default }),
	};
}

export interface ColorPickerBuilderOptions extends BuilderBaseOptions {
	customId: string;
	required?: boolean;
	default?: number;
}

export function colorPicker(options: ColorPickerBuilderOptions): ColorPickerComponent {
	return {
		type: ComponentType.ColorPicker,
		custom_id: options.customId,
		...(options.id !== undefined && { id: options.id }),
		...(options.required !== undefined && { required: options.required }),
		...(options.default !== undefined && { default: options.default }),
	};
}
