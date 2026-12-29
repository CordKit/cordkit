import {
	type ActionRowButtonItem,
	actionRow,
	type ButtonBuilderOptions,
	type ButtonComponent,
	ButtonStyle,
	button,
	type ChannelSelectBuilderOptions,
	type CheckboxBuilderOptions,
	type CheckboxGroupBuilderOptions,
	type ChoiceOption,
	type CollapsibleItemChild,
	type CollapsibleItem as CollapsibleItemData,
	type ColorPickerBuilderOptions,
	ComponentType,
	type ContainerChild,
	channelSelect,
	checkbox,
	checkboxGroup,
	collapsible,
	collapsibleItem,
	colorPicker,
	container,
	type FileUploadBuilderOptions,
	file,
	fileUpload,
	type LabelChild,
	label,
	type MediaGalleryItem,
	type MentionableSelectBuilderOptions,
	type MenuActionItemBuilderOptions,
	type MenuActionItemComponent,
	MenuActionItemStyle,
	type MessageSelectComponent,
	mediaGallery,
	mentionableSelect,
	menuActionItem,
	type OverflowMenuGroup as OverflowMenuGroupData,
	overflowMenu,
	overflowMenuGroup,
	type PartialEmoji,
	type PremiumButtonBuilderOptions,
	type RadioGroupBuilderOptions,
	type RoleSelectBuilderOptions,
	radioGroup,
	roleSelect,
	type SelectComponent,
	type SeparatorSpacing,
	type StringSelectBuilderOptions,
	section,
	separator,
	stringSelect,
	type TextInputBuilderOptions,
	type ThumbnailComponent,
	type ThumbnailSize,
	textDisplay,
	textInput,
	thumbnail,
	type UnfurledMediaItem,
	type UserSelectBuilderOptions,
	userSelect,
} from '@cordkit/core';
import {
	type ChangeEventHandler,
	type CSSProperties,
	cloneElement,
	isValidElement,
	type MouseEvent,
	type ReactNode,
	useId,
} from 'react';
import {
	ColorPickerControl,
	FileUploadControl,
	OverflowMenuControl,
	SelectMenuControl,
	type SelectMenuOptionItem,
	SpoilerMaskControl,
} from './client-controls';
import {
	type MentionClickEvent,
	type MentionResolver,
	type RenderMarkdownOptions,
	renderDiscordMarkdown,
} from './markdown';
import { normalizeLinkUrl, normalizeMediaUrl } from './safety';
import {
	ComponentSerializationError,
	defineSerializableComponent,
	isSerializableComponentValue,
	isSerializedCollapsibleItem,
	isSerializedOverflowMenuGroup,
	type SerializableValue,
	SerializationErrorCode,
} from './serialization';

interface VisualProps {
	className?: string;
	'aria-label'?: string;
	'aria-labelledby'?: string;
	'aria-describedby'?: string;
}

export type AttachmentUrlResolver = (attachmentUrl: string) => string | undefined;

function classes(...values: ReadonlyArray<string | false | undefined>): string {
	return values
		.filter((value): value is string => typeof value === 'string' && value.length > 0)
		.join(' ');
}

function serializationError(path: string, message: string): ComponentSerializationError {
	return new ComponentSerializationError(SerializationErrorCode.InvalidChild, path, message);
}

function isCollapsibleItemChild(value: SerializableValue): value is CollapsibleItemChild {
	if (!isSerializableComponentValue(value)) return false;
	return (
		value.type === ComponentType.ActionRow ||
		value.type === ComponentType.Section ||
		value.type === ComponentType.TextDisplay ||
		value.type === ComponentType.MediaGallery ||
		value.type === ComponentType.File ||
		value.type === ComponentType.Separator
	);
}

function isContainerChild(value: SerializableValue): value is ContainerChild {
	if (!isSerializableComponentValue(value)) return false;
	return isCollapsibleItemChild(value) || value.type === ComponentType.Collapsible;
}

function isLabelChild(value: SerializableValue): value is LabelChild {
	if (!isSerializableComponentValue(value)) return false;
	return (
		value.type === ComponentType.TextInput ||
		value.type === ComponentType.StringSelect ||
		value.type === ComponentType.UserSelect ||
		value.type === ComponentType.RoleSelect ||
		value.type === ComponentType.MentionableSelect ||
		value.type === ComponentType.ChannelSelect ||
		value.type === ComponentType.FileUpload ||
		value.type === ComponentType.RadioGroup ||
		value.type === ComponentType.CheckboxGroup ||
		value.type === ComponentType.Checkbox ||
		value.type === ComponentType.ColorPicker
	);
}

function mediaDescription(media: UnfurledMediaItem, fallback: string): string {
	return media.content_type ?? media.attachment_id ?? fallback;
}

function formatFileSize(bytes: number): string {
	if (bytes < 1_024) return `${bytes} B`;
	if (bytes < 1_048_576) return `${(bytes / 1_024).toFixed(2)} KB`;
	if (bytes < 1_073_741_824) return `${(bytes / 1_048_576).toFixed(2)} MB`;
	return `${(bytes / 1_073_741_824).toFixed(2)} GB`;
}

function mediaAspectRatio(media: UnfurledMediaItem): CSSProperties | undefined {
	if (
		typeof media.width !== 'number' ||
		typeof media.height !== 'number' ||
		media.width <= 0 ||
		media.height <= 0
	) {
		return undefined;
	}
	return { '--zdc-gallery-aspect': `${media.width} / ${media.height}` } as CSSProperties;
}

function resolveMediaSource(
	url: string | undefined,
	resolveAttachmentUrl: AttachmentUrlResolver | undefined,
): string | undefined {
	const source = normalizeMediaUrl(url);
	if (source === undefined || !source.startsWith('attachment://')) return source;
	return normalizeMediaUrl(resolveAttachmentUrl?.(source));
}

