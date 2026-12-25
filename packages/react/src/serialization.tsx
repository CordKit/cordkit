import {
	type ActionRowChild,
	assertValidMessageComponents,
	assertValidModalComponents,
	type CollapsibleItem,
	ComponentType,
	type LabelChild,
	type MenuActionItemComponent,
	type MessageComponent,
	type ModalComponent,
	type OverflowMenuGroup,
	type ThumbnailComponent,
} from '@cordkit/core';
import { Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

const SERIALIZER_DEFINITION = Symbol('@cordkit/react/serializer-definition');

export const SerializationErrorCode = {
	AsyncNode: 'ASYNC_NODE',
	InvalidChild: 'INVALID_CHILD',
	InvalidText: 'INVALID_TEXT',
	UnsupportedElement: 'UNSUPPORTED_ELEMENT',
} as const;

export type SerializationErrorCode =
	(typeof SerializationErrorCode)[keyof typeof SerializationErrorCode];

export class ComponentSerializationError extends Error {
	readonly code: SerializationErrorCode;
	readonly path: string;

	constructor(code: SerializationErrorCode, path: string, message: string) {
		super(`${message} at ${path}`);
		this.name = 'ComponentSerializationError';
		this.code = code;
		this.path = path;
	}
}

export interface RenderToComponentsOptions {
	/** Disable core validation only when deliberately constructing an incomplete payload. */
	validate?: boolean;
}

export interface SerializedCollapsibleItem {
	readonly __kind: 'collapsible_item';
	readonly item: CollapsibleItem;
}

export interface SerializedOverflowMenuGroup {
	readonly __kind: 'overflow_menu_group';
	readonly group: OverflowMenuGroup;
}

export type SerializableComponentValue =
	| MessageComponent
	| ActionRowChild
	| ThumbnailComponent
	| MenuActionItemComponent
	| ModalComponent
	| LabelChild;

export type SerializableValue =
	SerializableComponentValue | SerializedCollapsibleItem | SerializedOverflowMenuGroup;

export function isSerializableComponentValue(
	value: SerializableValue,
): value is SerializableComponentValue {
	return 'type' in value;
}

export function isSerializedCollapsibleItem(
	value: SerializableValue,
): value is SerializedCollapsibleItem {
	return '__kind' in value && value.__kind === 'collapsible_item';
}

export function isSerializedOverflowMenuGroup(
	value: SerializableValue,
): value is SerializedOverflowMenuGroup {
	return '__kind' in value && value.__kind === 'overflow_menu_group';
}

interface SerializationContext {
	serialize(children: ReactNode, path: string): ReadonlyArray<SerializableValue>;
	text(children: ReactNode, path: string): string;
}

interface ComponentDefinition<Props> {
	readonly displayName: string;
	readonly render: (props: Props) => ReactNode;
	readonly serialize: (
		props: Props,
		context: SerializationContext,
		path: string,
	) => SerializableValue;
}

interface ErasedComponentDefinition {
	readonly displayName: string;
	readonly serialize: (
		props: unknown,
		context: SerializationContext,
		path: string,
	) => SerializableValue;
}

const componentDefinitions = new Map<unknown, ErasedComponentDefinition>();

export function defineSerializableComponent<Props>(
	definition: ComponentDefinition<Props>,
): (props: Props) => ReactNode {
	const component = (props: Props): ReactNode => definition.render(props);
	Object.defineProperty(component, 'displayName', { value: definition.displayName });
	const erasedDefinition = {
		displayName: definition.displayName,
		serialize: (props: unknown, context: SerializationContext, path: string) =>
			definition.serialize(props as Props, context, path),
	} satisfies ErasedComponentDefinition;
	Object.defineProperty(component, SERIALIZER_DEFINITION, { value: erasedDefinition });
	componentDefinitions.set(component, erasedDefinition);
	return component;
}

function isRecord(value: unknown): value is Record<PropertyKey, unknown> {
	return typeof value === 'object' && value !== null;
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
	if (!isRecord(value) && typeof value !== 'function') return false;
	return typeof Reflect.get(value, 'then') === 'function';
}

function isIterable(value: unknown): value is Iterable<unknown> {
	if (!isRecord(value)) return false;
	return typeof Reflect.get(value, Symbol.iterator) === 'function';
}

function readDefinition(type: unknown): ErasedComponentDefinition | undefined {
	const definition = componentDefinitions.get(type);
	if (definition === undefined) return undefined;
	if ((typeof type !== 'function' && !isRecord(type)) || type === null) return undefined;
	return Reflect.get(type, SERIALIZER_DEFINITION) === definition ? definition : undefined;
}

function elementChildren(element: ReactElement<unknown>, path: string): unknown {
	if (!isRecord(element.props)) {
		throw new ComponentSerializationError(
			SerializationErrorCode.InvalidChild,
			path,
			'React element props must be a record',
		);
	}
	return element.props.children;
}

function serializeNode(node: unknown, path: string): ReadonlyArray<SerializableValue> {
	if (node === null || node === undefined || typeof node === 'boolean') return [];
	if (isThenable(node)) {
		throw new ComponentSerializationError(
			SerializationErrorCode.AsyncNode,
			path,
			'Async React values cannot be serialized',
		);
	}
	if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
		throw new ComponentSerializationError(
			SerializationErrorCode.InvalidText,
			path,
			'Text is only valid inside TextDisplay',
		);
	}
	if (isValidElement(node)) {
		if (node.type === Fragment)
			return serializeNode(elementChildren(node, path), `${path}.children`);
		const definition = readDefinition(node.type);
		if (definition === undefined) {
			const elementName = typeof node.type === 'string' ? `<${node.type}>` : 'custom component';
			throw new ComponentSerializationError(
				SerializationErrorCode.UnsupportedElement,
				path,
				`Unsupported ${elementName}; renderToComponents never executes arbitrary components`,
			);
		}
		return [definition.serialize(node.props, serializationContext, path)];
	}
	if (Array.isArray(node)) {
		return node.flatMap((child, index) => serializeNode(child, `${path}[${index}]`));
	}
	if (isIterable(node)) {
		const values: SerializableValue[] = [];
		let index = 0;
		for (const child of node) {
			values.push(...serializeNode(child, `${path}[${index}]`));
			index += 1;
		}
		return values;
	}
	throw new ComponentSerializationError(
		SerializationErrorCode.InvalidChild,
		path,
		'Unsupported React child value',
	);
}

