import {
	ButtonStyle,
	COMPONENT_EMBED_MAX_BYTES,
	ComponentType,
	SeparatorSpacing,
	ThumbnailSize,
} from '../constants';
import type {
	ActionRowChild,
	ActionRowComponent,
	CollapsibleComponent,
	ComponentEmbedPayload,
	ContainerComponent,
	FileComponent,
	MediaGalleryComponent,
	MessageComponent,
	SectionComponent,
	SeparatorComponent,
	TextDisplayComponent,
	ThumbnailComponent,
} from '../types';
import { validateButton, validateOverflowMenu, validateSelect } from './components';
import {
	addIssue,
	createValidationState,
	type ValidationState,
	validateArrayLength,
	validateIntegerRange,
	validateMedia,
	validateStringLength,
	visitComponentBase,
} from './shared';
import { ValidationIssueCode, type ValidationResult } from './types';

export interface ValidateMessageComponentsOptions {
	/**
	 * Whether the message uses `MessageFlags.IsComponentsV2` (`1 << 15`).
	 * Set to `false` to validate classic messages (max 5 Action Rows containing only buttons or selects).
	 * @default true
	 */
	componentsV2?: boolean;
}

export function validateMessageComponents(
	components: ReadonlyArray<MessageComponent>,
	options?: ValidateMessageComponentsOptions,
): ValidationResult {
	const componentsV2 = options?.componentsV2 ?? true;
	const state = createValidationState();
	if (!componentsV2 && components.length > 5) {
		addIssue(
			state,
			ValidationIssueCode.InvalidArrayLength,
			'components',
			`Classic messages allow at most 5 Action Rows; received ${components.length}.`,
		);
	}
	for (const [index, component] of components.entries()) {
		const path = `components[${index}]`;
		if (!componentsV2) {
			visitComponentBase(component, path, state);
			if (component.type !== ComponentType.ActionRow) {
				invalidParent(
					path,
					state,
					'Only Action Rows are allowed at the top level of classic messages (set flags: 32768 for Components V2).',
				);
			} else {
				validateActionRow(component, path, state, false);
			}
			continue;
		}
		visitMessageComponent(component, path, state, 'message');
	}
	if (state.componentCount > 40) {
		addIssue(
			state,
			ValidationIssueCode.ComponentCountExceeded,
			'components',
			`Messages allow at most 40 total components; received ${state.componentCount}.`,
		);
	}
	if (state.textDisplayLength > 4_000) {
		addIssue(
			state,
			ValidationIssueCode.TextLengthExceeded,
			'components',
			`Total TextDisplay content across a message cannot exceed 4,000 characters; received ${state.textDisplayLength}.`,
		);
	}
	return state.issues.length === 0 ? { success: true } : { success: false, issues: state.issues };
}

export function validateComponentEmbed(payload: ComponentEmbedPayload): ValidationResult {
	const state = createValidationState();
	const container = payload.component;
	visitComponentBase(container, 'component', state);
	if (container.type !== ComponentType.Container) {
		invalidParent('component', state, 'Component embeds require a single top-level Container.');
		return { success: false, issues: state.issues };
	}
	if (container.components.length === 0) {
		addIssue(
			state,
			ValidationIssueCode.InvalidArrayLength,
			'component.components',
			'Component embed Containers must contain at least one component.',
		);
	}
	if (container.accent_color !== undefined && container.accent_color !== null) {
		validateIntegerRange(container.accent_color, 0, 0xffffff, 'component.accent_color', state);
	}
	for (const [index, child] of container.components.entries()) {
		const childPath = `component.components[${index}]`;
		visitComponentBase(child, childPath, state);
		switch (child.type) {
			case ComponentType.ActionRow: {
				validateArrayLength(child.components.length, 1, 5, `${childPath}.components`, state);
				for (const [btnIndex, btn] of child.components.entries()) {
					const btnPath = `${childPath}.components[${btnIndex}]`;
					visitComponentBase(btn, btnPath, state);
					if (btn.type !== ComponentType.Button || btn.style !== ButtonStyle.Link) {
						invalidParent(
							btnPath,
							state,
							'Component embed Action Rows may contain only Link buttons.',
						);
					} else {
						validateButton(btn, btnPath, state);
					}
				}
				break;
			}
			case ComponentType.Section: {
				validateArrayLength(child.components.length, 1, 3, `${childPath}.components`, state);
				for (const [textIndex, textChild] of child.components.entries()) {
					const textPath = `${childPath}.components[${textIndex}]`;
					visitComponentBase(textChild, textPath, state);
					if (textChild.type !== ComponentType.TextDisplay) {
						invalidParent(textPath, state, 'Sections may contain only Text Display children.');
					} else {
						validateTextDisplay(textChild, textPath, state);
					}
				}
				const accessoryPath = `${childPath}.accessory`;
				visitComponentBase(child.accessory, accessoryPath, state);
				if (child.accessory.type === ComponentType.Thumbnail) {
					validateThumbnail(child.accessory, accessoryPath, state);
				} else if (
					child.accessory.type === ComponentType.Button &&
					child.accessory.style === ButtonStyle.Link
				) {
					validateButton(child.accessory, accessoryPath, state);
				} else {
					invalidParent(
						accessoryPath,
						state,
						'Component embed Section accessories must be a Link button or Thumbnail.',
					);
				}
				break;
			}
			case ComponentType.TextDisplay:
				validateTextDisplay(child, childPath, state);
				break;
			case ComponentType.MediaGallery:
				validateGallery(child, childPath, state);
				break;
			case ComponentType.Separator:
				validateSeparator(child, childPath, state);
				break;
			default:
				invalidParent(
					childPath,
					state,
					'Unsupported component inside a Component embed Container.',
				);
		}
	}
	if (state.componentCount > 40) {
		addIssue(
			state,
			ValidationIssueCode.ComponentCountExceeded,
			'component',
			`Component embeds allow at most 40 total components; received ${state.componentCount}.`,
		);
	}
	if (state.textDisplayLength > 4_000) {
		addIssue(
			state,
			ValidationIssueCode.TextLengthExceeded,
			'component',
			`Total TextDisplay content across a component embed cannot exceed 4,000 characters; received ${state.textDisplayLength}.`,
		);
	}
	const payloadBytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
	if (payloadBytes > COMPONENT_EMBED_MAX_BYTES) {
		addIssue(
			state,
			ValidationIssueCode.PayloadSizeExceeded,
			'component',
			`Component embed JSON payload cannot exceed ${COMPONENT_EMBED_MAX_BYTES.toLocaleString('en-US')} bytes; received ${payloadBytes.toLocaleString('en-US')} bytes.`,
		);
	}
	return state.issues.length === 0 ? { success: true } : { success: false, issues: state.issues };
}