function renderEmoji(emoji: PartialEmoji | undefined): ReactNode {
	if (emoji === undefined || emoji === null) return undefined;
	if (emoji.id !== undefined && emoji.id !== null) {
		const extension = emoji.animated === true ? 'gif' : 'webp';
		return (
			<img
				alt={emoji.name ?? ''}
				className="zdc-button-emoji zdc-button-custom-emoji"
				src={`https://cdn.discordapp.com/emojis/${emoji.id}.${extension}?size=32&quality=lossless`}
			/>
		);
	}
	return emoji.name === undefined || emoji.name === null ? undefined : (
		<span className="zdc-button-emoji">{emoji.name}</span>
	);
}

function SpoilerMask({
	spoiler,
	children,
	className,
}: {
	spoiler: boolean | undefined;
	children: ReactNode;
	className?: string;
}) {
	if (spoiler !== true) return <>{children}</>;
	return (
		<SpoilerMaskControl {...(className !== undefined && { className })}>
			{children}
		</SpoilerMaskControl>
	);
}

export interface ContainerProps extends VisualProps {
	children: ReactNode;
	id?: number;
	accentColor?: number | null;
	spoiler?: boolean;
}

export const Container = defineSerializableComponent<ContainerProps>({
	displayName: 'Container',
	render: ({ children, className, accentColor, spoiler, 'aria-label': ariaLabel }) => {
		const style =
			typeof accentColor !== 'number'
				? undefined
				: ({
						'--zdc-container-accent': `#${accentColor.toString(16).padStart(6, '0')}`,
					} as CSSProperties);
		const inner = (
			<section
				aria-label={ariaLabel}
				className={classes(
					'zdc-container',
					typeof accentColor === 'number' && 'zdc-container-accented',
					className,
				)}
				style={style}
			>
				{children}
			</section>
		);
		return spoiler ? (
			<SpoilerMask className="zdc-spoiler-container" spoiler>
				{inner}
			</SpoilerMask>
		) : (
			inner
		);
	},
	serialize: ({ children, id, accentColor, spoiler }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const components: ContainerChild[] = [];
		for (const [index, child] of serialized.entries()) {
			if (!isContainerChild(child)) {
				throw serializationError(`${path}.children[${index}]`, 'Invalid Container child');
			}
			components.push(child);
		}
		return container({
			components,
			...(id !== undefined && { id }),
			...(accentColor !== undefined && { accentColor }),
			...(spoiler !== undefined && { spoiler }),
		});
	},
});

export interface TextDisplayProps extends VisualProps {
	markdownOptions?: RenderMarkdownOptions;
	children?: ReactNode;
	content?: string;
	id?: number;
	resolveMention?: MentionResolver;
	onMentionClick?: (event: MentionClickEvent) => void;
}

export const TextDisplay = defineSerializableComponent<TextDisplayProps>({
	displayName: 'TextDisplay',
	render: ({
		children,
		content,
		markdownOptions,
		resolveMention,
		onMentionClick,
		className,
		'aria-label': ariaLabel,
	}) => (
		<section aria-label={ariaLabel} className={classes('zdc-text-display', className)}>
			{children ??
				(typeof content === 'string'
					? renderDiscordMarkdown(content, {
							...markdownOptions,
							...(resolveMention !== undefined && { resolveMention }),
							...(onMentionClick !== undefined && { onMentionClick }),
						})
					: content)}
		</section>
	),
	serialize: ({ children, content, id }, context, path) =>
		textDisplay(content ?? context.text(children, `${path}.children`), {
			...(id !== undefined && { id }),
		}),
});

export interface ThumbnailProps extends VisualProps {
	media: UnfurledMediaItem;
	id?: number;
	description?: string | null;
	spoiler?: boolean;
	size?: ThumbnailSize;
	resolveAttachmentUrl?: AttachmentUrlResolver;
}

export const Thumbnail = defineSerializableComponent<ThumbnailProps>({
	displayName: 'Thumbnail',
	render: ({
		media,
		description,
		spoiler,
		size,
		resolveAttachmentUrl,
		className,
		'aria-label': ariaLabel,
	}) => {
		const source = resolveMediaSource(media.url, resolveAttachmentUrl);
		const sizeClass = size === undefined ? 'zdc-thumbnail-size-0' : `zdc-thumbnail-size-${size}`;
		const element =
			source === undefined ? (
				<div
					aria-label={ariaLabel ?? description ?? 'Unavailable thumbnail'}
					className={classes('zdc-thumbnail', sizeClass, 'zdc-media-fallback', className)}
					role="img"
				>
					{description ?? 'Media unavailable'}
				</div>
			) : (
				<img
					alt={description ?? ''}
					className={classes('zdc-thumbnail', sizeClass, className)}
					height={media.height ?? undefined}
					src={source}
					width={media.width ?? undefined}
				/>
			);
		return spoiler ? (
			<SpoilerMask className={classes('zdc-spoiler-thumbnail', sizeClass)} spoiler>
				{element}
			</SpoilerMask>
		) : (
			element
		);
	},
	serialize: ({ media, id, description, spoiler, size }) =>
		thumbnail({
			media,
			...(id !== undefined && { id }),
			...(description !== undefined && { description }),
			...(spoiler !== undefined && { spoiler }),
			...(size !== undefined && { size }),
		}),
});

export interface SectionProps extends VisualProps {
	children: ReactNode;
	accessory: ReactNode;
	id?: number;
}

