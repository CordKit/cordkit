import type { MenuActionItemStyle, TextInputStyle } from '../constants';
import { type ButtonStyle, type ComponentType, SelectDefaultValueType } from '../constants';
import type {
	ChannelSelectDefaultValue,
	ChoiceOption,
	ComponentBase,
	ComponentEmoji,
	MentionableSelectDefaultValue,
	RoleSelectDefaultValue,
	Snowflake,
	StringSelectOption,
	UserSelectDefaultValue,
} from './common';

interface ButtonComponentBase extends ComponentBase<typeof ComponentType.Button> {
	disabled?: boolean;
}

export interface InteractiveButtonComponent extends ButtonComponentBase {
	style:
		| typeof ButtonStyle.Primary
		| typeof ButtonStyle.Secondary
		| typeof ButtonStyle.Success
		| typeof ButtonStyle.Danger;
	custom_id: string;
	label?: string;
	emoji?: ComponentEmoji;
	url?: never;
	sku_id?: never;
}

export interface LinkButtonComponent extends ButtonComponentBase {
	style: typeof ButtonStyle.Link;
	url: string;
	label?: string;
	emoji?: ComponentEmoji;
	custom_id?: never;
	sku_id?: never;
}

export interface PremiumButtonComponent extends ButtonComponentBase {
	style: typeof ButtonStyle.Premium;
	sku_id: Snowflake;
	custom_id?: never;
	url?: never;
	label?: never;
	emoji?: never;
}

export type ButtonComponent =
	InteractiveButtonComponent | LinkButtonComponent | PremiumButtonComponent;

interface MenuActionItemComponentBase extends ComponentBase<typeof ComponentType.MenuActionItem> {
	label: string;
	description?: string;
	emoji?: ComponentEmoji;
	disabled?: boolean;
}

export interface InteractiveMenuActionItemComponent extends MenuActionItemComponentBase {
	style?: typeof MenuActionItemStyle.Default | typeof MenuActionItemStyle.Danger;
	custom_id: string;
	url?: never;
}

export interface LinkMenuActionItemComponent extends MenuActionItemComponentBase {
	style: typeof MenuActionItemStyle.Link;
	url: string;
	custom_id?: never;
}

export type MenuActionItemComponent =
	InteractiveMenuActionItemComponent | LinkMenuActionItemComponent;

export interface OverflowMenuGroup {
	label?: string;
	components: ReadonlyArray<MenuActionItemComponent>;
}

export interface OverflowMenuComponent extends ComponentBase<typeof ComponentType.OverflowMenu> {
	groups: ReadonlyArray<OverflowMenuGroup>;
}

interface SelectComponentBase<TType extends 3 | 5 | 6 | 7 | 8> extends ComponentBase<TType> {
	custom_id: string;
	placeholder?: string;
	min_values?: number;
	max_values?: number;
}

export interface NeutralSelectContext {
	required?: never;
	disabled?: never;
}

export interface MessageSelectContext {
	required?: never;
	disabled?: boolean;
}

export interface ModalSelectContext {
	required?: boolean;
	disabled?: never;
}

type StringSelectShape = SelectComponentBase<typeof ComponentType.StringSelect> & {
	options: ReadonlyArray<StringSelectOption>;
	default_values?: never;
};

type UserSelectShape = SelectComponentBase<typeof ComponentType.UserSelect> & {
	default_values?: ReadonlyArray<UserSelectDefaultValue>;
	options?: never;
};

type RoleSelectShape = SelectComponentBase<typeof ComponentType.RoleSelect> & {
	default_values?: ReadonlyArray<RoleSelectDefaultValue>;
	options?: never;
};

type MentionableSelectShape = SelectComponentBase<typeof ComponentType.MentionableSelect> & {
	default_values?: ReadonlyArray<MentionableSelectDefaultValue>;
	options?: never;
};

type ChannelSelectShape = SelectComponentBase<typeof ComponentType.ChannelSelect> & {
	channel_types?: ReadonlyArray<number>;
	default_values?: ReadonlyArray<ChannelSelectDefaultValue>;
	options?: never;
};