function serializeText(node: unknown, path: string): string {
	if (node === null || node === undefined || typeof node === 'boolean') return '';
	if (isThenable(node)) {
		throw new ComponentSerializationError(
			SerializationErrorCode.AsyncNode,
			path,
			'Async React values cannot be serialized',
		);
	}
	if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
		return String(node);
	}
	if (isValidElement(node) && node.type === Fragment) {
		return serializeText(elementChildren(node, path), `${path}.children`);
	}
	if (Array.isArray(node)) {
		return node.map((child, index) => serializeText(child, `${path}[${index}]`)).join('');
	}
	if (isIterable(node)) {
		const text: string[] = [];
		let index = 0;
		for (const child of node) {
			text.push(serializeText(child, `${path}[${index}]`));
			index += 1;
		}
		return text.join('');
	}
	throw new ComponentSerializationError(
		SerializationErrorCode.InvalidText,
		path,
		'TextDisplay children may contain only text, numbers, fragments, and arrays',
	);
}

const serializationContext: SerializationContext = {
	serialize: serializeNode,
	text: serializeText,
};

function isMessageComponent(value: SerializableValue): value is MessageComponent {
	if (!isSerializableComponentValue(value)) return false;
	return (
		value.type === ComponentType.ActionRow ||
		value.type === ComponentType.Collapsible ||
		value.type === ComponentType.Section ||
		value.type === ComponentType.TextDisplay ||
		value.type === ComponentType.MediaGallery ||
		value.type === ComponentType.File ||
		value.type === ComponentType.Separator ||
		value.type === ComponentType.Container
	);
}

function isModalComponent(value: SerializableValue): value is ModalComponent {
	if (!isSerializableComponentValue(value)) return false;
	return value.type === ComponentType.Label || value.type === ComponentType.TextDisplay;
}

export function renderToComponents(
	node: ReactNode,
	options: RenderToComponentsOptions = {},
): ReadonlyArray<MessageComponent> {
	const serialized = serializeNode(node, 'root');
	const components: MessageComponent[] = [];
	for (const [index, component] of serialized.entries()) {
		if (!isMessageComponent(component)) {
			throw new ComponentSerializationError(
				SerializationErrorCode.InvalidChild,
				`root[${index}]`,
				'Buttons, overflow menus, selects, thumbnails, and modal inputs must be nested in a supported parent',
			);
		}
		components.push(component);
	}
	if (options.validate !== false) assertValidMessageComponents(components);
	return components;
}

export function renderToModalComponents(
	node: ReactNode,
	options: RenderToComponentsOptions = {},
): ReadonlyArray<ModalComponent> {
	const serialized = serializeNode(node, 'root');
	const components: ModalComponent[] = [];
	for (const [index, component] of serialized.entries()) {
		if (!isModalComponent(component)) {
			throw new ComponentSerializationError(
				SerializationErrorCode.InvalidChild,
				`root[${index}]`,
				'Modal roots may contain only Label and TextDisplay components',
			);
		}
		components.push(component);
	}
	if (options.validate !== false) assertValidModalComponents(components);
	return components;
}

export type { SerializationContext };