type ParentContext = 'message' | 'container' | 'collapsible_item';

function visitMessageComponent(
	component: MessageComponent,
	path: string,
	state: ValidationState,
	parent: ParentContext,
): void {
	visitComponentBase(component, path, state);
	if (parent !== 'message' && component.type === ComponentType.Container) {
		invalidParent(path, state, 'Containers can only appear at the top level of a message.');
	}
	if (parent === 'collapsible_item' && component.type === ComponentType.Collapsible) {
		invalidParent(path, state, 'Collapsible items cannot contain another Collapsible.');
	}
	switch (component.type) {
		case ComponentType.ActionRow:
			validateActionRow(component, path, state);
			break;
		case ComponentType.Collapsible:
			validateCollapsible(component, path, state);
			break;
		case ComponentType.Section:
			validateSection(component, path, state);
			break;
		case ComponentType.TextDisplay:
			validateTextDisplay(component, path, state);
			break;
		case ComponentType.MediaGallery:
			validateGallery(component, path, state);
			break;
		case ComponentType.File:
			validateFile(component, path, state);
			break;
		case ComponentType.Separator:
			validateSeparator(component, path, state);
			break;
		case ComponentType.Container:
			validateContainer(component, path, state);
			break;
		default:
			addIssue(
				state,
				ValidationIssueCode.InvalidComponentType,
				`${path}.type`,
				'Unsupported message component type.',
			);
	}
}

function isActionRowButtonLike(component: ActionRowChild): boolean {
	return component.type === ComponentType.Button || component.type === ComponentType.OverflowMenu;
}

function validateActionRow(
	component: ActionRowComponent,
	path: string,
	state: ValidationState,
	componentsV2 = true,
): void {
	validateArrayLength(component.components.length, 1, 5, `${path}.components`, state);
	const first = component.components[0];
	if (first === undefined) return;
	const containsButtonLike = isActionRowButtonLike(first);
	if (!containsButtonLike && component.components.length !== 1) {
		addIssue(
			state,
			ValidationIssueCode.InvalidArrayLength,
			`${path}.components`,
			'An Action Row containing a select must contain exactly one component.',
		);
	}
	for (const [index, child] of component.components.entries()) {
		const childPath = `${path}.components[${index}]`;
		visitComponentBase(child, childPath, state);
		const childIsButtonLike = isActionRowButtonLike(child);
		if (containsButtonLike !== childIsButtonLike) {
			invalidParent(
				childPath,
				state,
				'Buttons/overflow menus and selects cannot be mixed in one Action Row.',
			);
		}
		validateActionRowChild(child, childPath, state, componentsV2);
	}
}

function validateActionRowChild(
	component: ActionRowChild,
	path: string,
	state: ValidationState,
	componentsV2 = true,
): void {
	if (component.type === ComponentType.Button) validateButton(component, path, state);
	else if (component.type === ComponentType.OverflowMenu) {
		if (!componentsV2) {
			invalidParent(path, state, 'OverflowMenu requires Components V2 (flags: 32768).');
		} else {
			validateOverflowMenu(component, path, state);
		}
	} else if ([3, 5, 6, 7, 8].includes(component.type))
		validateSelect(component, path, state, 'message');
	else
		invalidParent(
			path,
			state,
			componentsV2
				? 'Only buttons, overflow menus, or message selects are allowed in an Action Row.'
				: 'Only buttons or message selects are allowed in a classic Action Row.',
		);
}