export const Section = defineSerializableComponent<SectionProps>({
	displayName: 'Section',
	render: ({ children, accessory, className, 'aria-label': ariaLabel }) => (
		<section aria-label={ariaLabel} className={classes('zdc-section', className)}>
			<div className="zdc-section-content">{children}</div>
			<div className="zdc-section-accessory">{accessory}</div>
		</section>
	),
	serialize: ({ children, accessory, id }, context, path) => {
		const serializedChildren = context.serialize(children, `${path}.children`);
		const components = serializedChildren.filter(
			(child): child is ReturnType<typeof textDisplay> =>
				isSerializableComponentValue(child) && child.type === ComponentType.TextDisplay,
		);
		if (components.length !== serializedChildren.length) {
			throw serializationError(
				`${path}.children`,
				'Section children must be TextDisplay components',
			);
		}
		const accessories = context.serialize(accessory, `${path}.accessory`);
		const sectionAccessory = accessories[0];
		if (
			accessories.length !== 1 ||
			sectionAccessory === undefined ||
			!isSerializableComponentValue(sectionAccessory) ||
			(sectionAccessory.type !== ComponentType.Button &&
				sectionAccessory.type !== ComponentType.Thumbnail &&
				sectionAccessory.type !== ComponentType.OverflowMenu)
		) {
			throw serializationError(
				`${path}.accessory`,
				'Section requires one Button, Thumbnail, or OverflowMenu accessory',
			);
		}
		return section({
			components,
			accessory: sectionAccessory,
			...(id !== undefined && { id }),
		});
	},
});

export interface CollapsibleItemProps extends VisualProps {
	onOpenChange?: (open: boolean) => void;
	label: string;
	description?: string;
	expanded?: boolean;
	children: ReactNode;
}

export const CollapsibleItem = defineSerializableComponent<CollapsibleItemProps>({
	displayName: 'CollapsibleItem',
	render: ({ label: itemLabel, description, expanded, children, className, onOpenChange }) => (
		<details
			className={classes('zdc-collapsible-item', className)}
			open={expanded}
			onToggle={onOpenChange && ((event) => onOpenChange(event.currentTarget.open))}
		>
			<summary className="zdc-collapsible-summary">
				<span className="zdc-collapsible-heading">
					<strong className="zdc-collapsible-label">{itemLabel}</strong>
					{description !== undefined && (
						<span className="zdc-collapsible-description">{description}</span>
					)}
				</span>
				<span aria-hidden="true" className="zdc-collapsible-chevron" />
			</summary>
			<div className="zdc-collapsible-body">{children}</div>
		</details>
	),
	serialize: ({ label: itemLabel, description, expanded, children }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const components: CollapsibleItemChild[] = [];
		for (const [index, child] of serialized.entries()) {
			if (!isCollapsibleItemChild(child)) {
				throw serializationError(
					`${path}.children[${index}]`,
					'Invalid CollapsibleItem child; nested Containers and Collapsibles are not allowed',
				);
			}
			components.push(child);
		}
		return {
			__kind: 'collapsible_item',
			item: collapsibleItem({
				label: itemLabel,
				...(description !== undefined && { description }),
				...(expanded !== undefined && { expanded }),
				components,
			}),
		};
	},
});

export interface CollapsibleProps extends VisualProps {
	children: ReactNode;
	id?: number;
}

export const Collapsible = defineSerializableComponent<CollapsibleProps>({
	displayName: 'Collapsible',
	render: ({ children, className, 'aria-label': ariaLabel }) => (
		<section
			aria-label={ariaLabel ?? 'Collapsible section'}
			className={classes('zdc-collapsible', className)}
		>
			{children}
		</section>
	),
	serialize: ({ children, id }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const items: CollapsibleItemData[] = [];
		for (const [index, child] of serialized.entries()) {
			if (!isSerializedCollapsibleItem(child)) {
				throw serializationError(
					`${path}.children[${index}]`,
					'Collapsible children must be CollapsibleItem components',
				);
			}
			items.push(child.item);
		}
		return collapsible({
			items,
			...(id !== undefined && { id }),
		});
	},
});

interface MenuActionItemVisualProps extends VisualProps {
	onClick?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
	onComponentInteraction?: (component: MenuActionItemComponent) => void;
}

export type MenuActionItemProps = MenuActionItemBuilderOptions & MenuActionItemVisualProps;

export const MenuActionItem = defineSerializableComponent<MenuActionItemProps>({
	displayName: 'MenuActionItem',
	render: (props) => {
		const component = menuActionItem(props);
		const style = component.style ?? MenuActionItemStyle.Default;
		const className = classes(
			'zdc-overflow-item',
			style === MenuActionItemStyle.Danger && 'zdc-overflow-item-danger',
			style === MenuActionItemStyle.Link && 'zdc-overflow-item-link',
			props.className,
		);
		const handleClick =
			props.onClick === undefined && props.onComponentInteraction === undefined
				? undefined
				: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
						props.onClick?.(event);
						props.onComponentInteraction?.(component);
					};
		const content = (
			<>
				{renderEmoji(component.emoji)}
				<span className="zdc-overflow-item-text">
					<span className="zdc-overflow-item-label">{component.label}</span>
					{component.description !== undefined && (
						<span className="zdc-overflow-item-description">{component.description}</span>
					)}
				</span>
				{component.style === MenuActionItemStyle.Link && (
					<span aria-hidden="true" className="zdc-overflow-link-arrow">
						↗
					</span>
				)}
			</>
		);
		if (component.style === MenuActionItemStyle.Link) {
			const href = normalizeLinkUrl(component.url);
			return (
				<a
					aria-disabled={component.disabled || href === undefined}
					aria-label={props['aria-label'] ?? component.label}
					className={className}
					href={component.disabled ? undefined : href}
					{...(!component.disabled &&
						href !== undefined &&
						handleClick !== undefined && { onClick: handleClick })}
					rel="noreferrer noopener"
					role="menuitem"
					target="_blank"
				>
					{content}
				</a>
			);
		}
		return (
			<button
				aria-label={props['aria-label'] ?? component.label}
				className={className}
				disabled={component.disabled}
				{...(handleClick !== undefined && { onClick: handleClick })}
				role="menuitem"
				type="button"
			>
				{content}
			</button>
		);
	},
	serialize: (props) => menuActionItem(props),
});

