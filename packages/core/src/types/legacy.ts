import type { DiscordEmoji, DiscordSelectOption } from './common';
import type { ButtonComponent, SelectComponent } from './interactive';

/**
 * Legacy message/embed compatibility types. Embeds and legacy action-row modals are not
 * Components V2 components and are intentionally excluded from MessageComponent/ModalComponent.
 */
export interface DiscordEmbedField {
	name: string;
	value: string;
	inline?: boolean;
}

export interface DiscordEmbedFooter {
	text: string;
	icon_url?: string;
}

export interface DiscordEmbedAuthor {
	name: string;
	url?: string;
	icon_url?: string;
}

export interface DiscordEmbed {
	title?: string;
	description?: string;
	url?: string;
	color?: number;
	fields?: ReadonlyArray<DiscordEmbedField>;
	footer?: DiscordEmbedFooter;
	author?: DiscordEmbedAuthor;
	timestamp?: string;
}

export interface EmbedOptions extends DiscordEmbed {}

/** @deprecated Prefer ButtonComponent and button(). */
export type DiscordButton = ButtonComponent;

interface CompatibilityButtonBase {
	disabled?: boolean;
}

export interface CompatibilityInteractiveButtonOptions extends CompatibilityButtonBase {
	style: 1 | 2 | 3 | 4;
	customId: string;
	label?: string;
	emoji?: DiscordEmoji;
	url?: never;
	skuId?: never;
}

export interface CompatibilityLinkButtonOptions extends CompatibilityButtonBase {
	style: 5;
	url: string;
	label?: string;
	emoji?: DiscordEmoji;
	customId?: never;
	skuId?: never;
}

export interface CompatibilityPremiumButtonOptions extends CompatibilityButtonBase {
	style: 6;
	skuId: string;
	customId?: never;
	url?: never;
	label?: never;
	emoji?: never;
}

export type ButtonOptions =
	| CompatibilityInteractiveButtonOptions
	| CompatibilityLinkButtonOptions
	| CompatibilityPremiumButtonOptions;

/** @deprecated Preserves the permissive 0.1 createButton input contract. */
export interface LegacyButtonOptions {
	style: 1 | 2 | 3 | 4 | 5 | 6;
	label?: string;
	customId?: string;
	url?: string;
	skuId?: string;
	disabled?: boolean;
	emoji?: DiscordEmoji;
}

/** @deprecated Output produced by permissive 0.1 createButton calls. */
export interface LegacyDiscordButton {
	type: 2;
	style: 1 | 2 | 3 | 4 | 5 | 6;
	label?: string;
	custom_id?: string;
	url?: string;
	sku_id?: string;
	disabled?: boolean;
	emoji?: DiscordEmoji;
}

/** @deprecated Prefer SelectComponent and the select-specific builders. */
export type DiscordSelectMenu = SelectComponent;

interface CompatibilitySelectBase {
	customId: string;
	placeholder?: string;
	minValues?: number;
	maxValues?: number;
	disabled?: boolean;
}

export interface CompatibilityStringSelectOptions extends CompatibilitySelectBase {
	type?: 3;
	options: ReadonlyArray<DiscordSelectOption>;
}

export interface CompatibilityAutoSelectOptions extends CompatibilitySelectBase {
	type: 5 | 6 | 7 | 8;
	options?: never;
}

export type SelectMenuOptions = CompatibilityStringSelectOptions | CompatibilityAutoSelectOptions;

/** @deprecated Preserves the permissive 0.1 createSelectMenu input contract. */
export interface LegacySelectMenuOptions {
	type?: 3 | 5 | 6 | 7 | 8;
	customId: string;
	options?: ReadonlyArray<DiscordSelectOption>;
	placeholder?: string;
	minValues?: number;
	maxValues?: number;
	disabled?: boolean;
}

/** @deprecated Output produced by permissive 0.1 createSelectMenu calls. */
export interface LegacyDiscordSelectMenu {
	type: 3 | 5 | 6 | 7 | 8;
	custom_id: string;
	options?: ReadonlyArray<DiscordSelectOption>;
	placeholder?: string;
	min_values?: number;
	max_values?: number;
	disabled?: boolean;
}

export interface DiscordTextInput {
	type: 4;
	custom_id: string;
	style: 1 | 2;
	label: string;
	min_length?: number;
	max_length?: number;
	required?: boolean;
	value?: string;
	placeholder?: string;
}

export interface DiscordActionRow<TComponent> {
	type: 1;
	components: ReadonlyArray<TComponent>;
}

export interface DiscordModal {
	title: string;
	custom_id: string;
	components: ReadonlyArray<DiscordActionRow<DiscordTextInput>>;
}

export interface ModalOptions {
	title: string;
	customId: string;
	components: ReadonlyArray<DiscordActionRow<DiscordTextInput>>;
}
