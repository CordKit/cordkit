import { IS_COMPONENTS_V2 } from '../constants';
import type {
	ComponentEmbedContainerComponent,
	ComponentEmbedPayload,
	ComponentsV2MessagePayload,
	MessageComponent,
	ModalComponent,
	ModalPayload,
} from '../types';

export interface ComponentsV2MessageOptions {
	flags?: number;
}

export function componentsV2Message(
	components: ReadonlyArray<MessageComponent>,
	options: ComponentsV2MessageOptions = {},
): ComponentsV2MessagePayload {
	return {
		flags: (options.flags ?? 0) | IS_COMPONENTS_V2,
		components,
	};
}

export interface ModalPayloadOptions {
	title: string;
	customId: string;
	components: ReadonlyArray<ModalComponent>;
}

export function modal(options: ModalPayloadOptions): ModalPayload {
	return {
		title: options.title,
		custom_id: options.customId,
		components: options.components,
	};
}

export const modalPayload = modal;

export function componentEmbed(component: ComponentEmbedContainerComponent): ComponentEmbedPayload {
	return {
		component,
	};
}