export interface OverflowMenuGroupProps extends VisualProps {
	label?: string;
	children: ReactNode;
}

export const OverflowMenuGroup = defineSerializableComponent<OverflowMenuGroupProps>({
	displayName: 'OverflowMenuGroup',
	render: ({ label: groupLabel, children, className }) => (
		<fieldset className={classes('zdc-overflow-group', className)}>
			{groupLabel !== undefined && (
				<legend className="zdc-overflow-group-label">{groupLabel}</legend>
			)}
			{children}
		</fieldset>
	),
	serialize: ({ label: groupLabel, children }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const components: MenuActionItemComponent[] = [];
		for (const [index, child] of serialized.entries()) {
			if (!isSerializableComponentValue(child) || child.type !== ComponentType.MenuActionItem) {
				throw serializationError(
					`${path}.children[${index}]`,
					'OverflowMenuGroup children must be MenuActionItem components',
				);
			}
			components.push(child);
		}
		return {
			__kind: 'overflow_menu_group',
			group: overflowMenuGroup({
				...(groupLabel !== undefined && { label: groupLabel }),
				components,
			}),
		};
	},
});

export interface OverflowMenuProps extends VisualProps {
	children: ReactNode;
	id?: number;
	triggerLabel?: string;
	defaultOpen?: boolean;
}

export const OverflowMenu = defineSerializableComponent<OverflowMenuProps>({
	displayName: 'OverflowMenu',
	render: ({ children, triggerLabel, defaultOpen, className, 'aria-label': ariaLabel }) => (
		<OverflowMenuControl
			className={className}
			{...(defaultOpen !== undefined && { defaultOpen })}
			triggerLabel={ariaLabel ?? triggerLabel ?? 'More actions'}
		>
			{children}
		</OverflowMenuControl>
	),
	serialize: ({ children, id }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const groups: OverflowMenuGroupData[] = [];
		for (const [index, child] of serialized.entries()) {
			if (!isSerializedOverflowMenuGroup(child)) {
				throw serializationError(
					`${path}.children[${index}]`,
					'OverflowMenu children must be OverflowMenuGroup components',
				);
			}
			groups.push(child.group);
		}
		return overflowMenu({
			groups,
			...(id !== undefined && { id }),
		});
	},
});

export interface MediaGalleryProps extends VisualProps {
	items: ReadonlyArray<MediaGalleryItem>;
	id?: number;
	resolveAttachmentUrl?: AttachmentUrlResolver;
}

export const MediaGallery = defineSerializableComponent<MediaGalleryProps>({
	displayName: 'MediaGallery',
	render: ({ items, resolveAttachmentUrl, className, 'aria-label': ariaLabel }) => (
		<section
			aria-label={ariaLabel ?? 'Media gallery'}
			className={classes('zdc-media-gallery', `zdc-media-gallery-count-${items.length}`, className)}
		>
			{items.map((item) => {
				const source = resolveMediaSource(item.media.url, resolveAttachmentUrl);
				const key = `${item.media.url}:${item.description ?? ''}:${item.media.attachment_id ?? ''}`;
				const unavailable = source === undefined;
				const figureBody = (
					<>
						{unavailable ? (
							<div className="zdc-media-fallback">{item.description ?? 'Media unavailable'}</div>
						) : (
							<img alt={item.description ?? ''} className="zdc-gallery-image" src={source} />
						)}
						{item.description !== undefined && item.description !== null && (
							<span aria-hidden="true" className="zdc-gallery-alt">
								ALT
							</span>
						)}
					</>
				);
				return (
					<figure className="zdc-gallery-item" key={key} style={mediaAspectRatio(item.media)}>
						{item.spoiler ? (
							<SpoilerMask className="zdc-spoiler-fill" spoiler>
								{figureBody}
							</SpoilerMask>
						) : (
							figureBody
						)}
					</figure>
				);
			})}
		</section>
	),
	serialize: ({ items, id }) => mediaGallery({ items, ...(id !== undefined && { id }) }),
});

export interface FileProps extends VisualProps {
	previewText?: string;
	file: UnfurledMediaItem;
	id?: number;
	spoiler?: boolean;
	name?: string;
	size?: number;
	resolveAttachmentUrl?: AttachmentUrlResolver;
}

export const File = defineSerializableComponent<FileProps>({
	displayName: 'File',
	render: ({
		file: media,
		previewText,
		spoiler,
		name,
		size,
		resolveAttachmentUrl,
		className,
		'aria-label': ariaLabel,
	}) => {
		const source = resolveMediaSource(media.url, resolveAttachmentUrl);
		const details = (
			<span className="zdc-file-details">
				<strong>{name ?? mediaDescription(media, 'Attachment')}</strong>
				{size !== undefined && <small>{formatFileSize(size)}</small>}
			</span>
		);
		const inner = (
			<section
				aria-label={ariaLabel ?? name ?? 'Attached file'}
				className={classes('zdc-file', previewText !== undefined && 'zdc-file-preview', className)}
			>
				{previewText !== undefined && (
					<pre>
						<code>{previewText}</code>
					</pre>
				)}
				<span aria-hidden="true" className="zdc-file-icon" />
				{source === undefined ? (
					details
				) : (
					<a href={source} rel="noreferrer noopener" target="_blank">
						{details}
					</a>
				)}
			</section>
		);
		return spoiler ? (
			<SpoilerMask className="zdc-spoiler-file" spoiler>
				{inner}
			</SpoilerMask>
		) : (
			inner
		);
	},
	serialize: ({ file: media, id, spoiler, name, size }) =>
		file({
			file: media,
			...(id !== undefined && { id }),
			...(spoiler !== undefined && { spoiler }),
			...(name !== undefined && { name }),
			...(size !== undefined && { size }),
		}),
});

