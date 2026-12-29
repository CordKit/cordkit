import {
	ButtonStyle,
	ComponentType,
	MenuActionItemStyle,
	type MessageComponent,
	type ModalComponent,
	validateMessageComponents,
	validateModalComponents,
} from '@cordkit/core';

export type Row = Record<string, unknown>;
export type Path = (string | number)[];
export type DropPosition = 'before' | 'inside' | 'after';

export interface TreeNode {
	path: Path;
	item: Row;
	name: string;
	label: string;
	preview: string;
	depth: number;
	movable: boolean;
	container: boolean;
	badge: string;
}

export interface ActionCheck {
	ok: boolean;
	reason?: string;
}

export interface MovePlan {
	ok: boolean;
	reason?: string;
	next?: Row;
	nextPath?: Path;
	note?: string;
}

export interface AddOption {
	key: string;
	label: string;
	enabled: boolean;
	reason?: string;
	targetPath: Path;
	create: () => unknown;
}

export function record(x: unknown): x is Row {
	return !!x && typeof x === 'object' && !Array.isArray(x);
}
export function list(x: unknown): x is unknown[] {
	return Array.isArray(x);
}
export function equalPath(a: Path, b: Path): boolean {
	return a.length === b.length && a.every((k, i) => k === b[i]);
}
export function isAncestorPath(ancestor: Path, descendant: Path): boolean {
	return ancestor.length <= descendant.length && ancestor.every((k, i) => k === descendant[i]);
}
export function get(root: unknown, path: Path): unknown {
	let item = root;
	for (const key of path) {
		if (typeof key === 'number' && list(item)) item = item[key];
		else if (typeof key === 'string' && record(item) && Object.hasOwn(item, key)) item = item[key];
		else return;
	}
	return item;
}
export function update(root: Row, path: Path, value: unknown): Row {
	const copy = structuredClone(root);
	const parent = get(copy, path.slice(0, -1)),
		key = path.at(-1);
	if (typeof key === 'number' && list(parent)) parent[key] = value;
	if (typeof key === 'string' && record(parent)) parent[key] = value;
	return copy;
}

const SELECT_TYPES = new Set<number>([
	ComponentType.StringSelect,
	ComponentType.UserSelect,
	ComponentType.RoleSelect,
	ComponentType.MentionableSelect,
	ComponentType.ChannelSelect,
]);

const MESSAGE_COMPONENT_TYPES = new Set<number>([
	ComponentType.ActionRow,
	ComponentType.Section,
	ComponentType.TextDisplay,
	ComponentType.MediaGallery,
	ComponentType.File,
	ComponentType.Separator,
	ComponentType.Container,
	ComponentType.Collapsible,
]);

export function isModalDoc(doc: Row): boolean {
	return 'custom_id' in doc && 'title' in doc;
}

export function isClassicDoc(doc: Row): boolean {
	return !isModalDoc(doc) && doc.flags !== 32768;
}

function isActionRowButtonLike(item: Row): boolean {
	return item.type === ComponentType.Button || item.type === ComponentType.OverflowMenu;
}

function isSelectComponent(item: Row): boolean {
	return typeof item.type === 'number' && SELECT_TYPES.has(item.type);
}

export function countComponents(value: unknown): number {
	if (list(value)) return value.reduce<number>((sum, entry) => sum + countComponents(entry), 0);
	if (!record(value)) return 0;
	let total = typeof value.type === 'number' ? 1 : 0;
	for (const key of ['components', 'items', 'groups', 'accessory', 'component']) {
		if (key in value) total += countComponents(value[key]);
	}
	return total;
}