function validateSection(component: SectionComponent, path: string, state: ValidationState): void {
	validateArrayLength(component.components.length, 1, 3, `${path}.components`, state);
	for (const [index, child] of component.components.entries()) {
		const childPath = `${path}.components[${index}]`;
		visitComponentBase(child, childPath, state);
		if (child.type !== ComponentType.TextDisplay) {
			invalidParent(childPath, state, 'Sections may contain only Text Display children.');
		} else validateTextDisplay(child, childPath, state);
	}
	const accessoryPath = `${path}.accessory`;
	visitComponentBase(component.accessory, accessoryPath, state);
	if (component.accessory.type === ComponentType.Button) {
		validateButton(component.accessory, accessoryPath, state);
	} else if (component.accessory.type === ComponentType.Thumbnail) {
		validateThumbnail(component.accessory, accessoryPath, state);
	} else if (component.accessory.type === ComponentType.OverflowMenu) {
		validateOverflowMenu(component.accessory, accessoryPath, state);
	} else {
		invalidParent(
			accessoryPath,
			state,
			'Section accessories must be a Button, Thumbnail, or OverflowMenu.',
		);
	}
}

function validateTextDisplay(
	component: TextDisplayComponent,
	path: string,
	state: ValidationState,
): void {
	validateStringLength(component.content, 1, 4_000, `${path}.content`, state);
	state.textDisplayLength += component.content.length;
}

const VALID_THUMBNAIL_SIZES: ReadonlySet<number> = new Set([
	ThumbnailSize.LargeResponsive,
	ThumbnailSize.Large,
	ThumbnailSize.MediumResponsive,
	ThumbnailSize.Medium,
	ThumbnailSize.Small,
]);

function validateThumbnail(
	component: ThumbnailComponent,
	path: string,
	state: ValidationState,
): void {
	validateMedia(component.media, `${path}.media`, state);
	if (component.description !== undefined && component.description !== null) {
		validateStringLength(component.description, 1, 1_024, `${path}.description`, state);
	}
	if (component.size !== undefined && !VALID_THUMBNAIL_SIZES.has(component.size)) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			`${path}.size`,
			'Thumbnail size must be a valid ThumbnailSize value (0-4).',
		);
	}
}

function validateGallery(
	component: MediaGalleryComponent,
	path: string,
	state: ValidationState,
): void {
	validateArrayLength(component.items.length, 1, 10, `${path}.items`, state);
	for (const [index, item] of component.items.entries()) {
		const itemPath = `${path}.items[${index}]`;
		validateMedia(item.media, `${itemPath}.media`, state);
		if (item.description !== undefined && item.description !== null) {
			validateStringLength(item.description, 1, 1_024, `${itemPath}.description`, state);
		}
	}
}

function validateFile(component: FileComponent, path: string, state: ValidationState): void {
	validateMedia(component.file, `${path}.file`, state, true);
	if (component.size !== undefined) {
		validateIntegerRange(component.size, 0, Number.MAX_SAFE_INTEGER, `${path}.size`, state);
	}
}

function validateSeparator(
	component: SeparatorComponent,
	path: string,
	state: ValidationState,
): void {
	if (
		component.spacing !== undefined &&
		component.spacing !== SeparatorSpacing.Small &&
		component.spacing !== SeparatorSpacing.Large
	) {
		addIssue(
			state,
			ValidationIssueCode.InvalidValue,
			`${path}.spacing`,
			'Separator spacing must be Small (1) or Large (2).',
		);
	}
}

function validateCollapsible(
	component: CollapsibleComponent,
	path: string,
	state: ValidationState,
): void {
	validateArrayLength(component.items.length, 1, 10, `${path}.items`, state);
	for (const [itemIndex, item] of component.items.entries()) {
		const itemPath = `${path}.items[${itemIndex}]`;
		validateStringLength(item.label, 1, 100, `${itemPath}.label`, state);
		if (item.description !== undefined) {
			validateStringLength(item.description, 1, 100, `${itemPath}.description`, state);
		}
		validateArrayLength(item.components.length, 1, 39, `${itemPath}.components`, state);
		for (const [childIndex, child] of item.components.entries()) {
			visitMessageComponent(
				child,
				`${itemPath}.components[${childIndex}]`,
				state,
				'collapsible_item',
			);
		}
	}
}

function validateContainer(
	component: ContainerComponent,
	path: string,
	state: ValidationState,
): void {
	if (component.components.length === 0) {
		addIssue(
			state,
			ValidationIssueCode.InvalidArrayLength,
			`${path}.components`,
			'Containers must contain at least one component.',
		);
	}
	if (component.accent_color !== undefined && component.accent_color !== null) {
		validateIntegerRange(component.accent_color, 0, 0xffffff, `${path}.accent_color`, state);
	}
	for (const [index, child] of component.components.entries()) {
		visitMessageComponent(child, `${path}.components[${index}]`, state, 'container');
	}
}

function invalidParent(path: string, state: ValidationState, message: string): void {
	addIssue(state, ValidationIssueCode.InvalidParent, path, message);
}