export interface SeparatorProps extends VisualProps {
	id?: number;
	divider?: boolean;
	spacing?: SeparatorSpacing;
}

export const Separator = defineSerializableComponent<SeparatorProps>({
	displayName: 'Separator',
	render: ({ divider = true, spacing, className, 'aria-label': ariaLabel }) =>
		divider ? (
			<hr
				aria-label={ariaLabel}
				className={classes('zdc-separator', spacing === 2 && 'zdc-separator-large', className)}
			/>
		) : (
			<div
				className={classes('zdc-separator', spacing === 2 && 'zdc-separator-large', className)}
				role="presentation"
			/>
		),
	serialize: ({ id, divider, spacing }) =>
		separator({
			...(id !== undefined && { id }),
			...(divider !== undefined && { divider }),
			...(spacing !== undefined && { spacing }),
		}),
});

export interface ActionRowProps extends VisualProps {
	children: ReactNode;
	id?: number;
}

export const ActionRow = defineSerializableComponent<ActionRowProps>({
	displayName: 'ActionRow',
	render: ({ children, className, 'aria-label': ariaLabel }) => (
		<section aria-label={ariaLabel} className={classes('zdc-action-row', className)}>
			{children}
		</section>
	),
	serialize: ({ children, id }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const buttonItems: ActionRowButtonItem[] = [];
		const selects: MessageSelectComponent[] = [];
		for (const [index, child] of serialized.entries()) {
			if (!isSerializableComponentValue(child)) {
				throw serializationError(`${path}.children[${index}]`, 'Invalid ActionRow child');
			}
			if (child.type === ComponentType.Button || child.type === ComponentType.OverflowMenu) {
				buttonItems.push(child);
			} else if (
				child.type === ComponentType.StringSelect ||
				child.type === ComponentType.UserSelect ||
				child.type === ComponentType.RoleSelect ||
				child.type === ComponentType.MentionableSelect ||
				child.type === ComponentType.ChannelSelect
			) {
				selects.push(child as MessageSelectComponent);
			} else {
				throw serializationError(`${path}.children[${index}]`, 'Invalid ActionRow child');
			}
		}
		const select = selects[0];
		if (selects.length === 1 && select !== undefined && buttonItems.length === 0) {
			return actionRow([select], ...(id !== undefined ? [{ id }] : []));
		}
		if (selects.length > 0) {
			throw serializationError(
				`${path}.children`,
				'ActionRow cannot mix buttons/overflow menus and selects',
			);
		}
		return actionRow(buttonItems, ...(id !== undefined ? [{ id }] : []));
	},
});

interface ButtonVisualProps extends VisualProps {
	children?: ReactNode;
	label?: string;
	onClick?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
	onComponentInteraction?: (component: ButtonComponent) => void;
}

type NonPremiumButtonBuilderOptions = Exclude<ButtonBuilderOptions, PremiumButtonBuilderOptions>;

type PremiumButtonVisualProps = Omit<ButtonVisualProps, 'children' | 'label'> & {
	children?: never;
	label?: never;
};

export type ButtonProps =
	| (NonPremiumButtonBuilderOptions & ButtonVisualProps)
	| (PremiumButtonBuilderOptions & PremiumButtonVisualProps);

function buildButton(props: ButtonProps, labelText: string | undefined): ButtonComponent {
	if (labelText === undefined) return button(props);
	if (props.style === ButtonStyle.Link) return button({ ...props, label: labelText });
	if (props.style === ButtonStyle.Premium) return button(props);
	return button({ ...props, label: labelText });
}

export const Button = defineSerializableComponent<ButtonProps>({
	displayName: 'Button',
	render: (props) => {
		const btnLabel =
			props.style === ButtonStyle.Premium ? 'Premium' : (props.label ?? props.children);
		const textLabel =
			props.style === ButtonStyle.Premium
				? undefined
				: typeof btnLabel === 'string' || typeof btnLabel === 'number'
					? String(btnLabel)
					: props.label;
		const component = buildButton(props, textLabel);
		const className = classes('zdc-button', `zdc-button-${component.style}`, props.className);
		const handleClick =
			props.onClick === undefined && props.onComponentInteraction === undefined
				? undefined
				: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
						props.onClick?.(event);
						props.onComponentInteraction?.(component);
					};
		if (component.style === ButtonStyle.Link) {
			const href = normalizeLinkUrl(component.url);
			return (
				<a
					aria-disabled={component.disabled || href === undefined}
					aria-label={props['aria-label'] ?? component.label}
					className={className}
					href={component.disabled ? undefined : href}
					{...(!component.disabled &&
						href !== undefined &&
						handleClick !== undefined && { onClick: handleClick })}
					rel="noreferrer noopener"
					target="_blank"
				>
					{renderEmoji(component.emoji)}
					<span>{btnLabel ?? 'Link'}</span>
					<span aria-hidden="true" className="zdc-button-external">
						↗
					</span>
				</a>
			);
		}
		return (
			<button
				aria-label={props['aria-label'] ?? component.label ?? 'Discord button'}
				className={className}
				disabled={component.disabled}
				{...(handleClick !== undefined && { onClick: handleClick })}
				type="button"
			>
				{renderEmoji(component.emoji)}
				<span>{btnLabel ?? (component.style === ButtonStyle.Premium ? 'Premium' : 'Button')}</span>
			</button>
		);
	},
	serialize: (props, context, path) => {
		if (props.style === ButtonStyle.Premium) return buildButton(props, undefined);
		const btnLabel =
			props.label ??
			(props.children === undefined ? undefined : context.text(props.children, `${path}.children`));
		return buildButton(props, btnLabel);
	},
});

