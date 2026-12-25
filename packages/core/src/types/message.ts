import type { ComponentType, SeparatorSpacing, ThumbnailSize } from '../constants';
import type { ComponentBase, UnfurledMediaItem } from './common';
import type {
	ButtonComponent,
	LinkButtonComponent,
	MessageSelectComponent,
	OverflowMenuComponent,
} from './interactive';

export type SectionChild = TextDisplayComponent;
export type SectionAccessory = ButtonComponent | ThumbnailComponent | OverflowMenuComponent;
export type ActionRowButtonItem = ButtonComponent | OverflowMenuComponent;
export type ActionRowChild = ActionRowButtonItem | MessageSelectComponent;

export interface ButtonActionRowComponent extends ComponentBase<typeof ComponentType.ActionRow> {
	components: ReadonlyArray<ActionRowButtonItem>;
}

export interface SelectActionRowComponent extends ComponentBase<typeof ComponentType.ActionRow> {
	components: readonly [MessageSelectComponent];
}

export type ActionRowComponent = ButtonActionRowComponent | SelectActionRowComponent;

export interface SectionComponent extends ComponentBase<typeof ComponentType.Section> {
	components: ReadonlyArray<SectionChild>;
	accessory: SectionAccessory;
}

export interface TextDisplayComponent extends ComponentBase<typeof ComponentType.TextDisplay> {
	content: string;
}

export interface ThumbnailComponent extends ComponentBase<typeof ComponentType.Thumbnail> {
	media: UnfurledMediaItem;
	description?: string | null;
	spoiler?: boolean;
	size?: ThumbnailSize;
}

export interface MediaGalleryItem {
	media: UnfurledMediaItem;
	description?: string | null;
	spoiler?: boolean;
}

export interface MediaGalleryComponent extends ComponentBase<typeof ComponentType.MediaGallery> {
	items: ReadonlyArray<MediaGalleryItem>;
}

export interface FileComponent extends ComponentBase<typeof ComponentType.File> {
	file: UnfurledMediaItem;
	spoiler?: boolean;
	name?: string;
	size?: number;
}

export interface SeparatorComponent extends ComponentBase<typeof ComponentType.Separator> {
	divider?: boolean;
	spacing?: SeparatorSpacing;
}

export type CollapsibleItemChild =
	| ActionRowComponent
	| TextDisplayComponent
	| SectionComponent
	| MediaGalleryComponent
	| SeparatorComponent
	| FileComponent;

export interface CollapsibleItem {
	label: string;
	description?: string;
	expanded?: boolean;
	components: ReadonlyArray<CollapsibleItemChild>;
}

export interface CollapsibleComponent extends ComponentBase<typeof ComponentType.Collapsible> {
	items: ReadonlyArray<CollapsibleItem>;
}

export type ContainerChild =
	| ActionRowComponent
	| CollapsibleComponent
	| TextDisplayComponent
	| SectionComponent
	| MediaGalleryComponent
	| SeparatorComponent
	| FileComponent;

export interface ContainerComponent extends ComponentBase<typeof ComponentType.Container> {
	components: ReadonlyArray<ContainerChild>;
	accent_color?: number | null;
	spoiler?: boolean;
}

export type MessageComponent =
	| ActionRowComponent
	| CollapsibleComponent
	| SectionComponent
	| TextDisplayComponent
	| MediaGalleryComponent
	| FileComponent
	| SeparatorComponent
	| ContainerComponent;

export interface ComponentsV2MessagePayload {
	flags: number;
	components: ReadonlyArray<MessageComponent>;
}

export type ComponentEmbedButton = LinkButtonComponent;

export interface ComponentEmbedActionRowComponent
	extends ComponentBase<typeof ComponentType.ActionRow> {
	components: ReadonlyArray<ComponentEmbedButton>;
}

export interface ComponentEmbedSectionComponent
	extends ComponentBase<typeof ComponentType.Section> {
	components: ReadonlyArray<SectionChild>;
	accessory: ComponentEmbedButton | ThumbnailComponent;
}

export type ComponentEmbedContainerChild =
	| ComponentEmbedActionRowComponent
	| ComponentEmbedSectionComponent
	| MediaGalleryComponent
	| SeparatorComponent
	| TextDisplayComponent;

export interface ComponentEmbedContainerComponent
	extends ComponentBase<typeof ComponentType.Container> {
	components: ReadonlyArray<ComponentEmbedContainerChild>;
	accent_color?: number | null;
	spoiler?: boolean;
}

export interface ComponentEmbedPayload {
	component: ComponentEmbedContainerComponent;
}
