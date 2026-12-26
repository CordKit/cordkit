import type { SeparatorSpacing, ThumbnailSize } from '../constants';
import { ComponentType } from '../constants';
import type {
	ActionRowButtonItem,
	ActionRowComponent,
	ButtonActionRowComponent,
	CollapsibleComponent,
	CollapsibleItem,
	CollapsibleItemChild,
	ComponentEmbedActionRowComponent,
	ComponentEmbedButton,
	ComponentEmbedContainerChild,
	ComponentEmbedContainerComponent,
	ComponentEmbedSectionComponent,
	ContainerChild,
	ContainerComponent,
	FileComponent,
	MediaGalleryComponent,
	MediaGalleryItem,
	MessageSelectComponent,
	SectionAccessory,
	SectionChild,
	SectionComponent,
	SelectActionRowComponent,
	SeparatorComponent,
	TextDisplayComponent,
	ThumbnailComponent,
	UnfurledMediaItem,
} from '../types';

export interface ActionRowBuilderOptions {
	id?: number;
}

export function actionRow(
	components: ReadonlyArray<ComponentEmbedButton>,
	options?: ActionRowBuilderOptions,
): ComponentEmbedActionRowComponent;
export function actionRow(
	components: ReadonlyArray<ActionRowButtonItem>,
	options?: ActionRowBuilderOptions,
): ButtonActionRowComponent;
export function actionRow(
	components: readonly [MessageSelectComponent],
	options?: ActionRowBuilderOptions,
): SelectActionRowComponent;
export function actionRow(
	components: ReadonlyArray<ActionRowButtonItem> | readonly [MessageSelectComponent],
	options: ActionRowBuilderOptions = {},
): ActionRowComponent {
	const first = components[0];
	const idPart = options.id !== undefined ? { id: options.id } : {};
	if (
		first !== undefined &&
		first.type !== ComponentType.Button &&
		first.type !== ComponentType.OverflowMenu
	) {
		return {
			type: ComponentType.ActionRow,
			...idPart,
			components: components as readonly [MessageSelectComponent],
		};
	}
	return {
		type: ComponentType.ActionRow,
		...idPart,
		components: components as ReadonlyArray<ActionRowButtonItem>,
	};
}

export interface TextDisplayBuilderOptions {
	id?: number;
}

export function textDisplay(
	content: string,
	options: TextDisplayBuilderOptions = {},
): TextDisplayComponent {
	return {
		type: ComponentType.TextDisplay,
		content,
		...(options.id !== undefined && { id: options.id }),
	};
}

export interface ComponentEmbedSectionBuilderOptions {
	components: ReadonlyArray<SectionChild>;
	accessory: ComponentEmbedButton | ThumbnailComponent;
	id?: number;
}

export interface SectionBuilderOptions {
	components: ReadonlyArray<SectionChild>;
	accessory: SectionAccessory;
	id?: number;
}

export function section(
	options: ComponentEmbedSectionBuilderOptions,
): ComponentEmbedSectionComponent;
export function section(options: SectionBuilderOptions): SectionComponent;
export function section(options: SectionBuilderOptions): SectionComponent {
	return {
		type: ComponentType.Section,
		components: options.components,
		accessory: options.accessory,
		...(options.id !== undefined && { id: options.id }),
	};
}

export interface ThumbnailBuilderOptions {
	media: UnfurledMediaItem;
	id?: number;
	description?: string | null;
	spoiler?: boolean;
	size?: ThumbnailSize;
}

export function thumbnail(options: ThumbnailBuilderOptions): ThumbnailComponent {
	return {
		type: ComponentType.Thumbnail,
		media: options.media,
		...(options.id !== undefined && { id: options.id }),
		...(options.description !== undefined && { description: options.description }),
		...(options.spoiler !== undefined && { spoiler: options.spoiler }),
		...(options.size !== undefined && { size: options.size }),
	};
}

export interface MediaGalleryBuilderOptions {
	items: ReadonlyArray<MediaGalleryItem>;
	id?: number;
}

export function mediaGallery(options: MediaGalleryBuilderOptions): MediaGalleryComponent {
	return {
		type: ComponentType.MediaGallery,
		items: options.items,
		...(options.id !== undefined && { id: options.id }),
	};
}

export interface FileBuilderOptions {
	file: UnfurledMediaItem;
	id?: number;
	spoiler?: boolean;
	name?: string;
	size?: number;
}

export function file(options: FileBuilderOptions): FileComponent {
	return {
		type: ComponentType.File,
		file: options.file,
		...(options.id !== undefined && { id: options.id }),
		...(options.spoiler !== undefined && { spoiler: options.spoiler }),
		...(options.name !== undefined && { name: options.name }),
		...(options.size !== undefined && { size: options.size }),
	};
}

export interface SeparatorBuilderOptions {
	id?: number;
	divider?: boolean;
	spacing?: SeparatorSpacing;
}

export function separator(options: SeparatorBuilderOptions = {}): SeparatorComponent {
	return {
		type: ComponentType.Separator,
		...(options.id !== undefined && { id: options.id }),
		...(options.divider !== undefined && { divider: options.divider }),
		...(options.spacing !== undefined && { spacing: options.spacing }),
	};
}

export interface CollapsibleItemBuilderOptions {
	label: string;
	description?: string;
	expanded?: boolean;
	components: ReadonlyArray<CollapsibleItemChild>;
}

export function collapsibleItem(options: CollapsibleItemBuilderOptions): CollapsibleItem {
	return {
		label: options.label,
		...(options.description !== undefined && { description: options.description }),
		...(options.expanded !== undefined && { expanded: options.expanded }),
		components: options.components,
	};
}

export interface CollapsibleBuilderOptions {
	items: ReadonlyArray<CollapsibleItem>;
	id?: number;
}

export function collapsible(options: CollapsibleBuilderOptions): CollapsibleComponent {
	return {
		type: ComponentType.Collapsible,
		items: options.items,
		...(options.id !== undefined && { id: options.id }),
	};
}

export interface ComponentEmbedContainerBuilderOptions {
	components: ReadonlyArray<ComponentEmbedContainerChild>;
	id?: number;
	accentColor?: number | null;
	spoiler?: boolean;
}

export interface ContainerBuilderOptions {
	components: ReadonlyArray<ContainerChild>;
	id?: number;
	accentColor?: number | null;
	spoiler?: boolean;
}

export function container(
	options: ComponentEmbedContainerBuilderOptions,
): ComponentEmbedContainerComponent;
export function container(options: ContainerBuilderOptions): ContainerComponent;
export function container(options: ContainerBuilderOptions): ContainerComponent {
	return {
		type: ComponentType.Container,
		components: options.components,
		...(options.id !== undefined && { id: options.id }),
		...(options.accentColor !== undefined && { accent_color: options.accentColor }),
		...(options.spoiler !== undefined && { spoiler: options.spoiler }),
	};
}