interface SelectVisualProps extends VisualProps {
	onChange?: ChangeEventHandler<HTMLSelectElement>;
	onValueChange?: (values: ReadonlyArray<string>) => void;
	onComponentInteraction?: (component: MessageSelectComponent, values: readonly string[]) => void;
}

function buildSelectPreviewOptions(
	component: SelectComponent,
): ReadonlyArray<SelectMenuOptionItem> {
	if (component.type === ComponentType.StringSelect) {
		return component.options.map((opt) => ({
			value: opt.value,
			label: opt.label,
			...(opt.description !== undefined && { description: opt.description }),
			...(opt.emoji !== undefined && { emoji: renderEmoji(opt.emoji) }),
			...(opt.default === true && { defaultSelected: true }),
		}));
	}

	const defaults: Array<SelectMenuOptionItem> = (component.default_values ?? []).map((entry) => ({
		value: entry.id,
		label:
			entry.type === 'channel'
				? `#channel-${entry.id.slice(-4)}`
				: entry.type === 'role'
					? `@role-${entry.id.slice(-4)}`
					: `@user-${entry.id.slice(-4)}`,
		description: `ID: ${entry.id}`,
		defaultSelected: true,
		...(entry.type === 'role' && { dotColor: '#5865f2' }),
	}));

	if (defaults.length > 0) return defaults;

	if (component.type === ComponentType.UserSelect) {
		return [
			{ value: 'preview_user_1', label: '@Alex', description: 'alex_dev', emoji: '👤' },
			{ value: 'preview_user_2', label: '@Taylor', description: 'taylor', emoji: '👤' },
			{ value: 'preview_user_3', label: '@ZombieBot', description: 'APP', emoji: '🤖' },
		];
	}
	if (component.type === ComponentType.RoleSelect) {
		return [
			{
				value: 'preview_role_1',
				label: 'Moderator',
				description: 'Staff role',
				dotColor: '#5865f2',
			},
			{ value: 'preview_role_2', label: 'VIP', description: 'Supporter role', dotColor: '#f0b232' },
			{
				value: 'preview_role_3',
				label: 'Member',
				description: 'Default role',
				dotColor: '#57f287',
			},
		];
	}
	if (component.type === ComponentType.ChannelSelect) {
		return [
			{ value: 'preview_ch_1', label: '#general', description: 'Text channel' },
			{ value: 'preview_ch_2', label: '#mod-logs', description: 'Moderation log channel' },
			{ value: 'preview_ch_3', label: '#announcements', description: 'Announcement channel' },
		];
	}
	return [
		{ value: 'preview_ment_1', label: '@Alex', description: 'User', emoji: '👤' },
		{ value: 'preview_ment_2', label: 'Moderator', description: 'Role', dotColor: '#5865f2' },
		{ value: 'preview_ment_3', label: 'Member', description: 'Role', dotColor: '#57f287' },
	];
}

function SelectView({
	component,
	className,
	ariaLabel,
	ariaLabelledBy,
	ariaDescribedBy,
	onValueChange,
	onComponentInteraction,
}: {
	component: SelectComponent;
	className: string | undefined;
	ariaLabel: string | undefined;
	ariaLabelledBy: string | undefined;
	ariaDescribedBy: string | undefined;
	onChange: ChangeEventHandler<HTMLSelectElement> | undefined;
	onValueChange: ((values: ReadonlyArray<string>) => void) | undefined;
	onComponentInteraction:
		| ((component: MessageSelectComponent, values: readonly string[]) => void)
		| undefined;
}) {
	const options = buildSelectPreviewOptions(component);
	const multiple = (component.max_values ?? 1) > 1;
	const handleValueChange = (values: ReadonlyArray<string>) => {
		onValueChange?.(values);
		if (component.required === undefined) {
			onComponentInteraction?.(component as MessageSelectComponent, values);
		}
	};

	return (
		<SelectMenuControl
			{...(ariaDescribedBy !== undefined && { ariaDescribedBy })}
			{...(ariaLabel !== undefined && { ariaLabel })}
			{...(ariaLabelledBy !== undefined && { ariaLabelledBy })}
			{...(className !== undefined && { className })}
			customId={component.custom_id}
			{...(component.disabled !== undefined && { disabled: component.disabled })}
			{...(component.max_values !== undefined && { maxValues: component.max_values })}
			{...(component.min_values !== undefined && { minValues: component.min_values })}
			multiple={multiple}
			onValueChange={handleValueChange}
			options={options}
			placeholder={component.placeholder ?? 'Make a selection'}
			{...(component.required !== undefined && { required: component.required })}
		/>
	);
}

export type StringSelectProps = StringSelectBuilderOptions & SelectVisualProps;
export const StringSelect = defineSerializableComponent<StringSelectProps>({
	displayName: 'StringSelect',
	render: (props) => (
		<SelectView
			ariaDescribedBy={props['aria-describedby']}
			ariaLabel={props['aria-label']}
			ariaLabelledBy={props['aria-labelledby']}
			className={props.className}
			component={stringSelect(props as Parameters<typeof stringSelect>[0])}
			onChange={props.onChange}
			onComponentInteraction={props.onComponentInteraction}
			onValueChange={props.onValueChange}
		/>
	),
	serialize: (props) => stringSelect(props as Parameters<typeof stringSelect>[0]),
});

export type UserSelectProps = UserSelectBuilderOptions & SelectVisualProps;
export const UserSelect = defineSerializableComponent<UserSelectProps>({
	displayName: 'UserSelect',
	render: (props) => (
		<SelectView
			ariaDescribedBy={props['aria-describedby']}
			ariaLabel={props['aria-label']}
			ariaLabelledBy={props['aria-labelledby']}
			className={props.className}
			component={userSelect(props as Parameters<typeof userSelect>[0])}
			onChange={props.onChange}
			onComponentInteraction={props.onComponentInteraction}
			onValueChange={props.onValueChange}
		/>
	),
	serialize: (props) => userSelect(props as Parameters<typeof userSelect>[0]),
});

