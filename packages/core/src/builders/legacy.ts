import type {
	ButtonOptions,
	DiscordButton,
	DiscordEmbed,
	DiscordModal,
	DiscordSelectMenu,
	EmbedOptions,
	LegacyButtonOptions,
	LegacyDiscordButton,
	LegacyDiscordSelectMenu,
	LegacySelectMenuOptions,
	ModalOptions,
	SelectMenuOptions,
} from '../types';

interface UnvalidatedButtonOptions extends LegacyButtonOptions {}

interface UnvalidatedDiscordButton extends LegacyDiscordButton {}

interface UnvalidatedSelectMenuOptions extends LegacySelectMenuOptions {}

interface UnvalidatedDiscordSelectMenu extends LegacyDiscordSelectMenu {}

/** @deprecated Prefer button(). This alias retains camelCase inputs with strict style fields. */
export function createButton(options: ButtonOptions): DiscordButton;
export function createButton(options: LegacyButtonOptions): LegacyDiscordButton;
export function createButton(options: UnvalidatedButtonOptions): UnvalidatedDiscordButton {
	return {
		type: 2,
		style: options.style,
		...(options.label !== undefined && { label: options.label }),
		...(options.customId !== undefined && { custom_id: options.customId }),
		...(options.url !== undefined && { url: options.url }),
		...(options.skuId !== undefined && { sku_id: options.skuId }),
		...(options.disabled !== undefined && { disabled: options.disabled }),
		...(options.emoji !== undefined && { emoji: options.emoji }),
	};
}

/** @deprecated Prefer the select-specific builders. This alias retains camelCase inputs. */
export function createSelectMenu(options: SelectMenuOptions): DiscordSelectMenu;
export function createSelectMenu(options: LegacySelectMenuOptions): LegacyDiscordSelectMenu;
export function createSelectMenu(
	options: UnvalidatedSelectMenuOptions,
): UnvalidatedDiscordSelectMenu {
	return {
		type: options.type ?? 3,
		custom_id: options.customId,
		...(options.options !== undefined && { options: options.options }),
		...(options.placeholder !== undefined && { placeholder: options.placeholder }),
		...(options.minValues !== undefined && { min_values: options.minValues }),
		...(options.maxValues !== undefined && { max_values: options.maxValues }),
		...(options.disabled !== undefined && { disabled: options.disabled }),
	};
}

/** @deprecated This creates a legacy action-row modal. Prefer modal() with Label components. */
export function createModal(options: ModalOptions): DiscordModal {
	return {
		title: options.title,
		custom_id: options.customId,
		components: options.components,
	};
}

/** Legacy embeds are compatibility utilities and are not Components V2 components. */
export function createEmbed(options: EmbedOptions): DiscordEmbed {
	return {
		...(options.title !== undefined && { title: options.title }),
		...(options.description !== undefined && { description: options.description }),
		...(options.url !== undefined && { url: options.url }),
		...(options.color !== undefined && { color: options.color }),
		...(options.fields !== undefined && { fields: options.fields }),
		...(options.footer !== undefined && { footer: options.footer }),
		...(options.author !== undefined && { author: options.author }),
		...(options.timestamp !== undefined && { timestamp: options.timestamp }),
	};
}