function summarizeText(raw: unknown, max = 28): string {
	if (typeof raw !== 'string') return '';
	const clean = raw
		.replace(/^#+\s*/gm, '')
		.replace(/[*_`~]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function describeNode(
	item: Row,
	path: Path,
): {
	name: string;
	label: string;
	preview: string;
	badge: string;
	container: boolean;
} {
	const typeName = Object.entries(ComponentType).find(([, v]) => v === item.type)?.[0];
	const parentKey = path.at(-2);
	if (typeName) {
		switch (item.type) {
			case ComponentType.Container:
				return {
					name: typeName,
					label: 'Container',
					preview: list(item.components) ? `${item.components.length} items` : '',
					badge: 'CNT',
					container: true,
				};
			case ComponentType.TextDisplay:
				return {
					name: typeName,
					label: 'TextDisplay',
					preview: summarizeText(item.content),
					badge: 'TXT',
					container: false,
				};
			case ComponentType.ActionRow: {
				const count = list(item.components) ? item.components.length : 0;
				const first =
					list(item.components) && record(item.components[0]) ? item.components[0] : undefined;
				const kind = first && isSelectComponent(first) ? 'select' : count === 1 ? 'item' : 'items';
				return {
					name: typeName,
					label: 'ActionRow',
					preview: `${count} ${kind}`,
					badge: 'ROW',
					container: true,
				};
			}
			case ComponentType.Button: {
				const isLink = item.style === ButtonStyle.Link;
				const isPremium = item.style === ButtonStyle.Premium;
				return {
					name: typeName,
					label: isLink ? 'URL Button' : isPremium ? 'Premium Button' : 'Button',
					preview: isLink
						? summarizeText(item.label || item.url)
						: isPremium
							? summarizeText(item.sku_id)
							: summarizeText(item.label),
					badge: isLink ? 'URL' : isPremium ? 'SKU' : 'BTN',
					container: false,
				};
			}
			case ComponentType.Section:
				return {
					name: typeName,
					label: 'Section',
					preview: list(item.components) ? `${item.components.length} text` : '',
					badge: 'SEC',
					container: true,
				};
			case ComponentType.Thumbnail:
				return {
					name: typeName,
					label: 'Thumbnail',
					preview: summarizeText(item.description || get(item, ['media', 'url'])),
					badge: 'IMG',
					container: false,
				};
			case ComponentType.MediaGallery:
				return {
					name: typeName,
					label: 'MediaGallery',
					preview: list(item.items) ? `${item.items.length} media` : '',
					badge: 'GAL',
					container: true,
				};
			case ComponentType.File:
				return {
					name: typeName,
					label: 'File',
					preview: summarizeText(item.name || get(item, ['file', 'url'])),
					badge: 'FIL',
					container: false,
				};
			case ComponentType.Separator:
				return {
					name: typeName,
					label: 'Separator',
					preview: item.divider === false ? 'Spacer' : item.spacing === 2 ? 'Large' : 'Small',
					badge: 'SEP',
					container: false,
				};
			case ComponentType.Collapsible:
				return {
					name: typeName,
					label: 'Collapsible',
					preview: list(item.items) ? `${item.items.length} sections` : '',
					badge: 'COL',
					container: true,
				};
			case ComponentType.OverflowMenu:
				return {
					name: typeName,
					label: 'OverflowMenu',
					preview: list(item.groups) ? `${item.groups.length} groups` : '',
					badge: 'OVF',
					container: true,
				};
			case ComponentType.MenuActionItem:
				return {
					name: typeName,
					label: item.style === MenuActionItemStyle.Link ? 'Menu Link' : 'Menu Action',
					preview: summarizeText(item.label),
					badge: item.style === MenuActionItemStyle.Link ? 'URL' : 'ACT',
					container: false,
				};
			case ComponentType.Label:
				return {
					name: typeName,
					label: 'Label',
					preview: summarizeText(item.label),
					badge: 'LBL',
					container: false,
				};
			default:
				return {
					name: typeName,
					label: typeName,
					preview: summarizeText(item.placeholder || item.label || item.custom_id),
					badge: typeName.slice(0, 3).toUpperCase(),
					container: false,
				};
		}
	}
	if (parentKey === 'embeds') {
		return {
			name: 'embeds',
			label: 'Embed',
			preview: summarizeText(item.title || item.description),
			badge: 'EMB',
			container: true,
		};
	}
	if (parentKey === 'items' && list(item.components)) {
		return {
			name: 'CollapsibleItem',
			label: 'Collapsible Item',
			preview: summarizeText(item.label),
			badge: 'ITM',
			container: true,
		};
	}
	if (parentKey === 'items' && record(item.media)) {
		return {
			name: 'GalleryItem',
			label: 'Gallery Item',
			preview: summarizeText(item.description || item.media.url),
			badge: 'PIC',
			container: false,
		};
	}
	if (parentKey === 'groups') {
		return {
			name: 'OverflowGroup',
			label: 'Menu Group',
			preview:
				summarizeText(item.label) ||
				`${list(item.components) ? item.components.length : 0} actions`,
			badge: 'GRP',
			container: true,
		};
	}
	if (parentKey === 'fields') {
		return {
			name: 'EmbedField',
			label: 'Field',
			preview: summarizeText(item.name),
			badge: 'FLD',
			container: false,
		};
	}
	if (parentKey === 'options') {
		return {
			name: 'Option',
			label: 'Option',
			preview: summarizeText(item.label || item.value),
			badge: 'OPT',
			container: false,
		};
	}
	return {
		name: String(parentKey ?? 'Item'),
		label: String(parentKey ?? 'Item'),
		preview: '',
		badge: 'ELM',
		container: false,
	};
}

export function nodes(root: Row): TreeNode[] {
	const result: TreeNode[] = [];
	function visit(item: unknown, path: Path, depth: number) {
		if (!record(item)) return;
		if (path.length) {
			const info = describeNode(item, path);
			result.push({
				path,
				item,
				...info,
				depth,
				movable: typeof path.at(-1) === 'number',
			});
		}
		for (const key of [
			'components',
			'embeds',
			'items',
			'fields',
			'options',
			'groups',
			'accessory',
			'component',
		]) {
			const child = item[key];
			if (list(child))
				child.forEach((v, i) => {
					visit(v, [...path, key, i], depth + 1);
				});
			else if (record(child)) visit(child, [...path, key], depth + 1);
		}
	}
	visit(root, [], 0);
	return result;
}

type ArrayContext =
	| 'root-v2'
	| 'root-modal'
	| 'root-embeds'
	| 'root-classic-components'
	| 'container'
	| 'collapsible-item'
	| 'collapsible-items'
	| 'action-row'
	| 'section'
	| 'media-gallery'
	| 'overflow-groups'
	| 'overflow-group'
	| 'select-options'
	| 'radio-options'
	| 'checkbox-options'
	| 'embed-fields'
	| 'unknown';

function classifyArray(doc: Row, arrayPath: Path): ArrayContext {
	const key = arrayPath.at(-1);
	if (arrayPath.length === 1) {
		if (key === 'embeds') return 'root-embeds';
		if (key === 'components') {
			if (isModalDoc(doc)) return 'root-modal';
			if (isClassicDoc(doc)) return 'root-classic-components';
			return 'root-v2';
		}
	}
	const parent = get(doc, arrayPath.slice(0, -1));
	if (!record(parent)) return 'unknown';
	if (key === 'components') {
		if (parent.type === ComponentType.Container) return 'container';
		if (parent.type === ComponentType.ActionRow) return 'action-row';
		if (parent.type === ComponentType.Section) return 'section';
		if (arrayPath.at(-3) === 'items') return 'collapsible-item';
		if (arrayPath.at(-3) === 'groups') return 'overflow-group';
	}
	if (key === 'items') {
		if (parent.type === ComponentType.Collapsible) return 'collapsible-items';
		if (parent.type === ComponentType.MediaGallery) return 'media-gallery';
	}
	if (key === 'groups' && parent.type === ComponentType.OverflowMenu) return 'overflow-groups';
	if (key === 'options') {
		if (parent.type === ComponentType.StringSelect) return 'select-options';
		if (parent.type === ComponentType.RadioGroup) return 'radio-options';
		if (parent.type === ComponentType.CheckboxGroup) return 'checkbox-options';
	}
	if (key === 'fields' && arrayPath.at(-3) === 'embeds') return 'embed-fields';
	return 'unknown';
}

function isCollapsibleItemObject(value: unknown): value is Row {
	return (
		record(value) &&
		typeof value.label === 'string' &&
		list(value.components) &&
		value.type === undefined
	);
}

function isGalleryItemObject(value: unknown): value is Row {
	return record(value) && record(value.media) && value.type === undefined;
}

function isOverflowGroupObject(value: unknown): value is Row {
	return (
		record(value) &&
		list(value.components) &&
		value.type === undefined &&
		typeof value.label !== 'number'
	);
}

function isOptionObject(value: unknown): value is Row {
	return (
		record(value) &&
		typeof value.label === 'string' &&
		typeof value.value === 'string' &&
		value.type === undefined
	);
}

function isEmbedFieldObject(value: unknown): value is Row {
	return (
		record(value) &&
		typeof value.name === 'string' &&
		typeof value.value === 'string' &&
		value.type === undefined
	);
}

const EMBED_KEYS = new Set([
	'title',
	'description',
	'url',
	'timestamp',
	'color',
	'footer',
	'image',
	'thumbnail',
	'author',
	'fields',
]);

function isEmbedObject(value: unknown): value is Row {
	if (!record(value) || value.type !== undefined) return false;
	if (
		isEmbedFieldObject(value) ||
		isOptionObject(value) ||
		isCollapsibleItemObject(value) ||
		isGalleryItemObject(value) ||
		isOverflowGroupObject(value)
	) {
		return false;
	}
	return Object.keys(value).some((key) => EMBED_KEYS.has(key));
}

function countOverflowItems(menu: Row): number {
	if (!list(menu.groups)) return 0;
	let total = 0;
	for (const group of menu.groups) {
		if (record(group) && list(group.components)) total += group.components.length;
	}
	return total;
}

export function canAddTo(
	doc: Row,
	targetArrayPath: Path,
	candidate: unknown,
	options?: { deltaComponents?: number },
): ActionCheck {
	const arr = get(doc, targetArrayPath);
	const current = list(arr) ? arr : [];
	const ctx = classifyArray(doc, targetArrayPath);
	const addedCount = options?.deltaComponents ?? countComponents(candidate);
	if (!isModalDoc(doc) && !isClassicDoc(doc) && addedCount > 0) {
		const nextTotal = countComponents(doc.components) + addedCount;
		if (nextTotal > 40) {
			return { ok: false, reason: 'Discord messages allow at most 40 total components.' };
		}
	}

	switch (ctx) {
		case 'root-v2': {
			if (
				!record(candidate) ||
				typeof candidate.type !== 'number' ||
				!MESSAGE_COMPONENT_TYPES.has(candidate.type)
			) {
				return { ok: false, reason: 'Only top-level message components can be placed at root.' };
			}
			return { ok: true };
		}
		case 'root-classic-components': {
			if (!record(candidate) || candidate.type !== ComponentType.ActionRow) {
				return {
					ok: false,
					reason:
						'Classic messages only accept ActionRows in components (convert to V2 for layout components).',
				};
			}
			if (
				list(candidate.components) &&
				candidate.components.some(
					(child) => record(child) && child.type === ComponentType.OverflowMenu,
				)
			) {
				return {
					ok: false,
					reason: 'OverflowMenu requires Components V2 (flags: 32768). Convert to V2 first.',
				};
			}
			if (current.length >= 5) {
				return { ok: false, reason: 'Classic messages allow at most 5 ActionRows.' };
			}
			return { ok: true };
		}
		case 'root-embeds': {
			if (!isEmbedObject(candidate)) {
				return {
					ok: false,
					reason: isEmbedFieldObject(candidate)
						? 'Embed fields can only be placed inside an Embed.'
						: 'Only embeds can be placed at the message root.',
				};
			}
			if (current.length >= 10) {
				return { ok: false, reason: 'Discord messages allow at most 10 embeds.' };
			}
			return { ok: true };
		}
		case 'root-modal': {
			if (
				!record(candidate) ||
				(candidate.type !== ComponentType.Label && candidate.type !== ComponentType.TextDisplay)
			) {
				return { ok: false, reason: 'Modals can only contain Label and TextDisplay components.' };
			}
			if (current.length >= 5) {
				return { ok: false, reason: 'Modals allow at most 5 top-level components.' };
			}
			return { ok: true };
		}
		case 'container': {
			if (
				!record(candidate) ||
				typeof candidate.type !== 'number' ||
				!MESSAGE_COMPONENT_TYPES.has(candidate.type)
			) {
				return { ok: false, reason: 'Containers only accept message components.' };
			}
			if (candidate.type === ComponentType.Container) {
				return { ok: false, reason: 'Containers cannot be nested inside another Container.' };
			}
			return { ok: true };
		}
		case 'collapsible-item': {
			if (
				!record(candidate) ||
				typeof candidate.type !== 'number' ||
				!MESSAGE_COMPONENT_TYPES.has(candidate.type)
			) {
				return { ok: false, reason: 'Collapsible items only accept message components.' };
			}
			if (candidate.type === ComponentType.Container) {
				return { ok: false, reason: 'Containers cannot be placed inside a Collapsible.' };
			}
			if (candidate.type === ComponentType.Collapsible) {
				return { ok: false, reason: 'Collapsible items cannot contain another Collapsible.' };
			}
			if (current.length >= 39) {
				return { ok: false, reason: 'Collapsible items allow at most 39 components.' };
			}
			return { ok: true };
		}
		case 'collapsible-items': {
			if (!isCollapsibleItemObject(candidate)) {
				return { ok: false, reason: 'Collapsible only accepts CollapsibleItem entries.' };
			}
			if (current.length >= 10) {
				return { ok: false, reason: 'Collapsible allows at most 10 items.' };
			}
			return { ok: true };
		}
		case 'action-row': {
			if (!record(candidate)) return { ok: false, reason: 'Invalid ActionRow child.' };
			const classic = isClassicDoc(doc);
			if (classic && candidate.type === ComponentType.OverflowMenu) {
				return {
					ok: false,
					reason: 'OverflowMenu requires Components V2 (flags: 32768). Convert to V2 first.',
				};
			}
			const buttonLike = classic
				? candidate.type === ComponentType.Button
				: isActionRowButtonLike(candidate);
			const selectLike = isSelectComponent(candidate);
			if (!buttonLike && !selectLike) {
				return {
					ok: false,
					reason: classic
						? 'Classic ActionRow only accepts buttons or a single select menu.'
						: 'ActionRow only accepts buttons, overflow menus, or selects.',
				};
			}
			const first = current[0];
			if (record(first)) {
				const rowHasSelect = isSelectComponent(first);
				if (rowHasSelect) {
					return {
						ok: false,
						reason: 'An ActionRow with a select menu can only hold that single select.',
					};
				}
				if (selectLike) {
					return {
						ok: false,
						reason: 'Buttons and select menus cannot be mixed in the same ActionRow.',
					};
				}
			}
			if (current.length >= 5) {
				return {
					ok: false,
					reason: classic
						? 'An ActionRow can hold at most 5 buttons.'
						: 'An ActionRow can hold at most 5 buttons or overflow menus.',
				};
			}
			return { ok: true };
		}
		case 'section': {
			if (!record(candidate) || candidate.type !== ComponentType.TextDisplay) {
				return { ok: false, reason: 'Sections can only contain TextDisplay components.' };
			}
			if (current.length >= 3) {
				return { ok: false, reason: 'Sections allow at most 3 TextDisplay items.' };
			}
			return { ok: true };
		}
		case 'media-gallery': {
			if (!isGalleryItemObject(candidate)) {
				return { ok: false, reason: 'MediaGallery only accepts gallery media items.' };
			}
			if (current.length >= 10) {
				return { ok: false, reason: 'MediaGallery allows at most 10 items.' };
			}
			return { ok: true };
		}
		case 'overflow-groups': {
			if (!isOverflowGroupObject(candidate)) {
				return { ok: false, reason: 'OverflowMenu only accepts menu groups.' };
			}
			const menu = get(doc, targetArrayPath.slice(0, -1));
			if (current.length >= 8) {
				return { ok: false, reason: 'OverflowMenu allows at most 8 groups.' };
			}
			const incomingItems = list(candidate.components) ? candidate.components.length : 0;
			if (record(menu) && countOverflowItems(menu) + incomingItems > 8) {
				return { ok: false, reason: 'OverflowMenu allows at most 8 total action items.' };
			}
			return { ok: true };
		}
		case 'overflow-group': {
			if (!record(candidate) || candidate.type !== ComponentType.MenuActionItem) {
				return { ok: false, reason: 'Overflow groups only accept MenuActionItem entries.' };
			}
			const menu = get(doc, targetArrayPath.slice(0, -3));
			if (record(menu) && countOverflowItems(menu) >= 8) {
				return { ok: false, reason: 'OverflowMenu allows at most 8 total action items.' };
			}
			return { ok: true };
		}
		case 'select-options': {
			if (!isOptionObject(candidate)) return { ok: false, reason: 'Expected a select option.' };
			if (current.length >= 25)
				return { ok: false, reason: 'Select menus allow at most 25 options.' };
			return { ok: true };
		}
		case 'radio-options':
		case 'checkbox-options': {
			if (!isOptionObject(candidate)) return { ok: false, reason: 'Expected a choice option.' };
			if (current.length >= 10)
				return { ok: false, reason: 'Choice groups allow at most 10 options.' };
			return { ok: true };
		}
		case 'embed-fields': {
			if (!isEmbedFieldObject(candidate)) return { ok: false, reason: 'Expected an embed field.' };
			if (current.length >= 25) return { ok: false, reason: 'Embeds allow at most 25 fields.' };
			return { ok: true };
		}
		default:
			return { ok: false, reason: 'This container cannot accept that component.' };
	}
}

export function canDeleteAt(doc: Row, path: Path): ActionCheck {
	if (!path.length) return { ok: false, reason: 'Cannot delete the root message.' };
	const key = path.at(-1);
	if (typeof key !== 'number') {
		return {
			ok: false,
			reason: 'This required slot cannot be deleted (change its type or edit it instead).',
		};
	}
	const parentArrayPath = path.slice(0, -1);
	const arr = get(doc, parentArrayPath);
	if (!list(arr)) return { ok: false, reason: 'Parent list not found.' };
	const ctx = classifyArray(doc, parentArrayPath);

	if (
		ctx === 'embed-fields' ||
		ctx === 'root-v2' ||
		ctx === 'root-modal' ||
		ctx === 'root-embeds' ||
		ctx === 'root-classic-components'
	) {
		return { ok: true };
	}
	if (ctx === 'radio-options' && arr.length <= 2) {
		return { ok: false, reason: 'RadioGroup requires at least 2 options.' };
	}
	if (arr.length <= 1) {
		const labels: Partial<Record<ArrayContext, string>> = {
			container: 'Container requires at least 1 child component.',
			'action-row': 'ActionRow requires at least 1 child component.',
			section: 'Section requires at least 1 TextDisplay.',
			'collapsible-items': 'Collapsible requires at least 1 item.',
			'collapsible-item': 'Collapsible item requires at least 1 component.',
			'media-gallery': 'MediaGallery requires at least 1 item.',
			'overflow-groups': 'OverflowMenu requires at least 1 group.',
			'overflow-group': 'Menu group requires at least 1 action.',
			'select-options': 'Select menu requires at least 1 option.',
			'checkbox-options': 'CheckboxGroup requires at least 1 option.',
		};
		return { ok: false, reason: labels[ctx] ?? 'Keep at least 1 item in this list.' };
	}
	return { ok: true };
}

function containerDropArray(doc: Row, targetPath: Path, dragged: unknown): Path | undefined {
	if (!targetPath.length) {
		return [isClassicDoc(doc) ? 'embeds' : 'components'];
	}
	const target = get(doc, targetPath);
	if (!record(target)) return undefined;
	if (
		target.type === ComponentType.Container ||
		target.type === ComponentType.ActionRow ||
		target.type === ComponentType.Section
	) {
		return [...targetPath, 'components'];
	}
	if (target.type === ComponentType.Collapsible) {
		if (isCollapsibleItemObject(dragged)) return [...targetPath, 'items'];
		if (list(target.items) && target.items.length > 0)
			return [...targetPath, 'items', 0, 'components'];
	}
	if (target.type === ComponentType.MediaGallery) return [...targetPath, 'items'];
	if (target.type === ComponentType.OverflowMenu) {
		if (isOverflowGroupObject(dragged)) return [...targetPath, 'groups'];
		if (list(target.groups) && target.groups.length > 0)
			return [...targetPath, 'groups', 0, 'components'];
	}
	if (targetPath.at(-2) === 'items' && list(target.components))
		return [...targetPath, 'components'];
	if (targetPath.at(-2) === 'groups' && list(target.components))
		return [...targetPath, 'components'];
	if (targetPath.at(-2) === 'embeds' && isEmbedFieldObject(dragged))
		return [...targetPath, 'fields'];
	return undefined;
}

function executeTransfer(
	doc: Row,
	from: Path,
	toArrayPath: Path,
	insertIndex: number,
	options?: { wrapInActionRow?: boolean; pruneSourceActionRow?: boolean },
): { next: Row; nextPath: Path } | undefined {
	const fromParentPath = from.slice(0, -1);
	const fromIndex = from.at(-1);
	if (typeof fromIndex !== 'number') return undefined;

	const sameArray = equalPath(fromParentPath, toArrayPath);
	const copy = structuredClone(doc);

	if (sameArray) {
		const arr = get(copy, fromParentPath);
		if (!list(arr) || fromIndex < 0 || fromIndex >= arr.length) return undefined;
		const bounded = Math.max(0, Math.min(insertIndex, arr.length - 1));
		if (bounded === fromIndex) return undefined;
		const [removed] = arr.splice(fromIndex, 1);
		arr.splice(bounded, 0, removed);
		return { next: copy, nextPath: [...fromParentPath, bounded] };
	}

	const sourceArr = get(copy, fromParentPath);
	let targetArr = get(copy, toArrayPath);
	if (!list(targetArr) && toArrayPath.at(-1) === 'fields') {
		const targetParent = get(copy, toArrayPath.slice(0, -1));
		if (record(targetParent)) {
			targetParent.fields = [];
			targetArr = targetParent.fields;
		}
	}
	if (!list(sourceArr) || !list(targetArr) || fromIndex < 0 || fromIndex >= sourceArr.length) {
		return undefined;
	}

	const [removed] = sourceArr.splice(fromIndex, 1);
	const payload = options?.wrapInActionRow
		? { type: ComponentType.ActionRow, components: [removed] }
		: removed;
	const clamped = Math.max(0, Math.min(insertIndex, targetArr.length));
	targetArr.splice(clamped, 0, payload);
	let nextPath: Path = options?.wrapInActionRow
		? [...toArrayPath, clamped, 'components', 0]
		: [...toArrayPath, clamped];

	if (options?.pruneSourceActionRow) {
		const actionRowPath = fromParentPath.slice(0, -1);
		const rowParentPath = actionRowPath.slice(0, -1);
		const rowIndex = actionRowPath.at(-1);
		const rowParentArr = get(copy, rowParentPath);
		if (list(rowParentArr) && typeof rowIndex === 'number') {
			rowParentArr.splice(rowIndex, 1);
			// Adjust nextPath if target was inside the same parent after the pruned ActionRow
			if (
				rowParentPath.length < nextPath.length &&
				rowParentPath.every((k, i) => k === nextPath[i]) &&
				typeof nextPath[rowParentPath.length] === 'number' &&
				(nextPath[rowParentPath.length] as number) > rowIndex
			) {
				nextPath = [
					...nextPath.slice(0, rowParentPath.length),
					(nextPath[rowParentPath.length] as number) - 1,
					...nextPath.slice(rowParentPath.length + 1),
				];
			}
		}
	}

	return { next: copy, nextPath };
}

function attemptMoveToArray(
	doc: Row,
	from: Path,
	toArrayPath: Path,
	insertIndex: number,
): MovePlan {
	const fromParentPath = from.slice(0, -1);
	const fromIndex = from.at(-1);
	if (typeof fromIndex !== 'number') {
		return { ok: false, reason: 'This slot cannot be moved.' };
	}
	if (isAncestorPath(from, toArrayPath)) {
		return { ok: false, reason: 'Cannot move a component inside itself.' };
	}

	const dragged = get(doc, from);
	if (!record(dragged)) return { ok: false, reason: 'Component not found.' };

	// Same-array reorder
	if (equalPath(fromParentPath, toArrayPath)) {
		const arr = get(doc, fromParentPath);
		if (!list(arr)) return { ok: false, reason: 'Parent list not found.' };
		const targetIdx = Math.max(0, Math.min(insertIndex, arr.length - 1));
		if (targetIdx === fromIndex) return { ok: false, reason: 'Already in that position.' };
		const result = executeTransfer(doc, from, toArrayPath, targetIdx);
		if (!result) return { ok: false, reason: 'Could not reorder component.' };
		return { ok: true, next: result.next, nextPath: result.nextPath };
	}

	const fromCtx = classifyArray(doc, fromParentPath);
	const toCtx = classifyArray(doc, toArrayPath);
	const wasValid = issues(doc).length === 0;

	// Case 1: Button/OverflowMenu moved directly to a message-component container (root / Container / CollapsibleItem)
	const canAutoWrap =
		(isActionRowButtonLike(dragged) &&
			(toCtx === 'root-v2' || toCtx === 'container' || toCtx === 'collapsible-item')) ||
		(dragged.type === ComponentType.Button && toCtx === 'root-classic-components');

	if (canAutoWrap) {
		const sourceArr = get(doc, fromParentPath);
		if (fromCtx === 'action-row' && list(sourceArr) && sourceArr.length === 1) {
			// Move the parent ActionRow itself instead of creating a duplicate wrapper
			const actionRowPath = fromParentPath.slice(0, -1);
			if (!isAncestorPath(actionRowPath, toArrayPath)) {
				const movedRow = attemptMoveToArray(doc, actionRowPath, toArrayPath, insertIndex);
				if (movedRow.ok && movedRow.next && movedRow.nextPath) {
					return {
						ok: true,
						next: movedRow.next,
						nextPath: [...movedRow.nextPath, 'components', 0],
						note: 'Moved ActionRow with its button.',
					};
				}
				return movedRow;
			}
		}
		const leaveCheck = canDeleteAt(doc, from);
		if (!leaveCheck.ok) return leaveCheck;
		const wrapped = { type: ComponentType.ActionRow, components: [dragged] };
		// deltaComponents is +1 for the new ActionRow wrapper
		const addCheck = canAddTo(doc, toArrayPath, wrapped, { deltaComponents: 1 });
		if (!addCheck.ok) return addCheck;
		const result = executeTransfer(doc, from, toArrayPath, insertIndex, { wrapInActionRow: true });
		if (!result) return { ok: false, reason: 'Could not move component.' };
		if (wasValid) {
			const nextIssues = issues(result.next);
			if (nextIssues.length) {
				return {
					ok: false,
					reason: nextIssues[0] ?? 'Move would violate Discord component rules.',
				};
			}
		}
		return {
			ok: true,
			next: result.next,
			nextPath: result.nextPath,
			note: 'Wrapped button in a new ActionRow.',
		};
	}

	// Standard move between arrays
	const addCheck = canAddTo(doc, toArrayPath, dragged, { deltaComponents: 0 });
	if (!addCheck.ok) return addCheck;

	let pruneSourceActionRow = false;
	const leaveCheck = canDeleteAt(doc, from);
	if (!leaveCheck.ok) {
		// Smart exception: moving the ONLY button/overflow out of an ActionRow into another ActionRow
		if (fromCtx === 'action-row' && toCtx === 'action-row') {
			const actionRowPath = fromParentPath.slice(0, -1);
			const pruneCheck = canDeleteAt(doc, actionRowPath);
			if (pruneCheck.ok) {
				pruneSourceActionRow = true;
			} else {
				return {
					ok: false,
					reason: pruneCheck.reason ?? 'Cannot empty the parent container.',
				};
			}
		} else {
			return leaveCheck;
		}
	}

	const result = executeTransfer(doc, from, toArrayPath, insertIndex, { pruneSourceActionRow });
	if (!result) return { ok: false, reason: 'Could not move component.' };
	if (wasValid) {
		const nextIssues = issues(result.next);
		if (nextIssues.length) {
			return {
				ok: false,
				reason: nextIssues[0] ?? 'Move would violate Discord component rules.',
			};
		}
	}
	return {
		ok: true,
		next: result.next,
		nextPath: result.nextPath,
		...(pruneSourceActionRow && { note: 'Removed empty ActionRow after moving its last button.' }),
	};
}

export function planMove(doc: Row, from: Path, targetPath: Path, position: DropPosition): MovePlan {
	if (!from.length || typeof from.at(-1) !== 'number') {
		return { ok: false, reason: 'This item cannot be moved.' };
	}
	if (equalPath(from, targetPath)) {
		return { ok: false, reason: 'Already in that position.' };
	}
	if (isAncestorPath(from, targetPath)) {
		return { ok: false, reason: 'Cannot drop a component inside itself.' };
	}

	const dragged = get(doc, from);
	if (!record(dragged)) return { ok: false, reason: 'Component not found.' };

	if (!targetPath.length) {
		const rootArray = [isClassicDoc(doc) ? 'embeds' : 'components'];
		const listVal = get(doc, rootArray);
		const len = list(listVal) ? listVal.length : 0;
		const sameRoot = equalPath(from.slice(0, -1), rootArray);
		return attemptMoveToArray(doc, from, rootArray, sameRoot ? Math.max(0, len - 1) : len);
	}

	if (position === 'inside') {
		const insideArray = containerDropArray(doc, targetPath, dragged);
		if (insideArray) {
			const arr = get(doc, insideArray);
			const len = list(arr) ? arr.length : 0;
			const sameArr = equalPath(from.slice(0, -1), insideArray);
			const insidePlan = attemptMoveToArray(
				doc,
				from,
				insideArray,
				sameArr ? Math.max(0, len - 1) : len,
			);
			if (insidePlan.ok) return insidePlan;
			// If dropping inside a container failed because e.g. Container cannot go inside Container,
			// fall back to placing after (or before, if already after) the target container at its parent level.
			if (typeof targetPath.at(-1) === 'number') {
				const afterPlan = planMove(doc, from, targetPath, 'after');
				if (afterPlan.ok) return afterPlan;
				const beforePlan = planMove(doc, from, targetPath, 'before');
				if (beforePlan.ok) return beforePlan;
			}
			return insidePlan;
		}
		// Target is not a container — treat as sibling drop
		return planMove(doc, from, targetPath, 'after');
	}

	const targetIndex = targetPath.at(-1);
	if (typeof targetIndex !== 'number') {
		return { ok: false, reason: 'Cannot insert beside this fixed slot.' };
	}
	const targetParent = targetPath.slice(0, -1);
	const sameParent = equalPath(from.slice(0, -1), targetParent);
	const fromIndex = from.at(-1) as number;

	let insertIndex: number;
	if (sameParent) {
		if (position === 'before') {
			insertIndex = fromIndex < targetIndex ? targetIndex - 1 : targetIndex;
		} else {
			insertIndex = fromIndex < targetIndex ? targetIndex : targetIndex + 1;
		}
	} else {
		insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
	}

	return attemptMoveToArray(doc, from, targetParent, insertIndex);
}

export function move(root: Row, from: Path, to: Path, index: number): Row {
	const plan = attemptMoveToArray(root, from, to, index);
	return plan.ok && plan.next ? plan.next : root;
}

export function setButtonStyle(button: Row, nextStyle: number): Row {
	const copy = structuredClone(button);
	copy.style = nextStyle;
	if (nextStyle === ButtonStyle.Link) {
		delete copy.custom_id;
		delete copy.sku_id;
		if (typeof copy.url !== 'string' || !/^https?:\/\/\S+|^discord:\/\/\S+/i.test(copy.url)) {
			copy.url = 'https://discord.com';
		}
		if (!copy.label && !copy.emoji) copy.label = 'Open link';
	} else if (nextStyle === ButtonStyle.Premium) {
		delete copy.custom_id;
		delete copy.url;
		delete copy.label;
		delete copy.emoji;
		if (typeof copy.sku_id !== 'string' || !/^[1-9]\d{0,19}$/.test(copy.sku_id)) {
			copy.sku_id = '123456789012345678';
		}
	} else {
		delete copy.url;
		delete copy.sku_id;
		if (typeof copy.custom_id !== 'string' || !copy.custom_id.trim()) {
			copy.custom_id = layerId();
		}
		if (!copy.label && !copy.emoji) copy.label = 'Action';
	}
	return copy;
}

export function setMenuActionItemStyle(item: Row, nextStyle: number): Row {
	const copy = structuredClone(item);
	copy.style = nextStyle;
	if (nextStyle === MenuActionItemStyle.Link) {
		delete copy.custom_id;
		if (typeof copy.url !== 'string' || !/^https?:\/\/\S+|^discord:\/\/\S+/i.test(copy.url)) {
			copy.url = 'https://discord.com';
		}
	} else {
		delete copy.url;
		if (typeof copy.custom_id !== 'string' || !copy.custom_id.trim()) {
			copy.custom_id = layerId();
		}
	}
	return copy;
}

export function createSectionAccessory(
	kind: 'thumbnail' | 'button' | 'linkButton' | 'overflow',
): Row {
	const id = layerId();
	if (kind === 'thumbnail') {
		return {
			type: ComponentType.Thumbnail,
			media: { url: 'https://cordkit.github.io/avatars/media-card.svg' },
		};
	}
	if (kind === 'linkButton') {
		return {
			type: ComponentType.Button,
			style: ButtonStyle.Link,
			label: 'Open link',
			url: 'https://discord.com',
		};
	}
	if (kind === 'overflow') {
		return {
			type: ComponentType.OverflowMenu,
			groups: [
				{ components: [{ type: ComponentType.MenuActionItem, custom_id: id, label: 'More info' }] },
			],
		};
	}
	return {
		type: ComponentType.Button,
		style: ButtonStyle.Secondary,
		label: 'Action',
		custom_id: id,
	};
}

export function duplicateNode(item: Row, siblings?: unknown[]): Row {
	const usedValues = new Set<string>();
	if (siblings) {
		for (const sibling of siblings) {
			if (record(sibling) && typeof sibling.value === 'string') usedValues.add(sibling.value);
		}
	}
	const cloned: Row = JSON.parse(
		JSON.stringify(item, (key, value: unknown) =>
			key === 'custom_id' ? layerId() : key === 'id' ? undefined : value,
		),
	);
	if (typeof cloned.value === 'string' && usedValues.has(cloned.value)) {
		let suffix = 2;
		while (usedValues.has(`${cloned.value}_${suffix}`)) suffix += 1;
		cloned.value = `${cloned.value}_${suffix}`;
	}
	return cloned;
}

export function isEmptyDoc(doc: Row): boolean {
	if (isModalDoc(doc)) return !list(doc.components) || doc.components.length === 0;
	if (isClassicDoc(doc)) {
		return (
			!doc.content &&
			(!list(doc.embeds) || doc.embeds.length === 0) &&
			(!list(doc.components) || doc.components.length === 0)
		);
	}
	return !list(doc.components) || doc.components.length === 0;
}

export interface NewMessageSpec {
	mode: 'v2' | 'classic' | 'modal';
	blocks: ReadonlyArray<string>;
	modalTitle?: string;
}

export function buildNewDoc(spec: NewMessageSpec): Row {
	const has = (key: string) => spec.blocks.includes(key);
	const p = palette();

	if (spec.mode === 'modal') {
		const components: unknown[] = [];
		if (has('text')) components.push(p.Text);
		if (has('input')) components.push(p.Input);
		if (has('dropdown')) components.push(p.Dropdown);
		if (has('radio')) components.push(p.Radio);
		if (has('choices')) components.push(p.Choices);
		if (has('checkbox')) components.push(p.Checkbox);
		if (has('color')) components.push(p.Color);
		if (has('upload')) components.push(p.Upload);
		return {
			title: spec.modalTitle?.trim() || 'New modal',
			custom_id: layerId(),
			components: components.slice(0, 5),
		};
	}

	if (spec.mode === 'classic') {
		const doc: Row = {};
		if (has('content')) {
			doc.content = 'Hello! Here is an update from our team.';
		}
		if (has('embed')) {
			doc.embeds = [structuredClone(p.Embed)];
		}
		const rows: unknown[] = [];
		if (has('buttons')) rows.push(p.Buttons);
		if (has('urlButton')) rows.push(p.LinkButtons);
		if (has('select')) rows.push(p.Select);
		if (rows.length) doc.components = rows;
		if (!Object.keys(doc).length) doc.embeds = [];
		return doc;
	}

	// Components V2
	const inner: unknown[] = [];
	if (has('text')) inner.push(text('## Title\nWrite your message content here.'));
	if (has('separator')) inner.push(p.Separator);
	if (has('section')) inner.push(p.Section);
	if (has('collapsible')) inner.push(p.Collapsible);
	if (has('buttons')) inner.push(p.Buttons);
	if (has('urlButton')) inner.push(p.LinkButtons);
	if (has('select')) inner.push(p.Select);

	if (has('container')) {
		return {
			flags: 32768,
			components: [
				{
					type: ComponentType.Container,
					accent_color: 5793266,
					components: inner.length ? inner : [text('## New container')],
				},
			],
		};
	}

	return {
		flags: 32768,
		components: inner,
	};
}

export const emptyTemplates: Record<string, Row> = {
	'Empty (Components V2)': { flags: 32768, components: [] },
	'Empty (Classic message)': { embeds: [] },
	'Empty (Modal)': { title: 'New modal', custom_id: 'new_modal', components: [] },
};

export function createBlankDoc(current: Row): Row {
	if (isModalDoc(current)) {
		return {
			title: typeof current.title === 'string' && current.title ? current.title : 'New modal',
			custom_id:
				typeof current.custom_id === 'string' && current.custom_id ? current.custom_id : layerId(),
			components: [],
		};
	}
	if (isClassicDoc(current)) {
		return { embeds: [] };
	}
	return { flags: 32768, components: [] };
}

const text = (content: string) => ({ type: 10, content });
const button = (label: string, custom_id: string, style = 1) => ({
	type: 2,
	style,
	label,
	custom_id,
});
const linkButton = (label: string, url: string) => ({
	type: 2,
	style: ButtonStyle.Link,
	label,
	url,
});

export const templates: Record<string, Row> = {
	'Support desk': {
		flags: 32768,
		components: [
			{
				type: 17,
				accent_color: 5468660,
				components: [
					text(
						'## How can we help?\nChoose a category to start a private conversation with our team.',
					),
					{ type: 14, divider: true, spacing: 1 },
					text('**Support hours**\nMonday to Friday · 09:00 to 18:00 UTC'),
					{
						type: 1,
						components: [button('Open a ticket', 'ticket'), button('View FAQ', 'faq', 2)],
					},
				],
			},
		],
	},
	'Release notes': {
		flags: 32768,
		components: [
			{
				type: 17,
				accent_color: 5793266,
				components: [
					text('## Release notes\nNew archive tools are available.'),
					{
						type: 24,
						items: [
							{ label: 'What changed?', components: [text('Search by date and save results.')] },
						],
					},
				],
			},
		],
	},
	'Classic embed': {
		embeds: [
			{
				title: 'Event reminder',
				description: 'Join us for the community call.',
				color: 5793266,
				fields: [{ name: 'When', value: 'Friday at 18:00 UTC', inline: false }],
			},
		],
	},
	'Feedback form': {
		title: 'Send feedback',
		custom_id: 'feedback',
		components: [
			{
				type: 18,
				label: 'Your feedback',
				component: { type: 4, custom_id: 'comment', style: 2, required: true },
			},
		],
	},
};

export const layerId = () =>
	crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');

export function palette() {
	const id = layerId;
	const choices = [
		{ label: 'General', value: 'general' },
		{ label: 'Billing', value: 'billing' },
	];
	const input = (type: number, extra?: Row) => ({
		type: 18,
		label: 'New field',
		component: { type, custom_id: id(), ...extra },
	});
	const media = { url: 'https://cordkit.github.io/avatars/media-card.svg' };
	const menu = {
		type: 25,
		groups: [{ components: [{ type: 26, custom_id: id(), label: 'More information' }] }],
	};
	return {
		Users: { type: 1, components: [{ type: 5, custom_id: id() }] },
		Roles: { type: 1, components: [{ type: 6, custom_id: id() }] },
		Channels: { type: 1, components: [{ type: 8, custom_id: id() }] },
		Mentions: { type: 1, components: [{ type: 7, custom_id: id() }] },
		Text: text('New message'),
		Separator: { type: 14, spacing: 1, divider: true },
		Container: { type: 17, accent_color: 5793266, components: [text('## New container')] },
		Section: { type: 9, components: [text('A short description')], accessory: { type: 11, media } },
		Gallery: { type: 12, items: [{ media }] },
		File: { type: 13, file: { url: 'attachment://report.txt' } },
		Collapsible: { type: 24, items: [{ label: 'Read more', components: [text('More details')] }] },
		Buttons: { type: 1, components: [button('Continue', id())] },
		LinkButtons: { type: 1, components: [linkButton('Open link', 'https://discord.com')] },
		Button: button('Action', id()),
		LinkButton: linkButton('Open link', 'https://discord.com'),
		Overflow: menu,
		Select: { type: 1, components: [{ type: 3, custom_id: id(), options: choices }] },
		Embed: structuredClone(get(templates, ['Classic embed', 'embeds', 0])),
		Input: input(4, { style: 1 }),
		Checkbox: input(23),
		Radio: input(21, { options: choices }),
		Upload: input(19),
		Color: input(28),
		Choices: input(22, { options: choices }),
		Dropdown: input(3, { options: choices }),
		ModalUsers: input(5),
		ModalRoles: input(6),
		ModalMentions: input(7),
		ModalChannels: input(8),
	};
}

export function getAddContext(doc: Row, path: Path): { heading: string; options: AddOption[] } {
	const selected = path.length ? get(doc, path) : doc;
	const form = isModalDoc(doc);
	const classic = isClassicDoc(doc);
	const makeOption = (
		key: string,
		label: string,
		targetPath: Path,
		create: () => unknown,
	): AddOption => {
		const sample = create();
		const check = canAddTo(doc, targetPath, sample);
		return {
			key,
			label,
			enabled: check.ok,
			...(check.reason && { reason: check.reason }),
			targetPath,
			create,
		};
	};

	if (classic) {
		if (record(selected) && selected.type === ComponentType.ActionRow) {
			const targetPath = [...path, 'components'];
			return {
				heading: 'Add inside ActionRow',
				options: [
					makeOption('Button', 'Button', targetPath, () => palette().Button),
					makeOption('LinkButton', 'URL Button', targetPath, () => palette().LinkButton),
				],
			};
		}
		if (
			record(selected) &&
			selected.type === ComponentType.StringSelect &&
			list(selected.options)
		) {
			const targetPath = [...path, 'options'];
			const existing = selected.options;
			return {
				heading: 'Add option',
				options: [
					makeOption('Option', 'Option', targetPath, () => ({
						label: `Option ${existing.length + 1}`,
						value: `option_${existing.length + 1}_${layerId().slice(0, 4)}`,
					})),
				],
			};
		}
		if (path.length === 2 && path[0] === 'embeds' && record(selected)) {
			const fieldsPath = [...path, 'fields'];
			return {
				heading: 'Add inside Embed',
				options: [
					makeOption('Field', 'Field', fieldsPath, () => ({
						name: 'New field',
						value: 'Field details',
						inline: false,
					})),
				],
			};
		}
		return {
			heading: 'Add to message',
			options: [
				{
					key: 'Content',
					label: 'Text content',
					enabled: !doc.content,
					...(Boolean(doc.content) && {
						reason: 'Message already has text content (select Message root to edit it).',
					}),
					targetPath: ['content'],
					create: () => 'Hello! Here is an update.',
				},
				makeOption('Embed', 'Embed', ['embeds'], () => palette().Embed),
				makeOption('Buttons', 'Buttons', ['components'], () => palette().Buttons),
				makeOption('LinkButtons', 'URL Button', ['components'], () => palette().LinkButtons),
				makeOption('Select', 'Select', ['components'], () => palette().Select),
				makeOption('Users', 'Users', ['components'], () => palette().Users),
				makeOption('Roles', 'Roles', ['components'], () => palette().Roles),
				makeOption('Mentions', 'Mentions', ['components'], () => palette().Mentions),
				makeOption('Channels', 'Channels', ['components'], () => palette().Channels),
			],
		};
	}

	if (form) {
		if (
			record(selected) &&
			(selected.type === ComponentType.StringSelect ||
				selected.type === ComponentType.RadioGroup ||
				selected.type === ComponentType.CheckboxGroup) &&
			list(selected.options)
		) {
			const targetPath = [...path, 'options'];
			const existing = selected.options;
			return {
				heading: 'Add option',
				options: [
					makeOption('Option', 'Option', targetPath, () => ({
						label: `Option ${existing.length + 1}`,
						value: `option_${existing.length + 1}_${layerId().slice(0, 4)}`,
					})),
				],
			};
		}
		const targetPath = ['components'];
		const modalKeys: [keyof ReturnType<typeof palette>, string][] = [
			['Text', 'Text'],
			['Input', 'Input'],
			['Dropdown', 'Dropdown'],
			['ModalUsers', 'Users'],
			['ModalRoles', 'Roles'],
			['ModalMentions', 'Mentions'],
			['ModalChannels', 'Channels'],
			['Radio', 'Radio'],
			['Choices', 'Choices'],
			['Checkbox', 'Checkbox'],
			['Upload', 'Upload'],
			['Color', 'Color'],
		];
		return {
			heading: 'Add to modal',
			options: modalKeys.map(([k, label]) => makeOption(k, label, targetPath, () => palette()[k])),
		};
	}

	// Context-sensitive V2 targets
	if (record(selected)) {
		if (selected.type === ComponentType.ActionRow) {
			const targetPath = [...path, 'components'];
			return {
				heading: 'Add inside ActionRow',
				options: [
					makeOption('Button', 'Button', targetPath, () => palette().Button),
					makeOption('LinkButton', 'URL Button', targetPath, () => palette().LinkButton),
					makeOption('Overflow', 'Overflow', targetPath, () => palette().Overflow),
				],
			};
		}
		if (selected.type === ComponentType.Section) {
			const targetPath = [...path, 'components'];
			return {
				heading: 'Add inside Section',
				options: [makeOption('Text', 'Text', targetPath, () => palette().Text)],
			};
		}
		if (selected.type === ComponentType.Collapsible) {
			const targetPath = [...path, 'items'];
			return {
				heading: 'Add inside Collapsible',
				options: [
					makeOption('CollapsibleItem', 'Section', targetPath, () => ({
						label: 'More details',
						components: [text('Additional content')],
					})),
				],
			};
		}
		if (selected.type === ComponentType.MediaGallery) {
			const targetPath = [...path, 'items'];
			return {
				heading: 'Add inside Gallery',
				options: [
					makeOption('GalleryItem', 'Image', targetPath, () => ({
						media: { url: 'https://cordkit.github.io/avatars/media-card.svg' },
					})),
				],
			};
		}
		if (selected.type === ComponentType.OverflowMenu) {
			const groupTarget =
				list(selected.groups) && selected.groups.length > 0
					? [...path, 'groups', 0, 'components']
					: [...path, 'groups'];
			return {
				heading: 'Add inside OverflowMenu',
				options: [
					makeOption('MenuAction', 'Action', groupTarget, () => ({
						type: ComponentType.MenuActionItem,
						custom_id: layerId(),
						label: 'New action',
					})),
					makeOption('MenuLink', 'URL Action', groupTarget, () => ({
						type: ComponentType.MenuActionItem,
						style: MenuActionItemStyle.Link,
						label: 'Open link',
						url: 'https://discord.com',
					})),
					makeOption('MenuGroup', 'Group', [...path, 'groups'], () => ({
						label: 'Group',
						components: [
							{ type: ComponentType.MenuActionItem, custom_id: layerId(), label: 'New action' },
						],
					})),
				],
			};
		}
		if (path.at(-2) === 'groups' && list(selected.components)) {
			const targetPath = [...path, 'components'];
			return {
				heading: 'Add inside Menu Group',
				options: [
					makeOption('MenuAction', 'Action', targetPath, () => ({
						type: ComponentType.MenuActionItem,
						custom_id: layerId(),
						label: 'New action',
					})),
					makeOption('MenuLink', 'URL Action', targetPath, () => ({
						type: ComponentType.MenuActionItem,
						style: MenuActionItemStyle.Link,
						label: 'Open link',
						url: 'https://discord.com',
					})),
				],
			};
		}
		if (
			(selected.type === ComponentType.StringSelect ||
				selected.type === ComponentType.RadioGroup ||
				selected.type === ComponentType.CheckboxGroup) &&
			list(selected.options)
		) {
			const targetPath = [...path, 'options'];
			const existing = selected.options;
			return {
				heading: 'Add option',
				options: [
					makeOption('Option', 'Option', targetPath, () => ({
						label: `Option ${existing.length + 1}`,
						value: `option_${existing.length + 1}_${layerId().slice(0, 4)}`,
					})),
				],
			};
		}
	}

	const isContainerTarget =
		record(selected) &&
		list(selected.components) &&
		(selected.type === ComponentType.Container || path.at(-2) === 'items');

	const targetPath = isContainerTarget ? [...path, 'components'] : ['components'];
	const insideCollapsible = isContainerTarget && path.at(-2) === 'items';
	const heading = isContainerTarget
		? selected.type === ComponentType.Container
			? 'Add inside Container'
			: 'Add inside Collapsible Item'
		: 'Add to root';

	const v2Entries: [keyof ReturnType<typeof palette>, string][] = [
		['Text', 'Text'],
		['Separator', 'Separator'],
		['Buttons', 'Buttons'],
		['LinkButtons', 'URL Button'],
		['Select', 'Select'],
		['Users', 'Users'],
		['Roles', 'Roles'],
		['Channels', 'Channels'],
		['Mentions', 'Mentions'],
		['Section', 'Section'],
		['Gallery', 'Gallery'],
		['File', 'File'],
		...(!insideCollapsible
			? ([['Collapsible', 'Collapsible']] as [keyof ReturnType<typeof palette>, string][])
			: []),
		...(!isContainerTarget
			? ([['Container', 'Container']] as [keyof ReturnType<typeof palette>, string][])
			: []),
	];

	return {
		heading,
		options: v2Entries.map(([k, label]) => makeOption(k, label, targetPath, () => palette()[k])),
	};
}

function safeJson(text: string) {
	if (text.length > 500000) throw Error('Use a project under 500 KB.');
	const data: unknown = JSON.parse(text);
	let count = 0;
	function check(value: unknown, depth: number) {
		if (depth > 24 || ++count > 10000) throw Error('Project exceeds the editor limits.');
		if (record(value) || list(value))
			for (const [key, v] of Object.entries(value)) {
				if (['__proto__', 'prototype', 'constructor'].includes(key))
					throw Error('Unsupported key.');
				check(v, depth + 1);
			}
	}
	check(data, 0);
	return data;
}
export function parseProject(text: string): Row {
	const data = safeJson(text);
	if (list(data)) return { flags: 32768, components: data };
	if (!record(data)) throw Error('Expected a message or a component list.');
	const payload = record(data.message) ? data.message : data;
	const modal = typeof payload.custom_id === 'string' && typeof payload.title === 'string';
	if (modal)
		return { title: payload.title, custom_id: payload.custom_id, components: payload.components };
	const out: Row = {};
	if (list(payload.components) && (payload.components.length || Number(payload.flags) & 32768)) {
		out.components = payload.components;
		if (Number(payload.flags) & 32768 || payload.components.some((x) => record(x) && x.type !== 1))
			out.flags = 32768;
	}
	if (typeof payload.content === 'string' && payload.content) out.content = payload.content;
	if (list(payload.embeds) && (payload.embeds.length || (!out.components && !out.content)))
		out.embeds = payload.embeds.map((e) => {
			if (!record(e)) throw Error('Invalid embed.');
			return Object.fromEntries(
				Object.entries(e).filter(([key]) =>
					[
						'author',
						'title',
						'description',
						'url',
						'fields',
						'color',
						'footer',
						'image',
						'thumbnail',
						'timestamp',
					].includes(key),
				),
			);
		});
	if (!Object.keys(out).length) throw Error('No editable message fields found.');
	return out;
}
export function issues(doc: Row): string[] {
	const errors: string[] = [];
	try {
		if (doc.flags === 32768 && (doc.content || doc.embeds))
			errors.push('V2 cannot contain legacy content or embeds.');
		if (
			'custom_id' in doc &&
			(!doc.custom_id ||
				!doc.title ||
				String(doc.title).length > 45 ||
				String(doc.custom_id).length > 100)
		)
			errors.push('Check the modal title and ID.');
		if (doc.flags === 32768 || 'custom_id' in doc) {
			if (!list(doc.components) || !doc.components.length) errors.push('Add a component.');
			else {
				const result =
					'custom_id' in doc
						? validateModalComponents(doc.components as ModalComponent[])
						: validateMessageComponents(doc.components as MessageComponent[]);
				if (!result.success) errors.push(...result.issues.map((i) => `${i.path} · ${i.message}`));
			}
		} else if (list(doc.components) && doc.components.length > 0) {
			const result = validateMessageComponents(doc.components as MessageComponent[], {
				componentsV2: false,
			});
			if (!result.success) errors.push(...result.issues.map((i) => `${i.path} · ${i.message}`));
		}
		if (typeof doc.content === 'string' && doc.content.length > 2000)
			errors.push('Content exceeds 2000 characters.');
		if (list(doc.embeds)) {
			if (doc.embeds.length > 10) errors.push('Maximum 10 embeds.');
			let length = 0;
			const isValidUrl = (value: unknown, allowAttachment: boolean) => {
				if (typeof value !== 'string' || !value.trim()) return false;
				if (allowAttachment && value.startsWith('attachment://')) {
					return value.length > 'attachment://'.length && !/[\s/?#]/.test(value.slice(13));
				}
				try {
					const parsed = new URL(value);
					return parsed.protocol === 'http:' || parsed.protocol === 'https:';
				} catch {
					return false;
				}
			};
			for (const [embedIdx, embed] of doc.embeds.entries()) {
				if (!record(embed)) throw Error();
				const prefix = `embeds[${embedIdx}]`;
				const hasContent =
					Boolean(embed.title) ||
					Boolean(embed.description) ||
					Boolean(get(embed, ['author', 'name'])) ||
					Boolean(get(embed, ['footer', 'text'])) ||
					Boolean(get(embed, ['image', 'url'])) ||
					Boolean(get(embed, ['thumbnail', 'url'])) ||
					(list(embed.fields) && embed.fields.length > 0);
				if (!hasContent) {
					errors.push(
						`${prefix} · Embed must have at least a title, description, field, or media.`,
					);
				}
				if (
					embed.color !== undefined &&
					embed.color !== null &&
					(typeof embed.color !== 'number' ||
						!Number.isInteger(embed.color) ||
						embed.color < 0 ||
						embed.color > 0xffffff)
				) {
					errors.push(`${prefix}.color · Color must be an integer between 0 and 16777215.`);
				}
				if (embed.url !== undefined && !isValidUrl(embed.url, false)) {
					errors.push(`${prefix}.url · Expected an absolute http:// or https:// URL.`);
				}
				if (
					record(embed.image) &&
					embed.image.url !== undefined &&
					!isValidUrl(embed.image.url, true)
				) {
					errors.push(`${prefix}.image.url · Expected an http(s):// or attachment:// URL.`);
				}
				if (
					record(embed.thumbnail) &&
					embed.thumbnail.url !== undefined &&
					!isValidUrl(embed.thumbnail.url, true)
				) {
					errors.push(`${prefix}.thumbnail.url · Expected an http(s):// or attachment:// URL.`);
				}
				if (record(embed.author)) {
					if (typeof embed.author.name !== 'string' || embed.author.name.length < 1) {
						errors.push(`${prefix}.author.name · Author name cannot be empty.`);
					}
					if (embed.author.url !== undefined && !isValidUrl(embed.author.url, false)) {
						errors.push(`${prefix}.author.url · Expected an absolute http:// or https:// URL.`);
					}
					if (embed.author.icon_url !== undefined && !isValidUrl(embed.author.icon_url, true)) {
						errors.push(`${prefix}.author.icon_url · Expected an http(s):// or attachment:// URL.`);
					}
				}
				if (record(embed.footer)) {
					if (typeof embed.footer.text !== 'string' || embed.footer.text.length < 1) {
						errors.push(`${prefix}.footer.text · Footer text cannot be empty.`);
					}
					if (embed.footer.icon_url !== undefined && !isValidUrl(embed.footer.icon_url, true)) {
						errors.push(`${prefix}.footer.icon_url · Expected an http(s):// or attachment:// URL.`);
					}
				}
				const field = (s: unknown, n: number, fieldPath: string) => {
					if (typeof s === 'string') {
						length += s.length;
						if (s.length > n) errors.push(`${fieldPath} · Exceeds ${n} characters.`);
					}
				};
				field(embed.title, 256, `${prefix}.title`);
				field(embed.description, 4096, `${prefix}.description`);
				field(get(embed, ['author', 'name']), 256, `${prefix}.author.name`);
				field(get(embed, ['footer', 'text']), 2048, `${prefix}.footer.text`);
				if (list(embed.fields)) {
					if (embed.fields.length > 25) errors.push(`${prefix}.fields · Maximum 25 fields.`);
					for (const [fieldIdx, item] of embed.fields.entries()) {
						const name = get(item, ['name']);
						const value = get(item, ['value']);
						if (typeof name !== 'string' || name.length < 1) {
							errors.push(`${prefix}.fields[${fieldIdx}].name · Field name is required.`);
						} else {
							field(name, 256, `${prefix}.fields[${fieldIdx}].name`);
						}
						if (typeof value !== 'string' || value.length < 1) {
							errors.push(`${prefix}.fields[${fieldIdx}].value · Field value is required.`);
						} else {
							field(value, 1024, `${prefix}.fields[${fieldIdx}].value`);
						}
					}
				}
			}
			if (length > 6000) errors.push('Embeds exceed 6000 characters.');
		}
		if (!doc.content && !get(doc, ['embeds', 0]) && !get(doc, ['components', 0]))
			errors.push('The message is empty.');
	} catch {
		errors.push('Malformed component data.');
	}
	return errors;
}
export function migrate(doc: Row) {
	const components: unknown[] = doc.content ? [text(String(doc.content))] : [];
	const warnings = new Set<string>();
	if (list(doc.embeds))
		for (const e of doc.embeds) {
			if (!record(e)) continue;
			const lines = [get(e, ['author', 'name']), e.title && `## ${e.title}`, e.description];
			if (list(e.fields))
				for (const field of e.fields)
					if (record(field)) lines.push(`**${field.name}**\n${field.value}`);
			const footer = get(e, ['footer', 'text']);
			if (footer) lines.push(`-# ${footer}`);
			const body = lines.filter(Boolean).join('\n');
			const children: unknown[] = body ? [text(body)] : [];
			const url = get(e, ['image', 'url']);
			if (url) children.push({ type: 12, items: [{ media: { url } }] });
			if (e.thumbnail || e.timestamp || e.url || e.author || e.footer || e.fields)
				warnings.add(
					'Review thumbnails, dates, links, icons and inline field layout after conversion.',
				);
			components.push({
				type: 17,
				...(typeof e.color === 'number' && { accent_color: e.color }),
				components: children,
			});
		}
	if (list(doc.components)) components.push(...doc.components);
	return { message: { flags: 32768, components }, warnings: [...warnings] };
}
export const formats = [
	'Discord JSON',
	'discord.js 14',
	'discord.js 15 (@discordjs/builders)',
	'CordKit Core',
	'React JSX',
	'HTML',
	'Project',
];
export function generate(doc: Row, format: string, theme: unknown) {
	const encode = (value: unknown) => JSON.stringify(value, null, 2).replaceAll('<', '\\u003c');
	const data = encode(doc);
	if (format === 'Project') return encode({ version: 1, message: doc, theme });
	if (format === 'HTML')
		return `<script src="./browser.iife.js"></script>\n<cordkit-preview></cordkit-preview>\n<script>\nconst preview = document.querySelector('cordkit-preview');\npreview.options = { theme: ${encode(theme)} };\npreview.payload = ${data};\n</script>`;
	if (format === 'React JSX')
		return `import { CordKitPreview } from '@cordkit/web/react';\nimport '@cordkit/web/styles.css';\n\nexport default function Message() {\n return <CordKitPreview payload={${data}} options={{ theme: ${encode(theme)} }} />;\n}`;
	if (format === 'discord.js 14' || format === 'discord.js 15 (@discordjs/builders)') {
		const pkg = format === 'discord.js 14' ? 'discord.js' : '@discordjs/builders';
		if (doc.custom_id)
			return `import { ModalBuilder } from '${pkg}';\nexport const modal = new ModalBuilder(${data});`;
		const { components, embeds, ...rest } = doc;
		const imports: string[] = [];
		if (components) imports.push('createComponentBuilder');
		if (embeds) imports.push('EmbedBuilder');
		if (!imports.length) return `export const message = ${data};`;
		const lines = [
			...(Object.keys(rest).length ? [`\t...${encode(rest)},`] : []),
			...(components
				? [`\tcomponents: ${encode(components)}.map(item => createComponentBuilder(item)),`]
				: []),
			...(embeds ? [`\tembeds: ${encode(embeds)}.map(item => new EmbedBuilder(item)),`] : []),
		];
		return `import { ${imports.join(', ')} } from '${pkg}';\nexport const message = {\n${lines.join('\n')}\n};`;
	}
	if (format === 'CordKit Core') {
		if (doc.custom_id)
			return `import { modal } from '@cordkit/core';\nexport const form = modal({ title: ${encode(doc.title)}, customId: ${encode(doc.custom_id)}, components: ${encode(doc.components)} });`;
		if (doc.flags === 32768)
			return `import { componentsV2Message } from '@cordkit/core';\nexport const message = componentsV2Message(${encode(doc.components)});`;
		return `export const message = ${data};`;
	}
	return data;
}