export type RoleSelectProps = RoleSelectBuilderOptions & SelectVisualProps;
export const RoleSelect = defineSerializableComponent<RoleSelectProps>({
	displayName: 'RoleSelect',
	render: (props) => (
		<SelectView
			ariaDescribedBy={props['aria-describedby']}
			ariaLabel={props['aria-label']}
			ariaLabelledBy={props['aria-labelledby']}
			className={props.className}
			component={roleSelect(props as Parameters<typeof roleSelect>[0])}
			onChange={props.onChange}
			onComponentInteraction={props.onComponentInteraction}
			onValueChange={props.onValueChange}
		/>
	),
	serialize: (props) => roleSelect(props as Parameters<typeof roleSelect>[0]),
});

export type MentionableSelectProps = MentionableSelectBuilderOptions & SelectVisualProps;
export const MentionableSelect = defineSerializableComponent<MentionableSelectProps>({
	displayName: 'MentionableSelect',
	render: (props) => (
		<SelectView
			ariaDescribedBy={props['aria-describedby']}
			ariaLabel={props['aria-label']}
			ariaLabelledBy={props['aria-labelledby']}
			className={props.className}
			component={mentionableSelect(props as Parameters<typeof mentionableSelect>[0])}
			onChange={props.onChange}
			onComponentInteraction={props.onComponentInteraction}
			onValueChange={props.onValueChange}
		/>
	),
	serialize: (props) => mentionableSelect(props as Parameters<typeof mentionableSelect>[0]),
});

export type ChannelSelectProps = ChannelSelectBuilderOptions & SelectVisualProps;
export const ChannelSelect = defineSerializableComponent<ChannelSelectProps>({
	displayName: 'ChannelSelect',
	render: (props) => (
		<SelectView
			ariaDescribedBy={props['aria-describedby']}
			ariaLabel={props['aria-label']}
			ariaLabelledBy={props['aria-labelledby']}
			className={props.className}
			component={channelSelect(props as Parameters<typeof channelSelect>[0])}
			onChange={props.onChange}
			onComponentInteraction={props.onComponentInteraction}
			onValueChange={props.onValueChange}
		/>
	),
	serialize: (props) => channelSelect(props as Parameters<typeof channelSelect>[0]),
});

interface AssociatedControlProps {
	'aria-labelledby'?: string;
	'aria-describedby'?: string;
	required?: boolean;
}

export interface LabelProps extends VisualProps {
	label: string;
	description?: string;
	id?: number;
	children: ReactNode;
}

function LabelView({ label: labelText, description, children, className }: LabelProps) {
	const generatedId = useId();
	const titleId = `${generatedId}-label`;
	const descriptionId = description === undefined ? undefined : `${generatedId}-description`;
	const isInlineCheckbox = isValidElement(children) && children.type === Checkbox;
	const isRequired =
		isValidElement<AssociatedControlProps>(children) && children.props.required === true;
	const associatedChild = isValidElement<AssociatedControlProps>(children)
		? cloneElement(children, {
				'aria-labelledby': titleId,
				...(descriptionId !== undefined && { 'aria-describedby': descriptionId }),
			})
		: children;

	if (isInlineCheckbox) {
		return (
			<div className={classes('zdc-label', 'zdc-label-inline-checkbox', className)}>
				{associatedChild}
				<div className="zdc-label-inline-text">
					<span className="zdc-label-title" id={titleId}>
						{labelText}
					</span>
					{description !== undefined && (
						<span className="zdc-label-description" id={descriptionId}>
							{description}
						</span>
					)}
				</div>
			</div>
		);
	}

	return (
		<div className={classes('zdc-label', className)}>
			<span className="zdc-label-title" id={titleId}>
				{labelText}
				{isRequired && (
					<span aria-hidden="true" className="zdc-label-required">
						*
					</span>
				)}
			</span>
			{description !== undefined && (
				<span className="zdc-label-description" id={descriptionId}>
					{description}
				</span>
			)}
			{associatedChild}
		</div>
	);
}

export const Label = defineSerializableComponent<LabelProps>({
	displayName: 'Label',
	render: (props) => <LabelView {...props} />,
	serialize: ({ label: labelText, description, id, children }, context, path) => {
		const serialized = context.serialize(children, `${path}.children`);
		const child = serialized[0];
		if (serialized.length !== 1 || child === undefined || !isLabelChild(child)) {
			throw serializationError(
				`${path}.children`,
				'Label requires exactly one supported modal input child',
			);
		}
		return label({
			label: labelText,
			component: child,
			...(id !== undefined && { id }),
			...(description !== undefined && { description }),
		});
	},
});

export type TextInputProps = TextInputBuilderOptions &
	VisualProps & {
		onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
	};

export const TextInput = defineSerializableComponent<TextInputProps>({
	displayName: 'TextInput',
	render: (props) => {
		const component = textInput(props);
		const common = {
			'aria-describedby': props['aria-describedby'],
			'aria-label':
				props['aria-label'] ??
				(props['aria-labelledby'] === undefined ? component.placeholder : undefined),
			'aria-labelledby': props['aria-labelledby'],
			className: classes('zdc-input', props.className),
			defaultValue: component.value,
			maxLength: component.max_length,
			minLength: component.min_length,
			placeholder: component.placeholder,
			required: component.required,
		};
		return component.style === 2 ? (
			<textarea {...common} onChange={props.onChange} />
		) : (
			<input {...common} onChange={props.onChange} type="text" />
		);
	},
	serialize: (props) => textInput(props),
});