export type NeutralStringSelectComponent = StringSelectShape & NeutralSelectContext;
export type MessageStringSelectComponent = StringSelectShape & MessageSelectContext;
export type ModalStringSelectComponent = StringSelectShape & ModalSelectContext;
export type StringSelectComponent =
	NeutralStringSelectComponent | MessageStringSelectComponent | ModalStringSelectComponent;

export type NeutralUserSelectComponent = UserSelectShape & NeutralSelectContext;
export type MessageUserSelectComponent = UserSelectShape & MessageSelectContext;
export type ModalUserSelectComponent = UserSelectShape & ModalSelectContext;
export type UserSelectComponent =
	NeutralUserSelectComponent | MessageUserSelectComponent | ModalUserSelectComponent;

export type NeutralRoleSelectComponent = RoleSelectShape & NeutralSelectContext;
export type MessageRoleSelectComponent = RoleSelectShape & MessageSelectContext;
export type ModalRoleSelectComponent = RoleSelectShape & ModalSelectContext;
export type RoleSelectComponent =
	NeutralRoleSelectComponent | MessageRoleSelectComponent | ModalRoleSelectComponent;

export type NeutralMentionableSelectComponent = MentionableSelectShape & NeutralSelectContext;
export type MessageMentionableSelectComponent = MentionableSelectShape & MessageSelectContext;
export type ModalMentionableSelectComponent = MentionableSelectShape & ModalSelectContext;
export type MentionableSelectComponent =
	| NeutralMentionableSelectComponent
	| MessageMentionableSelectComponent
	| ModalMentionableSelectComponent;

export type NeutralChannelSelectComponent = ChannelSelectShape & NeutralSelectContext;
export type MessageChannelSelectComponent = ChannelSelectShape & MessageSelectContext;
export type ModalChannelSelectComponent = ChannelSelectShape & ModalSelectContext;
export type ChannelSelectComponent =
	NeutralChannelSelectComponent | MessageChannelSelectComponent | ModalChannelSelectComponent;

export type NeutralSelectComponent =
	| NeutralStringSelectComponent
	| NeutralUserSelectComponent
	| NeutralRoleSelectComponent
	| NeutralMentionableSelectComponent
	| NeutralChannelSelectComponent;

export type MessageSelectComponent =
	| NeutralSelectComponent
	| MessageStringSelectComponent
	| MessageUserSelectComponent
	| MessageRoleSelectComponent
	| MessageMentionableSelectComponent
	| MessageChannelSelectComponent;

export type ModalSelectComponent =
	| NeutralSelectComponent
	| ModalStringSelectComponent
	| ModalUserSelectComponent
	| ModalRoleSelectComponent
	| ModalMentionableSelectComponent
	| ModalChannelSelectComponent;

export type SelectComponent = MessageSelectComponent | ModalSelectComponent;

export interface TextInputComponent extends ComponentBase<typeof ComponentType.TextInput> {
	custom_id: string;
	style: TextInputStyle;
	min_length?: number;
	max_length?: number;
	required?: boolean;
	value?: string;
	placeholder?: string;
}

export interface FileUploadComponent extends ComponentBase<typeof ComponentType.FileUpload> {
	custom_id: string;
	min_values?: number;
	max_values?: number;
	required?: boolean;
	file_types?: ReadonlyArray<string>;
}

export interface RadioGroupComponent extends ComponentBase<typeof ComponentType.RadioGroup> {
	custom_id: string;
	options: ReadonlyArray<ChoiceOption>;
	required?: boolean;
}

export interface CheckboxGroupComponent extends ComponentBase<typeof ComponentType.CheckboxGroup> {
	custom_id: string;
	options: ReadonlyArray<ChoiceOption>;
	min_values?: number;
	max_values?: number;
	required?: boolean;
}

export interface CheckboxComponent extends ComponentBase<typeof ComponentType.Checkbox> {
	custom_id: string;
	default?: boolean;
}

export interface ColorPickerComponent extends ComponentBase<typeof ComponentType.ColorPicker> {
	custom_id: string;
	required?: boolean;
	default?: number;
}

export const selectDefaultValueKinds = {
	user: SelectDefaultValueType.User,
	role: SelectDefaultValueType.Role,
	channel: SelectDefaultValueType.Channel,
} as const;