export type FileUploadProps = FileUploadBuilderOptions &
	VisualProps & { onFilesChange?: (names: readonly string[]) => void };
export const FileUpload = defineSerializableComponent<FileUploadProps>({
	displayName: 'FileUpload',
	render: (props) => {
		const component = fileUpload(props);
		return (
			<FileUploadControl
				onFilesChange={props.onFilesChange}
				accept={component.file_types?.join(',')}
				ariaDescribedBy={props['aria-describedby']}
				ariaLabel={props['aria-label']}
				ariaLabelledBy={props['aria-labelledby']}
				className={props.className}
				maxValues={component.max_values}
				multiple={(component.max_values ?? 1) > 1}
				required={component.required}
			/>
		);
	},
	serialize: (props) => fileUpload(props),
});

function ChoiceGroup({
	onChange,
	legend,
	hideLegend,
	name,
	options,
	multiple,
	className,
	ariaLabelledBy,
	ariaDescribedBy,
}: {
	onChange: ChangeEventHandler<HTMLInputElement> | undefined;
	legend: string;
	hideLegend: boolean;
	name: string;
	options: ReadonlyArray<ChoiceOption>;
	multiple: boolean;
	className: string | undefined;
	ariaLabelledBy: string | undefined;
	ariaDescribedBy: string | undefined;
}) {
	const instanceId = useId();
	const scopedName = multiple ? name : `${name}-${instanceId}`;
	return (
		<fieldset
			aria-describedby={ariaDescribedBy}
			aria-labelledby={ariaLabelledBy}
			className={classes(
				'zdc-choice-group',
				multiple ? 'zdc-checkbox-group' : 'zdc-radio-group',
				className,
			)}
		>
			<legend className={hideLegend ? 'zdc-sr-only' : undefined}>{legend}</legend>
			{options.map((option) => (
				<label className="zdc-choice" key={option.value}>
					<input
						className={multiple ? 'zdc-choice-checkbox' : 'zdc-choice-radio'}
						defaultChecked={option.default}
						onChange={onChange}
						name={scopedName}
						type={multiple ? 'checkbox' : 'radio'}
						value={option.value}
					/>
					<span className="zdc-choice-text">
						<strong>{option.label}</strong>
						{option.description !== undefined && <small>{option.description}</small>}
					</span>
				</label>
			))}
		</fieldset>
	);
}

export type RadioGroupProps = RadioGroupBuilderOptions &
	VisualProps & { legend?: string; onChange?: ChangeEventHandler<HTMLInputElement> };
export const RadioGroup = defineSerializableComponent<RadioGroupProps>({
	displayName: 'RadioGroup',
	render: (props) => {
		const component = radioGroup(props);
		return (
			<ChoiceGroup
				onChange={props.onChange}
				ariaDescribedBy={props['aria-describedby']}
				ariaLabelledBy={props['aria-labelledby']}
				className={props.className}
				hideLegend={props.legend === undefined && props['aria-labelledby'] !== undefined}
				legend={props.legend ?? props['aria-label'] ?? 'Choose one'}
				multiple={false}
				name={component.custom_id}
				options={component.options}
			/>
		);
	},
	serialize: (props) => radioGroup(props),
});

export type CheckboxGroupProps = CheckboxGroupBuilderOptions &
	VisualProps & { legend?: string; onChange?: ChangeEventHandler<HTMLInputElement> };
export const CheckboxGroup = defineSerializableComponent<CheckboxGroupProps>({
	displayName: 'CheckboxGroup',
	render: (props) => {
		const component = checkboxGroup(props);
		return (
			<ChoiceGroup
				onChange={props.onChange}
				ariaDescribedBy={props['aria-describedby']}
				ariaLabelledBy={props['aria-labelledby']}
				className={props.className}
				hideLegend={props.legend === undefined && props['aria-labelledby'] !== undefined}
				legend={props.legend ?? props['aria-label'] ?? 'Choose options'}
				multiple
				name={component.custom_id}
				options={component.options}
			/>
		);
	},
	serialize: (props) => checkboxGroup(props),
});

export type CheckboxProps = CheckboxBuilderOptions &
	VisualProps & { label?: ReactNode; onChange?: ChangeEventHandler<HTMLInputElement> };
export const Checkbox = defineSerializableComponent<CheckboxProps>({
	displayName: 'Checkbox',
	render: (props) => {
		const component = checkbox(props);
		const hideFallbackLabel = props.label === undefined && props['aria-labelledby'] !== undefined;
		return (
			<label className={classes('zdc-checkbox', props.className)}>
				<input
					aria-describedby={props['aria-describedby']}
					aria-label={props['aria-label']}
					aria-labelledby={props['aria-labelledby']}
					defaultChecked={component.default}
					onChange={props.onChange}
					type="checkbox"
				/>
				<span className={hideFallbackLabel ? 'zdc-sr-only' : undefined}>
					{props.label ?? component.custom_id}
				</span>
			</label>
		);
	},
	serialize: (props) => checkbox(props),
});

export type ColorPickerProps = ColorPickerBuilderOptions &
	VisualProps & {
		onChange?: ChangeEventHandler<HTMLInputElement>;
		onValueChange?: (color: number | null) => void;
	};

export const ColorPicker = defineSerializableComponent<ColorPickerProps>({
	displayName: 'ColorPicker',
	render: (props) => {
		const component = colorPicker(props);
		return (
			<ColorPickerControl
				onValueChange={props.onValueChange}
				ariaDescribedBy={props['aria-describedby']}
				ariaLabel={props['aria-label']}
				ariaLabelledBy={props['aria-labelledby']}
				className={props.className}
				customId={component.custom_id}
				defaultColor={component.default}
				onChange={props.onChange}
				required={component.required}
			/>
		);
	},
	serialize: (props) => colorPicker(props),
});

export type { ThumbnailComponent };
