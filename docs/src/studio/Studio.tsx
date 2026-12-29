import {
	ButtonStyle,
	ComponentType,
	type CustomTheme,
	defineTheme,
	MenuActionItemStyle,
	type ThemeName,
	themeContrast,
} from '@cordkit/core';
import { CordKitPreview, isPreviewPayload } from '@cordkit/web/react';
import { Component, type DragEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import {
	canAddTo,
	canDeleteAt,
	createBlankDoc,
	createSectionAccessory,
	type DropPosition,
	duplicateNode,
	emptyTemplates,
	equalPath,
	formats,
	generate,
	get,
	getAddContext,
	isClassicDoc,
	isEmptyDoc,
	isModalDoc,
	issues,
	list,
	migrate,
	move,
	nodes,
	type Path,
	parseProject,
	planMove,
	type Row,
	record,
	setButtonStyle,
	setMenuActionItemStyle,
	type TreeNode,
	templates,
	update,
} from './model';
import { NewBuilder } from './NewBuilder';
import { StudioSelect } from './StudioSelect';

const storage = 'cordkit-studio-1';
const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const defaultTemplateName = 'Support desk';
const initial = {
	doc: structuredClone(templates[defaultTemplateName]),
	theme: { extends: 'dark' } as CustomTheme,
};
const builtins: ThemeName[] = ['dark', 'ash', 'darker', 'onyx', 'light'];
type Project = typeof initial;

interface DragFeedback {
	from: Path;
	overPath?: Path;
	position?: DropPosition;
	valid?: boolean;
	reason?: string;
}

const previewSelectors: { match: (node: TreeNode) => boolean; selector: string }[] = [
	{ match: (n) => n.name === 'Container', selector: '.zdc-container' },
	{ match: (n) => n.name === 'Collapsible', selector: '.zdc-collapsible' },
	{ match: (n) => n.name === 'CollapsibleItem', selector: '.zdc-collapsible-item' },
	{ match: (n) => n.name === 'Section', selector: '.zdc-section' },
	{ match: (n) => n.name === 'Thumbnail', selector: '.zdc-thumbnail' },
	{
		match: (n) => n.name === 'TextDisplay',
		selector: '.zdc-components .zdc-text-display, .zdc-modal .zdc-text-display',
	},
	{ match: (n) => n.name === 'Separator', selector: '.zdc-separator' },
	{ match: (n) => n.name === 'MediaGallery', selector: '.zdc-media-gallery' },
	{ match: (n) => n.name === 'File', selector: '.zdc-file' },
	{ match: (n) => n.name === 'ActionRow', selector: '.zdc-action-row' },
	{ match: (n) => n.name === 'Button', selector: '.zdc-button' },
	{ match: (n) => n.name === 'OverflowMenu', selector: '.zdc-overflow-menu' },
	{
		match: (n) =>
			['StringSelect', 'UserSelect', 'RoleSelect', 'MentionableSelect', 'ChannelSelect'].includes(
				n.name,
			),
		selector: '.zdc-select-wrap',
	},
	{ match: (n) => n.name === 'Label', selector: '.zdc-label' },
	{ match: (n) => n.name === 'embeds', selector: '.zdc-embed' },
];

function read(text: string): Project {
	const doc = parseProject(text);
	const data: unknown = JSON.parse(text);
	const theme =
		record(data) && record(data.theme)
			? defineTheme(data.theme as unknown as CustomTheme)
			: initial.theme;
	return { doc, theme };
}
function load(): Project {
	try {
		const saved = localStorage.getItem(storage);
		if (saved) return read(saved);
	} catch {}
	return initial;
}
function download(text: string, name: string) {
	const a = document.createElement('a');
	a.download = name;
	a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function parsePathAttr(raw: string | undefined): Path | null {
	if (!raw) return null;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (
			Array.isArray(parsed) &&
			parsed.every((part) => typeof part === 'string' || typeof part === 'number')
		) {
			return parsed;
		}
	} catch {}
	return null;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	render() {
		return this.state.failed ? (
			<p>Cannot preview this structure. Review the JSON.</p>
		) : (
			this.props.children
		);
	}
}
function Preview({ doc, theme }: Project) {
	return isPreviewPayload(doc) ? (
		<Boundary key={JSON.stringify(doc)}>
			<CordKitPreview
				payload={doc}
				options={{
					theme,
					author: 'ZombieBot',
					bot: true,
					avatar: `${base}avatars/zombie-bot.webp`,
					timestamp: '12:00',
					appName: 'ZombieBot',
				}}
			/>
		</Boundary>
	) : (
		<p>Complete the required fields to preview this message.</p>
	);
}

function getSectionAccessoryKind(section: Row): 'thumbnail' | 'button' | 'linkButton' | 'overflow' {
	const acc = section.accessory;
	if (!record(acc)) return 'thumbnail';
	if (acc.type === ComponentType.OverflowMenu) return 'overflow';
	if (acc.type === ComponentType.Button) {
		return acc.style === ButtonStyle.Link ? 'linkButton' : 'button';
	}
	return 'thumbnail';
}

export default function Studio() {
	const [project, set] = useState<Project>(load);
	const { doc, theme } = project;
	const [templateName, setTemplateName] = useState(defaultTemplateName);
	const [past, undo] = useState<Project[]>([]),
		[future, redo] = useState<Project[]>([]);
	const [path, select] = useState<Path>([]);
	const [mode, panel] = useState('Properties');
	const [mobile, phone] = useState(false),
		[compare, split] = useState(false);
	const [stageView, setStageView] = useState<'preview' | 'json'>('preview');
	const [creatingNew, setCreatingNew] = useState(false);
	const [jsonDraft, setJsonDraft] = useState('');
	const [jsonDraftError, setJsonDraftError] = useState('');
	const [baseline, saveBase] = useState(project);
	const [notice, notify] = useState(''),
		[format, choose] = useState(formats[0]);
	const [source, write] = useState(''),
		[dialog, show] = useState(''),
		[fileName, setFileName] = useState('');
	const [clip, copy] = useState<Row>();
	const [persist, save] = useState(true);
	const [width, resize] = useState(360);
	const [dragState, setDragState] = useState<DragFeedback | null>(null);
	const modal = useRef<HTMLDialogElement>(null);
	const previewRef = useRef<HTMLDivElement>(null);
	const layerTreeRef = useRef<HTMLDivElement>(null);
	const drag = useRef<Path | null>(null);

	const tree = nodes(doc),
		selected = get(doc, path);
	const item = record(selected) ? selected : doc;
	const active = tree.find((n) => equalPath(n.path, path));
	const index = path.at(-1),
		siblings = get(doc, path.slice(0, -1));
	const errors = issues(doc);
	const code = generate(doc, format, theme);
	const ratio = themeContrast(theme);
	const defaults = {
		primary: '#5865f2',
		background: '#1a1a1e',
		card: '#202125',
		text: '#dcddde',
		muted: '#949ba4',
		link: '#00a8fc',
		...{
			dark: {},
			light: {
				background: '#ffffff',
				card: '#f6f6f7',
				text: '#313338',
				muted: '#5c5e66',
				link: '#006ce7',
			},
			ash: { background: '#323339', card: '#383941', muted: '#a3aab4' },
			darker: { background: '#121216', card: '#18191e' },
			onyx: { background: '#070709', card: '#101115' },
		}[theme.extends],
	};
	const form = isModalDoc(doc);
	const classic = isClassicDoc(doc);
	const addContext = getAddContext(doc, path);

	function commit(next: Project, at = path, nextNotice = '') {
		undo([...past.slice(-49), project]);
		redo([]);
		set(next);
		select(at);
		notify(nextNotice);
	}
	function change(next: Row, at = path, nextNotice = '') {
		commit({ ...project, doc: next }, at, nextNotice);
	}
	function replaceTheme(next: CustomTheme) {
		try {
			commit({ ...project, theme: defineTheme(next) });
		} catch {
			notify('Check the theme values.');
		}
	}
	function pick(next: Path) {
		select(next);
		panel('Properties');
	}
	function addAt(row: unknown, targetPath: Path) {
		if (targetPath.length === 1 && targetPath[0] === 'content') {
			change(update(doc, ['content'], row), []);
			setCreatingNew(false);
			panel('Properties');
			return;
		}
		const check = canAddTo(doc, targetPath, row);
		if (!check.ok) {
			notify(check.reason ?? 'Cannot add this component here.');
			return;
		}
		const values = get(doc, targetPath);
		const next = list(values) ? [...values, row] : [row];
		setCreatingNew(false);
		change(update(doc, targetPath, next), [...targetPath, next.length - 1]);
		panel('Properties');
	}

	// Smart duplicate & paste validation
	const siblingParent = path.slice(0, -1);
	const canDuplicateCheck =
		list(siblings) && typeof index === 'number'
			? canAddTo(doc, siblingParent, duplicateNode(item, siblings))
			: { ok: false, reason: 'Select a list item to duplicate.' };
	const deleteCheck = canDeleteAt(doc, path);

	function resolvePasteTarget(candidate: Row): {
		targetPath: Path;
		payload: unknown;
		insertAfter?: number;
		check: { ok: boolean; reason?: string };
	} {
		const cloned = duplicateNode(candidate, list(siblings) ? siblings : undefined);
		const isSelect =
			typeof cloned.type === 'number' &&
			(
				[
					ComponentType.StringSelect,
					ComponentType.UserSelect,
					ComponentType.RoleSelect,
					ComponentType.MentionableSelect,
					ComponentType.ChannelSelect,
				] as ReadonlyArray<number>
			).includes(cloned.type);
		if (isSelect) {
			if (form) delete cloned.disabled;
			else delete cloned.required;
		}
		// Prefer sibling list if compatible
		if (list(siblings) && typeof index === 'number') {
			const siblingCheck = canAddTo(doc, siblingParent, cloned);
			if (siblingCheck.ok) {
				return {
					targetPath: siblingParent,
					payload: cloned,
					insertAfter: index,
					check: siblingCheck,
				};
			}
		}
		// Try selected container's child array
		if (record(selected) && list(selected.components)) {
			const childPath = [...path, 'components'];
			const childCheck = canAddTo(doc, childPath, cloned);
			if (childCheck.ok) return { targetPath: childPath, payload: cloned, check: childCheck };
			// Auto-wrap button/overflow when pasting into Container or CollapsibleItem
			if (
				!classic &&
				!form &&
				(cloned.type === ComponentType.Button || cloned.type === ComponentType.OverflowMenu)
			) {
				const wrapped = { type: ComponentType.ActionRow, components: [cloned] };
				const wrapCheck = canAddTo(doc, childPath, wrapped);
				if (wrapCheck.ok) return { targetPath: childPath, payload: wrapped, check: wrapCheck };
			}
		}
		// Fallback to root
		if (classic) {
			if (cloned.type === ComponentType.ActionRow) {
				const rowCheck = canAddTo(doc, ['components'], cloned);
				return { targetPath: ['components'], payload: cloned, check: rowCheck };
			}
			if (cloned.type === ComponentType.Button) {
				const wrapped = { type: ComponentType.ActionRow, components: [cloned] };
				const wrapCheck = canAddTo(doc, ['components'], wrapped);
				return { targetPath: ['components'], payload: wrapped, check: wrapCheck };
			}
			if (cloned.type === ComponentType.OverflowMenu) {
				return {
					targetPath: ['components'],
					payload: cloned,
					check: {
						ok: false,
						reason: 'OverflowMenu requires Components V2 (flags: 32768). Convert to V2 first.',
					},
				};
			}
			const embedCheck = canAddTo(doc, ['embeds'], cloned);
			return { targetPath: ['embeds'], payload: cloned, check: embedCheck };
		}
		const rootTarget = ['components'];
		const rootCheck = canAddTo(doc, rootTarget, cloned);
		if (rootCheck.ok) return { targetPath: rootTarget, payload: cloned, check: rootCheck };
		if (
			!form &&
			(cloned.type === ComponentType.Button || cloned.type === ComponentType.OverflowMenu)
		) {
			const wrapped = { type: ComponentType.ActionRow, components: [cloned] };
			const wrapCheck = canAddTo(doc, rootTarget, wrapped);
			if (wrapCheck.ok) return { targetPath: rootTarget, payload: wrapped, check: wrapCheck };
		}
		return { targetPath: rootTarget, payload: cloned, check: rootCheck };
	}

	const pastePlan = clip ? resolvePasteTarget(clip) : null;

	function handleDuplicate() {
		if (!list(siblings) || typeof index !== 'number') return;
		const cloned = duplicateNode(item, siblings);
		const check = canAddTo(doc, siblingParent, cloned);
		if (!check.ok) {
			notify(check.reason ?? 'Cannot duplicate this component.');
			return;
		}
		const next = [...siblings];
		next.splice(index + 1, 0, cloned);
		change(update(doc, siblingParent, next), [...siblingParent, index + 1]);
	}

	function handlePaste() {
		if (!clip) return;
		const resolved = resolvePasteTarget(clip);
		if (!resolved.check.ok) {
			notify(resolved.check.reason ?? 'Cannot paste here.');
			return;
		}
		const values = get(doc, resolved.targetPath);
		const next = list(values) ? [...values] : [];
		const at = resolved.insertAfter !== undefined ? resolved.insertAfter + 1 : next.length;
		next.splice(at, 0, resolved.payload);
		change(update(doc, resolved.targetPath, next), [...resolved.targetPath, at]);
	}

	function shift(delta: number) {
		if (typeof index !== 'number') return;
		const parent = path.slice(0, -1);
		change(move(doc, path, parent, index + delta), [...parent, index + delta]);
	}

	function resetToTemplate() {
		const fallback =
			templates[templateName] ?? emptyTemplates[templateName] ?? templates[defaultTemplateName];
		const nextDoc = structuredClone(fallback);
		change(nextDoc, [], `Reset components to "${templateName}". Use Undo to restore.`);
	}

	function clearComponents() {
		const blank = createBlankDoc(doc);
		change(blank, [], 'Cleared all components. Use Undo to restore.');
	}

	function history(back: boolean) {
		const next = (back ? past : future).at(-1);
		if (!next) return;
		undo(back ? past.slice(0, -1) : [...past, project]);
		redo(back ? [...future, project] : future.slice(0, -1));
		set(next);
		select([]);
		notify('');
	}

	function updateDragFeedback(next: DragFeedback | null) {
		setDragState((prev) => {
			if (prev === null && next === null) return prev;
			if (
				prev &&
				next &&
				equalPath(prev.from, next.from) &&
				((!prev.overPath && !next.overPath) ||
					(prev.overPath && next.overPath && equalPath(prev.overPath, next.overPath))) &&
				prev.position === next.position &&
				prev.valid === next.valid &&
				prev.reason === next.reason
			) {
				return prev;
			}
			return next;
		});
	}

	function clearDrag() {
		drag.current = null;
		updateDragFeedback(null);
	}

	function computeLayerDrop(e: DragEvent<HTMLElement>, node: TreeNode, from: Path): DropPosition {
		const rect = e.currentTarget.getBoundingClientRect();
		const ratioY = (e.clientY - rect.top) / Math.max(1, rect.height);
		if (node.container) {
			if (ratioY < 0.25) return 'before';
			if (ratioY > 0.75) return 'after';
			return 'inside';
		}
		const sameParent = equalPath(from.slice(0, -1), node.path.slice(0, -1));
		const fromIdx = from.at(-1);
		const targetIdx = node.path.at(-1);
		if (
			sameParent &&
			typeof fromIdx === 'number' &&
			typeof targetIdx === 'number' &&
			Math.abs(ratioY - 0.5) < 0.1
		) {
			return fromIdx < targetIdx ? 'after' : 'before';
		}
		return ratioY < 0.5 ? 'before' : 'after';
	}

	function computePreviewDrop(
		e: { clientX: number; clientY: number },
		targetEl: HTMLElement,
		node: TreeNode,
		from: Path,
	): DropPosition {
		const rect = targetEl.getBoundingClientRect();
		const isHorizontalChild =
			(node.name === 'Button' || node.name === 'OverflowMenu') &&
			targetEl.parentElement?.classList.contains('zdc-action-row');
		if (isHorizontalChild) {
			const ratioX = (e.clientX - rect.left) / Math.max(1, rect.width);
			const sameParent = equalPath(from.slice(0, -1), node.path.slice(0, -1));
			const fromIdx = from.at(-1);
			const targetIdx = node.path.at(-1);
			if (
				sameParent &&
				typeof fromIdx === 'number' &&
				typeof targetIdx === 'number' &&
				Math.abs(ratioX - 0.5) < 0.1
			) {
				return fromIdx < targetIdx ? 'after' : 'before';
			}
			return ratioX < 0.5 ? 'before' : 'after';
		}
		const ratioY = (e.clientY - rect.top) / Math.max(1, rect.height);
		if (node.container) {
			if (ratioY < 0.22) return 'before';
			if (ratioY > 0.78) return 'after';
			return 'inside';
		}
		const sameParent = equalPath(from.slice(0, -1), node.path.slice(0, -1));
		const fromIdx = from.at(-1);
		const targetIdx = node.path.at(-1);
		if (
			sameParent &&
			typeof fromIdx === 'number' &&
			typeof targetIdx === 'number' &&
			Math.abs(ratioY - 0.5) < 0.1
		) {
			return fromIdx < targetIdx ? 'after' : 'before';
		}
		return ratioY < 0.5 ? 'before' : 'after';
	}

	function executeDrop(from: Path, targetPath: Path, position: DropPosition) {
		const plan = planMove(doc, from, targetPath, position);
		if (plan.ok && plan.next) {
			change(plan.next, plan.nextPath ?? [], plan.note ?? '');
		} else if (plan.reason && plan.reason !== 'Already in that position.') {
			notify(plan.reason);
		}
		clearDrag();
	}

	// Keep dragover smooth across gaps between layer buttons
	useEffect(() => {
		const el = layerTreeRef.current;
		if (!el) return;
		const onDragOver = (e: globalThis.DragEvent) => {
			if (drag.current && dragState?.valid) {
				e.preventDefault();
				if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
			}
		};
		el.addEventListener('dragover', onDragOver);
		return () => el.removeEventListener('dragover', onDragOver);
	}, [dragState?.valid]);

	// Attach click-to-select & direct drag-and-drop listeners on preview stage
	useEffect(() => {
		const root = previewRef.current;
		if (!root) return;
		const onClick = (e: MouseEvent) => {
			if (!(e.target instanceof Element)) return;
			if (e.target.closest('a')) e.preventDefault();
			const hit = e.target.closest<HTMLElement>('[data-ck-path]');
			const hitPath = parsePathAttr(hit?.dataset.ckPath);
			if (hitPath) pick(hitPath);
		};
		const onDragStart = (e: globalThis.DragEvent) => {
			if (!(e.target instanceof Element)) return;
			const hit = e.target.closest<HTMLElement>('[data-ck-draggable="true"]');
			const from = parsePathAttr(hit?.dataset.ckPath);
			if (!from) {
				e.preventDefault();
				return;
			}
			e.stopPropagation();
			drag.current = from;
			if (e.dataTransfer) {
				e.dataTransfer.effectAllowed = 'move';
				e.dataTransfer.setData('text/plain', hit?.dataset.ckLabel ?? 'component');
			}
			updateDragFeedback({ from });
		};
		const onDragOver = (e: globalThis.DragEvent) => {
			const from = drag.current;
			if (!from || !(e.target instanceof Element)) return;
			const hit = e.target.closest<HTMLElement>('[data-ck-path]');
			const targetPath = parsePathAttr(hit?.dataset.ckPath);
			if (!hit || !targetPath) {
				const plan = planMove(doc, from, [], 'inside');
				if (plan.ok) {
					e.preventDefault();
					if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
				}
				updateDragFeedback({
					from,
					overPath: [],
					position: 'inside',
					valid: plan.ok,
					...(plan.reason && { reason: plan.reason }),
				});
				return;
			}
			if (equalPath(from, targetPath)) return;
			const node = tree.find((n) => equalPath(n.path, targetPath));
			if (!node) return;
			const pos = computePreviewDrop(e, hit, node, from);
			const plan = planMove(doc, from, targetPath, pos);
			if (plan.ok) {
				e.preventDefault();
				if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
			}
			updateDragFeedback({
				from,
				overPath: targetPath,
				position: pos,
				valid: plan.ok,
				...(plan.reason && { reason: plan.reason }),
			});
		};
		const onDrop = (e: globalThis.DragEvent) => {
			const from = drag.current;
			if (!from || !(e.target instanceof Element)) return;
			e.preventDefault();
			e.stopPropagation();
			const hit = e.target.closest<HTMLElement>('[data-ck-path]');
			const targetPath = parsePathAttr(hit?.dataset.ckPath);
			if (!hit || !targetPath) {
				executeDrop(from, [], 'inside');
				return;
			}
			if (equalPath(from, targetPath)) {
				clearDrag();
				return;
			}
			const node = tree.find((n) => equalPath(n.path, targetPath));
			if (!node) {
				clearDrag();
				return;
			}
			const pos = computePreviewDrop(e, hit, node, from);
			executeDrop(from, targetPath, pos);
		};
		const onDragEnd = () => clearDrag();

		root.addEventListener('click', onClick);
		root.addEventListener('dragstart', onDragStart);
		root.addEventListener('dragover', onDragOver);
		root.addEventListener('drop', onDrop);
		root.addEventListener('dragend', onDragEnd);
		return () => {
			root.removeEventListener('click', onClick);
			root.removeEventListener('dragstart', onDragStart);
			root.removeEventListener('dragover', onDragOver);
			root.removeEventListener('drop', onDrop);
			root.removeEventListener('dragend', onDragEnd);
		};
	});

	// Bind rendered preview DOM elements to Studio tree paths for click-to-select & direct drag-and-drop
	useEffect(() => {
		const root = previewRef.current;
		if (!root) return;
		for (const el of root.querySelectorAll<HTMLElement>('[data-ck-path]')) {
			delete el.dataset.ckPath;
			delete el.dataset.ckLabel;
			delete el.dataset.ckDraggable;
			delete el.dataset.ckSelected;
			delete el.dataset.ckDragging;
			delete el.dataset.ckDrop;
			el.removeAttribute('draggable');
		}
		for (const entry of previewSelectors) {
			const matchedNodes = tree.filter(entry.match);
			const elements = Array.from(root.querySelectorAll<HTMLElement>(entry.selector));
			const count = Math.min(matchedNodes.length, elements.length);
			for (let i = 0; i < count; i += 1) {
				const node = matchedNodes[i];
				const el = elements[i];
				if (!node || !el) continue;
				el.dataset.ckPath = JSON.stringify(node.path);
				el.dataset.ckLabel = node.label;
				if (node.movable) {
					el.dataset.ckDraggable = 'true';
					el.setAttribute('draggable', 'true');
				}
				if (equalPath(path, node.path)) {
					el.dataset.ckSelected = 'true';
				}
				if (dragState?.from && equalPath(dragState.from, node.path)) {
					el.dataset.ckDragging = 'true';
				}
				if (dragState?.overPath && equalPath(dragState.overPath, node.path)) {
					if (!dragState.valid) {
						el.dataset.ckDrop = 'invalid';
					} else {
						const isHorizontalChild =
							(node.name === 'Button' || node.name === 'OverflowMenu') &&
							el.parentElement?.classList.contains('zdc-action-row');
						if (isHorizontalChild && dragState.position !== 'inside') {
							el.dataset.ckDrop = dragState.position === 'before' ? 'before-x' : 'after-x';
						} else {
							el.dataset.ckDrop = dragState.position ?? 'after';
						}
					}
				}
			}
		}
	});

	useEffect(() => {
		if (stageView === 'json') {
			setJsonDraft(JSON.stringify(doc, null, 2));
			setJsonDraftError('');
		}
	}, [doc, stageView]);

	useEffect(() => {
		try {
			localStorage.setItem(storage, generate(doc, 'Project', theme));
			save(true);
		} catch {
			save(false);
		}
	}, [doc, theme]);

	useEffect(() => {
		function keys(e: KeyboardEvent) {
			if (
				!(e.ctrlKey || e.metaKey) ||
				modal.current?.open ||
				e.target instanceof HTMLInputElement ||
				e.target instanceof HTMLTextAreaElement
			)
				return;
			if (e.key.toLowerCase() === 'z') {
				e.preventDefault();
				history(!e.shiftKey);
			}
		}
		window.addEventListener('keydown', keys);
		return () => window.removeEventListener('keydown', keys);
	});

	function open(name: string) {
		notify('');
		setFileName('');
		write(
			name === 'Import'
				? ''
				: name === 'Theme'
					? JSON.stringify(theme, null, 2)
					: JSON.stringify(item, null, 2),
		);
		show(name);
		modal.current?.showModal();
	}

	function openJsonStage() {
		setJsonDraft(JSON.stringify(doc, null, 2));
		setJsonDraftError('');
		setStageView('json');
	}

	function applyJsonStage(raw = jsonDraft) {
		try {
			const nextDoc = parseProject(raw);
			change(nextDoc, [], 'Applied JSON changes.');
			setJsonDraft(JSON.stringify(nextDoc, null, 2));
			setJsonDraftError('');
		} catch (e) {
			setJsonDraftError(e instanceof Error ? e.message : 'Invalid JSON.');
		}
	}
	function apply() {
		try {
			if (dialog === 'Import') {
				const next = read(source);
				commit(next, []);
				saveBase(next);
				split(false);
			} else if (dialog === 'Theme') {
				const parsed: unknown = JSON.parse(source);
				if (!record(parsed)) throw Error('Use a theme object.');
				commit({ ...project, theme: defineTheme(parsed as unknown as CustomTheme) });
			} else {
				const parsed: unknown = JSON.parse(source);
				if (!record(parsed)) throw Error('Expected a JSON object.');
				const next = path.length ? update(doc, path, parsed) : parseProject(source);
				parseProject(JSON.stringify(next));
				change(next);
			}
			modal.current?.close();
		} catch (e) {
			notify(e instanceof Error ? e.message : 'Could not import this JSON.');
		}
	}

	function edit(key: string, value: unknown) {
		change(update(doc, [...path, key], value));
	}

	function editOptionalString(key: string, value: string) {
		const copy = structuredClone(item);
		if (value === '') delete copy[key];
		else copy[key] = value;
		change(update(doc, path, copy));
	}

	function editOptionalBool(key: string, value: boolean) {
		const copy = structuredClone(item);
		if (!value) delete copy[key];
		else copy[key] = true;
		change(update(doc, path, copy));
	}

	function renderSmartProperties() {
		if (path.length === 0) {
			if (form) {
				return (
					<>
						<label htmlFor="prop-title">
							Title
							<input
								id="prop-title"
								maxLength={45}
								value={String(doc.title ?? '')}
								onChange={(e) => edit('title', e.target.value)}
							/>
						</label>
						<label htmlFor="prop-custom_id">
							Custom ID
							<input
								id="prop-custom_id"
								maxLength={100}
								value={String(doc.custom_id ?? '')}
								onChange={(e) => edit('custom_id', e.target.value)}
							/>
						</label>
					</>
				);
			}
			if (classic) {
				return (
					<label htmlFor="prop-content">
						Content
						<textarea
							id="prop-content"
							rows={4}
							maxLength={2000}
							value={String(doc.content ?? '')}
							placeholder="Optional message text above embeds"
							onChange={(e) => {
								const copy = structuredClone(doc);
								if (e.target.value) copy.content = e.target.value;
								else delete copy.content;
								change(copy);
							}}
						/>
					</label>
				);
			}
			return <p>Select any layer on the left or click a component in the preview to edit it.</p>;
		}

		// Smart Button inspector (handles Primary/Secondary/Success/Danger, Link URL, Premium SKU)
		if (item.type === ComponentType.Button) {
			const style = Number(item.style ?? ButtonStyle.Primary);
			return (
				<>
					<label htmlFor="prop-style">
						Style
						<StudioSelect
							id="prop-style"
							ariaLabel="Button style"
							value={String(style)}
							options={[
								{ value: String(ButtonStyle.Primary), label: 'Primary (Blurple)' },
								{ value: String(ButtonStyle.Secondary), label: 'Secondary (Gray)' },
								{ value: String(ButtonStyle.Success), label: 'Success (Green)' },
								{ value: String(ButtonStyle.Danger), label: 'Danger (Red)' },
								{ value: String(ButtonStyle.Link), label: 'Link (URL)' },
								{ value: String(ButtonStyle.Premium), label: 'Premium (SKU)' },
							]}
							onChange={(val) => change(update(doc, path, setButtonStyle(item, Number(val))))}
						/>
					</label>
					{style !== ButtonStyle.Premium && (
						<label htmlFor="prop-label">
							Label
							<input
								id="prop-label"
								maxLength={80}
								value={String(item.label ?? '')}
								onChange={(e) => edit('label', e.target.value)}
							/>
						</label>
					)}
					{style === ButtonStyle.Link ? (
						<label htmlFor="prop-url">
							URL
							<input
								id="prop-url"
								type="url"
								maxLength={512}
								placeholder="https://discord.com"
								value={String(item.url ?? '')}
								onChange={(e) => edit('url', e.target.value)}
							/>
						</label>
					) : style === ButtonStyle.Premium ? (
						<label htmlFor="prop-sku_id">
							SKU ID
							<input
								id="prop-sku_id"
								placeholder="123456789012345678"
								value={String(item.sku_id ?? '')}
								onChange={(e) => edit('sku_id', e.target.value)}
							/>
						</label>
					) : (
						<label htmlFor="prop-custom_id">
							Custom ID
							<input
								id="prop-custom_id"
								maxLength={100}
								value={String(item.custom_id ?? '')}
								onChange={(e) => edit('custom_id', e.target.value)}
							/>
						</label>
					)}
					<label htmlFor="prop-disabled">
						Disabled
						<input
							id="prop-disabled"
							type="checkbox"
							checked={Boolean(item.disabled)}
							onChange={(e) => editOptionalBool('disabled', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart MenuActionItem inspector
		if (item.type === ComponentType.MenuActionItem) {
			const style = Number(item.style ?? MenuActionItemStyle.Default);
			return (
				<>
					<label htmlFor="prop-style">
						Style
						<StudioSelect
							id="prop-style"
							ariaLabel="Action style"
							value={String(style)}
							options={[
								{ value: String(MenuActionItemStyle.Default), label: 'Default' },
								{ value: String(MenuActionItemStyle.Danger), label: 'Danger' },
								{ value: String(MenuActionItemStyle.Link), label: 'Link (URL)' },
							]}
							onChange={(val) =>
								change(update(doc, path, setMenuActionItemStyle(item, Number(val))))
							}
						/>
					</label>
					<label htmlFor="prop-label">
						Label
						<input
							id="prop-label"
							maxLength={80}
							value={String(item.label ?? '')}
							onChange={(e) => edit('label', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<input
							id="prop-description"
							maxLength={100}
							placeholder="Optional description"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
					{style === MenuActionItemStyle.Link ? (
						<label htmlFor="prop-url">
							URL
							<input
								id="prop-url"
								type="url"
								maxLength={512}
								placeholder="https://discord.com"
								value={String(item.url ?? '')}
								onChange={(e) => edit('url', e.target.value)}
							/>
						</label>
					) : (
						<label htmlFor="prop-custom_id">
							Custom ID
							<input
								id="prop-custom_id"
								maxLength={100}
								value={String(item.custom_id ?? '')}
								onChange={(e) => edit('custom_id', e.target.value)}
							/>
						</label>
					)}
					<label htmlFor="prop-disabled">
						Disabled
						<input
							id="prop-disabled"
							type="checkbox"
							checked={Boolean(item.disabled)}
							onChange={(e) => editOptionalBool('disabled', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart Separator inspector
		if (item.type === ComponentType.Separator) {
			return (
				<>
					<label htmlFor="prop-spacing">
						Spacing
						<StudioSelect
							id="prop-spacing"
							ariaLabel="Separator spacing"
							value={String(item.spacing ?? 1)}
							options={[
								{ value: '1', label: 'Small' },
								{ value: '2', label: 'Large' },
							]}
							onChange={(val) => edit('spacing', Number(val))}
						/>
					</label>
					<label htmlFor="prop-divider">
						Divider line
						<input
							id="prop-divider"
							type="checkbox"
							checked={item.divider !== false}
							onChange={(e) => edit('divider', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart Section inspector (lets user swap accessory type safely!)
		if (item.type === ComponentType.Section) {
			const accKind = getSectionAccessoryKind(item);
			return (
				<>
					<label htmlFor="prop-accessory-kind">
						Accessory type
						<StudioSelect
							id="prop-accessory-kind"
							ariaLabel="Accessory type"
							value={accKind}
							options={[
								{ value: 'thumbnail', label: 'Thumbnail' },
								{ value: 'button', label: 'Button' },
								{ value: 'linkButton', label: 'URL Button' },
								{ value: 'overflow', label: 'Overflow Menu' },
							]}
							onChange={(val) => {
								const kind = val as 'thumbnail' | 'button' | 'linkButton' | 'overflow';
								edit('accessory', createSectionAccessory(kind));
							}}
						/>
					</label>
					<p>Select a child TextDisplay or the accessory in Layers to edit its fields.</p>
				</>
			);
		}

		// Smart Thumbnail inspector
		if (item.type === ComponentType.Thumbnail) {
			return (
				<>
					<label htmlFor="prop-media">
						Media URL
						<input
							id="prop-media"
							value={String(get(item, ['media', 'url']) ?? '')}
							onChange={(e) =>
								edit('media', { ...(record(item.media) ? item.media : {}), url: e.target.value })
							}
						/>
					</label>
					<label htmlFor="prop-size">
						Size
						<StudioSelect
							id="prop-size"
							ariaLabel="Thumbnail size"
							value={String(item.size ?? 0)}
							options={[
								{ value: '0', label: 'Large (responsive)' },
								{ value: '1', label: 'Large' },
								{ value: '2', label: 'Medium (responsive)' },
								{ value: '3', label: 'Medium' },
								{ value: '4', label: 'Small' },
							]}
							onChange={(val) => edit('size', Number(val))}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<input
							id="prop-description"
							maxLength={1024}
							placeholder="Alt text"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-spoiler">
						Spoiler
						<input
							id="prop-spoiler"
							type="checkbox"
							checked={Boolean(item.spoiler)}
							onChange={(e) => editOptionalBool('spoiler', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart Container inspector
		if (item.type === ComponentType.Container) {
			const hasAccent = typeof item.accent_color === 'number';
			return (
				<>
					<label htmlFor="prop-accent-enabled">
						Accent bar
						<input
							id="prop-accent-enabled"
							type="checkbox"
							checked={hasAccent}
							onChange={(e) => {
								const copy = structuredClone(item);
								if (e.target.checked) copy.accent_color = 5793266;
								else delete copy.accent_color;
								change(update(doc, path, copy));
							}}
						/>
					</label>
					{hasAccent && (
						<label htmlFor="prop-accent_color">
							Accent color
							<input
								id="prop-accent_color"
								type="color"
								value={`#${Number(item.accent_color).toString(16).padStart(6, '0')}`}
								onChange={(e) => edit('accent_color', Number.parseInt(e.target.value.slice(1), 16))}
							/>
						</label>
					)}
					<label htmlFor="prop-spoiler">
						Spoiler
						<input
							id="prop-spoiler"
							type="checkbox"
							checked={Boolean(item.spoiler)}
							onChange={(e) => editOptionalBool('spoiler', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart TextInput inspector
		if (item.type === ComponentType.TextInput) {
			return (
				<>
					<label htmlFor="prop-style">
						Style
						<StudioSelect
							id="prop-style"
							ariaLabel="Input style"
							value={String(item.style ?? 1)}
							options={[
								{ value: '1', label: 'Short (single line)' },
								{ value: '2', label: 'Paragraph (multi-line)' },
							]}
							onChange={(val) => edit('style', Number(val))}
						/>
					</label>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-placeholder">
						Placeholder
						<input
							id="prop-placeholder"
							maxLength={100}
							placeholder="Placeholder text"
							value={String(item.placeholder ?? '')}
							onChange={(e) => editOptionalString('placeholder', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-required">
						Required
						<input
							id="prop-required"
							type="checkbox"
							checked={item.required !== false}
							onChange={(e) => edit('required', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart TextDisplay inspector (keeps #prop-content ID!)
		if (item.type === ComponentType.TextDisplay) {
			return (
				<label htmlFor="prop-content">
					Content
					<textarea
						id="prop-content"
						rows={6}
						maxLength={4000}
						value={String(item.content ?? '')}
						onChange={(e) => edit('content', e.target.value)}
					/>
				</label>
			);
		}

		// Smart Select menu inspector (context-aware: disabled in messages, required in modals)
		if (
			item.type === ComponentType.StringSelect ||
			item.type === ComponentType.UserSelect ||
			item.type === ComponentType.RoleSelect ||
			item.type === ComponentType.MentionableSelect ||
			item.type === ComponentType.ChannelSelect
		) {
			const maxCap =
				item.type === ComponentType.StringSelect && list(item.options)
					? Math.max(1, item.options.length)
					: 25;
			const minVal = typeof item.min_values === 'number' ? item.min_values : 1;
			const maxVal = typeof item.max_values === 'number' ? item.max_values : 1;
			const updateRange = (key: 'min_values' | 'max_values', raw: number) => {
				if (!Number.isFinite(raw)) return;
				const minLimit = key === 'min_values' ? 0 : 1;
				const clamped = Math.max(minLimit, Math.min(maxCap, Math.round(raw)));
				const copy = structuredClone(item);
				copy[key] = clamped;
				const nextMin = typeof copy.min_values === 'number' ? copy.min_values : 1;
				const nextMax = typeof copy.max_values === 'number' ? copy.max_values : 1;
				if (nextMin > nextMax) {
					if (key === 'min_values') copy.max_values = clamped;
					else copy.min_values = clamped;
				}
				if (form && copy.min_values === 0) copy.required = false;
				change(update(doc, path, copy));
			};
			return (
				<>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-placeholder">
						Placeholder
						<input
							id="prop-placeholder"
							maxLength={150}
							placeholder="Optional placeholder"
							value={String(item.placeholder ?? '')}
							onChange={(e) => editOptionalString('placeholder', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-min_values">
						Min values
						<input
							id="prop-min_values"
							type="number"
							min={0}
							max={maxCap}
							value={minVal}
							onChange={(e) => updateRange('min_values', Number(e.target.value))}
						/>
					</label>
					<label htmlFor="prop-max_values">
						Max values
						<input
							id="prop-max_values"
							type="number"
							min={1}
							max={maxCap}
							value={maxVal}
							onChange={(e) => updateRange('max_values', Number(e.target.value))}
						/>
					</label>
					{form ? (
						<label htmlFor="prop-required">
							Required
							<input
								id="prop-required"
								type="checkbox"
								checked={item.required !== false}
								onChange={(e) => {
									const copy = structuredClone(item);
									copy.required = e.target.checked;
									if (e.target.checked && copy.min_values === 0) copy.min_values = 1;
									change(update(doc, path, copy));
								}}
							/>
						</label>
					) : (
						<label htmlFor="prop-disabled">
							Disabled
							<input
								id="prop-disabled"
								type="checkbox"
								checked={Boolean(item.disabled)}
								onChange={(e) => editOptionalBool('disabled', e.target.checked)}
							/>
						</label>
					)}
				</>
			);
		}

		// Smart Label inspector (Modals)
		if (item.type === ComponentType.Label) {
			return (
				<>
					<label htmlFor="prop-label">
						Label
						<input
							id="prop-label"
							maxLength={45}
							value={String(item.label ?? '')}
							onChange={(e) => edit('label', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<input
							id="prop-description"
							maxLength={100}
							placeholder="Optional helper text"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
				</>
			);
		}

		// Smart FileUpload inspector (Modals)
		if (item.type === ComponentType.FileUpload) {
			const minVal = typeof item.min_values === 'number' ? item.min_values : 1;
			const maxVal = typeof item.max_values === 'number' ? item.max_values : 1;
			const updateRange = (key: 'min_values' | 'max_values', raw: number) => {
				if (!Number.isFinite(raw)) return;
				const clamped = Math.max(key === 'min_values' ? 0 : 1, Math.min(10, Math.round(raw)));
				const copy = structuredClone(item);
				copy[key] = clamped;
				const nextMin = typeof copy.min_values === 'number' ? copy.min_values : 1;
				const nextMax = typeof copy.max_values === 'number' ? copy.max_values : 1;
				if (nextMin > nextMax) {
					if (key === 'min_values') copy.max_values = clamped;
					else copy.min_values = clamped;
				}
				if (copy.min_values === 0) copy.required = false;
				change(update(doc, path, copy));
			};
			return (
				<>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-min_values">
						Min files
						<input
							id="prop-min_values"
							type="number"
							min={0}
							max={10}
							value={minVal}
							onChange={(e) => updateRange('min_values', Number(e.target.value))}
						/>
					</label>
					<label htmlFor="prop-max_values">
						Max files
						<input
							id="prop-max_values"
							type="number"
							min={1}
							max={10}
							value={maxVal}
							onChange={(e) => updateRange('max_values', Number(e.target.value))}
						/>
					</label>
					<label htmlFor="prop-required">
						Required
						<input
							id="prop-required"
							type="checkbox"
							checked={item.required !== false}
							onChange={(e) => {
								const copy = structuredClone(item);
								copy.required = e.target.checked;
								if (e.target.checked && copy.min_values === 0) copy.min_values = 1;
								change(update(doc, path, copy));
							}}
						/>
					</label>
				</>
			);
		}

		// Smart RadioGroup inspector (Modals)
		if (item.type === ComponentType.RadioGroup) {
			return (
				<>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-required">
						Required
						<input
							id="prop-required"
							type="checkbox"
							checked={item.required !== false}
							onChange={(e) => edit('required', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart CheckboxGroup inspector (Modals)
		if (item.type === ComponentType.CheckboxGroup) {
			const maxCap = list(item.options) ? Math.min(10, Math.max(1, item.options.length)) : 10;
			const minVal = typeof item.min_values === 'number' ? item.min_values : 1;
			const maxVal = typeof item.max_values === 'number' ? item.max_values : maxCap;
			const updateRange = (key: 'min_values' | 'max_values', raw: number) => {
				if (!Number.isFinite(raw)) return;
				const clamped = Math.max(key === 'min_values' ? 0 : 1, Math.min(maxCap, Math.round(raw)));
				const copy = structuredClone(item);
				copy[key] = clamped;
				const nextMin = typeof copy.min_values === 'number' ? copy.min_values : 1;
				const nextMax = typeof copy.max_values === 'number' ? copy.max_values : maxCap;
				if (nextMin > nextMax) {
					if (key === 'min_values') copy.max_values = clamped;
					else copy.min_values = clamped;
				}
				if (copy.min_values === 0) copy.required = false;
				change(update(doc, path, copy));
			};
			return (
				<>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-min_values">
						Min selections
						<input
							id="prop-min_values"
							type="number"
							min={0}
							max={maxCap}
							value={minVal}
							onChange={(e) => updateRange('min_values', Number(e.target.value))}
						/>
					</label>
					<label htmlFor="prop-max_values">
						Max selections
						<input
							id="prop-max_values"
							type="number"
							min={1}
							max={maxCap}
							value={maxVal}
							onChange={(e) => updateRange('max_values', Number(e.target.value))}
						/>
					</label>
					<label htmlFor="prop-required">
						Required
						<input
							id="prop-required"
							type="checkbox"
							checked={item.required !== false}
							onChange={(e) => {
								const copy = structuredClone(item);
								copy.required = e.target.checked;
								if (e.target.checked && copy.min_values === 0) copy.min_values = 1;
								change(update(doc, path, copy));
							}}
						/>
					</label>
				</>
			);
		}

		// Smart Checkbox inspector (Modals)
		if (item.type === ComponentType.Checkbox) {
			return (
				<>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-default">
						Checked by default
						<input
							id="prop-default"
							type="checkbox"
							checked={Boolean(item.default)}
							onChange={(e) => editOptionalBool('default', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart ColorPicker inspector (Modals)
		if (item.type === ComponentType.ColorPicker) {
			const hasDefault = typeof item.default === 'number';
			return (
				<>
					<label htmlFor="prop-custom_id">
						Custom ID
						<input
							id="prop-custom_id"
							maxLength={100}
							value={String(item.custom_id ?? '')}
							onChange={(e) => edit('custom_id', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-required">
						Required
						<input
							id="prop-required"
							type="checkbox"
							checked={item.required !== false}
							onChange={(e) => edit('required', e.target.checked)}
						/>
					</label>
					<label htmlFor="prop-default-enabled">
						Default color
						<input
							id="prop-default-enabled"
							type="checkbox"
							checked={hasDefault}
							onChange={(e) => {
								const copy = structuredClone(item);
								if (e.target.checked) copy.default = 5793266;
								else delete copy.default;
								change(update(doc, path, copy));
							}}
						/>
					</label>
					{hasDefault && (
						<label htmlFor="prop-default">
							Color value
							<input
								id="prop-default"
								type="color"
								value={`#${Number(item.default).toString(16).padStart(6, '0')}`}
								onChange={(e) => edit('default', Number.parseInt(e.target.value.slice(1), 16))}
							/>
						</label>
					)}
				</>
			);
		}

		// Smart File inspector (Components V2)
		if (item.type === ComponentType.File) {
			return (
				<>
					<label htmlFor="prop-file-url">
						File URL (attachment://)
						<input
							id="prop-file-url"
							placeholder="attachment://report.txt"
							value={String(get(item, ['file', 'url']) ?? '')}
							onChange={(e) =>
								edit('file', { ...(record(item.file) ? item.file : {}), url: e.target.value })
							}
						/>
					</label>
					<label htmlFor="prop-spoiler">
						Spoiler
						<input
							id="prop-spoiler"
							type="checkbox"
							checked={Boolean(item.spoiler)}
							onChange={(e) => editOptionalBool('spoiler', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart CollapsibleItem inspector
		if (path.at(-2) === 'items' && list(item.components)) {
			return (
				<>
					<label htmlFor="prop-label">
						Label
						<input
							id="prop-label"
							maxLength={100}
							value={String(item.label ?? '')}
							onChange={(e) => edit('label', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<input
							id="prop-description"
							maxLength={100}
							placeholder="Optional subtitle"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-expanded">
						Expanded by default
						<input
							id="prop-expanded"
							type="checkbox"
							checked={Boolean(item.expanded)}
							onChange={(e) => editOptionalBool('expanded', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart GalleryItem inspector
		if (path.at(-2) === 'items' && record(item.media)) {
			const media = item.media;
			return (
				<>
					<label htmlFor="prop-media-url">
						Media URL
						<input
							id="prop-media-url"
							value={String(media.url ?? '')}
							onChange={(e) => edit('media', { ...media, url: e.target.value })}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<input
							id="prop-description"
							maxLength={1024}
							placeholder="Alt text"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-spoiler">
						Spoiler
						<input
							id="prop-spoiler"
							type="checkbox"
							checked={Boolean(item.spoiler)}
							onChange={(e) => editOptionalBool('spoiler', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Smart OverflowGroup inspector
		if (path.at(-2) === 'groups') {
			return (
				<label htmlFor="prop-label">
					Group label
					<input
						id="prop-label"
						maxLength={80}
						placeholder="Optional group heading"
						value={String(item.label ?? '')}
						onChange={(e) => editOptionalString('label', e.target.value)}
					/>
				</label>
			);
		}

		// Smart Option inspector (StringSelect, RadioGroup, CheckboxGroup)
		if (path.at(-2) === 'options') {
			const parentComp = get(doc, path.slice(0, -2));
			const isRadioParent = record(parentComp) && parentComp.type === ComponentType.RadioGroup;
			return (
				<>
					<label htmlFor="prop-label">
						Label
						<input
							id="prop-label"
							maxLength={100}
							value={String(item.label ?? '')}
							onChange={(e) => edit('label', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-value">
						Value
						<input
							id="prop-value"
							maxLength={100}
							value={String(item.value ?? '')}
							onChange={(e) => edit('value', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<input
							id="prop-description"
							maxLength={100}
							placeholder="Optional description"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-default">
						Selected by default
						<input
							id="prop-default"
							type="checkbox"
							checked={Boolean(item.default)}
							onChange={(e) => {
								if (isRadioParent && e.target.checked && list(siblings)) {
									const nextOpts = siblings.map((opt, optIdx) => {
										if (!record(opt)) return opt;
										const clone = structuredClone(opt);
										if (optIdx === index) clone.default = true;
										else delete clone.default;
										return clone;
									});
									change(update(doc, path.slice(0, -1), nextOpts));
									return;
								}
								editOptionalBool('default', e.target.checked);
							}}
						/>
					</label>
				</>
			);
		}

		// Smart Embed inspector (Classic messages)
		if (path.length === 2 && path[0] === 'embeds') {
			const hasColor = typeof item.color === 'number';
			const editNestedUrl = (key: 'image' | 'thumbnail', url: string) => {
				const copy = structuredClone(item);
				if (!url.trim()) delete copy[key];
				else copy[key] = { ...(record(copy[key]) ? copy[key] : {}), url };
				change(update(doc, path, copy));
			};
			return (
				<>
					<label htmlFor="prop-title">
						Title
						<input
							id="prop-title"
							maxLength={256}
							placeholder="Optional title"
							value={String(item.title ?? '')}
							onChange={(e) => editOptionalString('title', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-description">
						Description
						<textarea
							id="prop-description"
							rows={4}
							maxLength={4096}
							placeholder="Optional embed body"
							value={String(item.description ?? '')}
							onChange={(e) => editOptionalString('description', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-url">
						Title URL
						<input
							id="prop-url"
							type="url"
							placeholder="https://discord.com"
							value={String(item.url ?? '')}
							onChange={(e) => editOptionalString('url', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-color-enabled">
						Accent bar
						<input
							id="prop-color-enabled"
							type="checkbox"
							checked={hasColor}
							onChange={(e) => {
								const copy = structuredClone(item);
								if (e.target.checked) copy.color = 5793266;
								else delete copy.color;
								change(update(doc, path, copy));
							}}
						/>
					</label>
					{hasColor && (
						<label htmlFor="prop-color">
							Color
							<input
								id="prop-color"
								type="color"
								value={`#${Number(item.color).toString(16).padStart(6, '0')}`}
								onChange={(e) => edit('color', Number.parseInt(e.target.value.slice(1), 16))}
							/>
						</label>
					)}
					<label htmlFor="prop-footer">
						Footer text
						<input
							id="prop-footer"
							maxLength={2048}
							placeholder="Optional footer"
							value={String(get(item, ['footer', 'text']) ?? '')}
							onChange={(e) => {
								const copy = structuredClone(item);
								if (!e.target.value) delete copy.footer;
								else
									copy.footer = {
										...(record(copy.footer) ? copy.footer : {}),
										text: e.target.value,
									};
								change(update(doc, path, copy));
							}}
						/>
					</label>
					<label htmlFor="prop-image-url">
						Image URL
						<input
							id="prop-image-url"
							placeholder="https://... or attachment://..."
							value={String(get(item, ['image', 'url']) ?? '')}
							onChange={(e) => editNestedUrl('image', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-thumbnail-url">
						Thumbnail URL
						<input
							id="prop-thumbnail-url"
							placeholder="https://... or attachment://..."
							value={String(get(item, ['thumbnail', 'url']) ?? '')}
							onChange={(e) => editNestedUrl('thumbnail', e.target.value)}
						/>
					</label>
				</>
			);
		}

		// Smart EmbedField inspector
		if (path.at(-2) === 'fields') {
			return (
				<>
					<label htmlFor="prop-name">
						Name
						<input
							id="prop-name"
							maxLength={256}
							value={String(item.name ?? '')}
							onChange={(e) => edit('name', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-value">
						Value
						<textarea
							id="prop-value"
							rows={3}
							maxLength={1024}
							value={String(item.value ?? '')}
							onChange={(e) => edit('value', e.target.value)}
						/>
					</label>
					<label htmlFor="prop-inline">
						Inline
						<input
							id="prop-inline"
							type="checkbox"
							checked={Boolean(item.inline)}
							onChange={(e) => edit('inline', e.target.checked)}
						/>
					</label>
				</>
			);
		}

		// Generic safe fields for remaining components (CollapsibleItem, Embed, Option, Select, Label, etc.)
		const fields = Object.entries(item).filter(
			([k, v]) =>
				k !== 'type' && k !== 'flags' && ['number', 'string', 'boolean'].includes(typeof v),
		);

		return (
			<>
				{fields.map(([key, v]) => (
					<label key={key} htmlFor={`prop-${key}`}>
						{key.replaceAll('_', ' ')}
						{typeof v === 'boolean' ? (
							<input
								id={`prop-${key}`}
								type="checkbox"
								checked={v}
								onChange={(e) => edit(key, e.target.checked)}
							/>
						) : typeof v === 'number' ? (
							key.includes('color') || (item.type === 28 && key === 'default') ? (
								<input
									id={`prop-${key}`}
									type="color"
									value={`#${v.toString(16).padStart(6, '0')}`}
									onChange={(e) => edit(key, Number.parseInt(e.target.value.slice(1), 16))}
								/>
							) : (
								<input
									id={`prop-${key}`}
									type="number"
									min={key === 'min_values' ? 0 : key === 'max_values' ? 1 : undefined}
									max={
										key === 'min_values' || key === 'max_values'
											? list(item.options)
												? item.options.length
												: 25
											: undefined
									}
									value={v}
									onChange={(e) => {
										const raw = Number(e.target.value);
										if (!Number.isFinite(raw)) return;
										if (key === 'min_values' || key === 'max_values') {
											const maxLimit = list(item.options) ? item.options.length : 25;
											const minLimit = key === 'min_values' ? 0 : 1;
											const clamped = Math.max(minLimit, Math.min(maxLimit, Math.round(raw)));
											const copy = structuredClone(item);
											copy[key] = clamped;
											if (
												typeof copy.min_values === 'number' &&
												typeof copy.max_values === 'number' &&
												copy.min_values > copy.max_values
											) {
												if (key === 'min_values') copy.max_values = clamped;
												else copy.min_values = clamped;
											}
											change(update(doc, path, copy));
											return;
										}
										edit(key, raw);
									}}
								/>
							)
						) : (
							<textarea
								id={`prop-${key}`}
								rows={key === 'content' || key === 'description' ? 5 : 2}
								value={String(v)}
								onChange={(e) => edit(key, e.target.value)}
							/>
						)}
					</label>
				))}
				{record(item.media) && (
					<label htmlFor="prop-media-url">
						Media URL
						<input
							id="prop-media-url"
							value={String(item.media.url ?? '')}
							onChange={(e) => edit('media', { url: e.target.value })}
						/>
					</label>
				)}
				{record(item.file) && (
					<label htmlFor="prop-file-url">
						File URL
						<input
							id="prop-file-url"
							value={String(item.file.url ?? '')}
							onChange={(e) => edit('file', { url: e.target.value })}
						/>
					</label>
				)}
				{!fields.length && !record(item.media) && !record(item.file) && (
					<p>Select a child layer or edit the JSON to change its contents.</p>
				)}
			</>
		);
	}

	const rootDropAttr =
		dragState?.overPath && dragState.overPath.length === 0
			? dragState.valid
				? 'inside'
				: 'invalid'
			: undefined;

	return (
		<div className="studio">
			<header className="mast">
				<a href={base}>
					<img alt="" width="31" src={`${base}logo.png`} />
					CordKit <span>Studio</span>
				</a>
				<div className="toolbar">
					<button
						type="button"
						aria-pressed={creatingNew}
						title="Build a new message or modal interactively"
						onClick={() => {
							setStageView('preview');
							setCreatingNew((openNow) => !openNow);
						}}
					>
						+ New
					</button>
					<StudioSelect
						ariaLabel="Load template"
						value=""
						placeholder="Templates"
						groups={[
							{
								label: 'Templates',
								options: Object.keys(templates).map((name) => ({ value: name, label: name })),
							},
							{
								label: 'Start empty',
								options: Object.keys(emptyTemplates).map((name) => ({ value: name, label: name })),
							},
						]}
						onChange={(picked) => {
							const pickedDoc = templates[picked] ?? emptyTemplates[picked];
							if (!pickedDoc) return;
							const next = { doc: structuredClone(pickedDoc), theme };
							setTemplateName(picked);
							setCreatingNew(false);
							commit(next, []);
							saveBase(next);
							split(false);
							if (stageView === 'json') {
								setJsonDraft(JSON.stringify(next.doc, null, 2));
								setJsonDraftError('');
							}
						}}
					/>
					<button type="button" onClick={() => history(true)} disabled={!past.length}>
						↶ Undo
					</button>
					<button type="button" onClick={() => history(false)} disabled={!future.length}>
						↷ Redo
					</button>
					<button
						type="button"
						title={`Reset components to "${templateName}" default`}
						onClick={resetToTemplate}
					>
						↺ Reset
					</button>
				</div>
				<div className="toolbar">
					<small>{persist ? 'Saved locally' : 'Session only'}</small>
					<button type="button" onClick={() => open('Import')}>
						Import
					</button>
					<button type="button" className="primary" onClick={() => open('Export')}>
						Export ↗
					</button>
				</div>
			</header>
			<main className="workspace">
				<aside className="layers">
					<div className="layers-head">
						<h2>
							Layers <span className="layer-count">{tree.length}</span>
						</h2>
						<button
							type="button"
							className="layer-clear"
							title="Clear components to a minimal blank starter"
							onClick={clearComponents}
						>
							Clear
						</button>
					</div>
					<div className="layer-tree" ref={layerTreeRef}>
						<button
							type="button"
							className="layer layer-root"
							data-active={!path.length}
							data-drop={rootDropAttr}
							onClick={() => pick([])}
							onDragOver={(e) => {
								const from = drag.current;
								if (!from) return;
								const plan = planMove(doc, from, [], 'inside');
								if (plan.ok) {
									e.preventDefault();
									e.dataTransfer.dropEffect = 'move';
								}
								updateDragFeedback({
									from,
									overPath: [],
									position: 'inside',
									valid: plan.ok,
									...(plan.reason && { reason: plan.reason }),
								});
							}}
							onDrop={(e) => {
								e.preventDefault();
								const from = drag.current;
								if (from) executeDrop(from, [], 'inside');
							}}
						>
							<span className="layer-badge" data-kind="ROOT" aria-hidden="true">
								{form ? 'FRM' : classic ? 'MSG' : 'V2'}
							</span>
							<span className="layer-name">
								{form ? 'Modal' : classic ? 'Message' : 'Components V2'}
							</span>
						</button>
						{tree.map((n) => {
							const isDragging = Boolean(dragState?.from && equalPath(dragState.from, n.path));
							const isOver = Boolean(dragState?.overPath && equalPath(dragState.overPath, n.path));
							const dropAttr = isOver
								? dragState?.valid
									? dragState.position
									: 'invalid'
								: undefined;
							return (
								<button
									type="button"
									className="layer"
									key={JSON.stringify(n.path)}
									data-active={equalPath(path, n.path)}
									data-depth={n.depth}
									data-movable={n.movable}
									data-dragging={isDragging || undefined}
									data-drop={dropAttr}
									style={{ marginLeft: Math.max(0, (n.depth - 1) * 14) }}
									draggable={n.movable}
									onDragStart={(e) => {
										if (!n.movable) {
											e.preventDefault();
											return;
										}
										drag.current = n.path;
										e.dataTransfer.effectAllowed = 'move';
										e.dataTransfer.setData('text/plain', n.label);
										updateDragFeedback({ from: n.path });
									}}
									onDragEnd={clearDrag}
									onDragOver={(e) => {
										const from = drag.current;
										if (!from || equalPath(from, n.path)) return;
										const pos = computeLayerDrop(e, n, from);
										const plan = planMove(doc, from, n.path, pos);
										if (plan.ok) {
											e.preventDefault();
											e.dataTransfer.dropEffect = 'move';
										}
										updateDragFeedback({
											from,
											overPath: n.path,
											position: pos,
											valid: plan.ok,
											...(plan.reason && { reason: plan.reason }),
										});
									}}
									onDrop={(e) => {
										e.preventDefault();
										const from = drag.current;
										if (!from || equalPath(from, n.path)) {
											clearDrag();
											return;
										}
										const pos = computeLayerDrop(e, n, from);
										executeDrop(from, n.path, pos);
									}}
									onClick={() => pick(n.path)}
								>
									<span
										className={n.movable ? 'layer-grip' : 'layer-pin'}
										aria-hidden="true"
										title={n.movable ? 'Drag to reorder or move' : 'Fixed component slot'}
									>
										{n.movable ? '⠿' : '◦'}
									</span>
									<span className="layer-badge" data-kind={n.badge} aria-hidden="true">
										{n.badge}
									</span>
									<span className="layer-main">
										<span className="layer-name">{n.label}</span>
										{n.preview && <span className="layer-preview">{n.preview}</span>}
									</span>
								</button>
							);
						})}
					</div>
					<h2>{addContext.heading}</h2>
					<div className="palette">
						{addContext.options.map((opt) => (
							<button
								type="button"
								key={opt.key}
								disabled={!opt.enabled}
								title={opt.enabled ? `Add ${opt.label}` : opt.reason}
								onClick={() => addAt(opt.create(), opt.targetPath)}
							>
								+ {opt.label}
							</button>
						))}
					</div>
					{classic && (
						<button
							type="button"
							className="convert"
							onClick={() => {
								const result = migrate(doc);
								saveBase(project);
								change(result.message, [], result.warnings.join(' '));
								split(true);
							}}
						>
							Convert to V2 →
						</button>
					)}
				</aside>
				<section className="stage">
					<div className="stage-tools toolbar">
						<div className="stage-switch">
							<button
								type="button"
								aria-pressed={stageView === 'preview' && !creatingNew}
								onClick={() => {
									setCreatingNew(false);
									setStageView('preview');
								}}
							>
								Preview
							</button>
							<button
								type="button"
								aria-pressed={stageView === 'json' && !creatingNew}
								onClick={() => {
									setCreatingNew(false);
									openJsonStage();
								}}
							>
								JSON
							</button>
						</div>
						{stageView === 'preview' ? (
							<>
								<button type="button" aria-pressed={!mobile} onClick={() => phone(false)}>
									Desktop
								</button>
								<button type="button" aria-pressed={mobile} onClick={() => phone(true)}>
									Mobile
								</button>
								{mobile && (
									<StudioSelect
										ariaLabel="Viewport width"
										value={String(width)}
										options={[320, 360, 390, 430].map((w) => ({
											value: String(w),
											label: `${w} px`,
										}))}
										onChange={(val) => resize(Number(val))}
									/>
								)}
								<button type="button" aria-pressed={compare} onClick={() => split(!compare)}>
									Compare
								</button>
								<button
									type="button"
									title="Save current preview as comparison reference"
									onClick={() => {
										saveBase(project);
										notify('Comparison reference saved.');
									}}
								>
									Set reference
								</button>
								<span className="stage-hint">Click to select · Drag to reorder</span>
							</>
						) : (
							<>
								<button type="button" className="primary" onClick={() => applyJsonStage()}>
									Apply JSON
								</button>
								<button
									type="button"
									onClick={() => {
										try {
											const formatted = JSON.stringify(JSON.parse(jsonDraft), null, 2);
											setJsonDraft(formatted);
											setJsonDraftError('');
										} catch (e) {
											setJsonDraftError(e instanceof Error ? e.message : 'Invalid JSON.');
										}
									}}
								>
									Format
								</button>
								<button
									type="button"
									onClick={async () => {
										try {
											await navigator.clipboard.writeText(jsonDraft);
											notify('Copied JSON.');
										} catch {
											notify('Select the JSON and copy it manually.');
										}
									}}
								>
									Copy
								</button>
								<button
									type="button"
									onClick={() => {
										setJsonDraft(JSON.stringify(doc, null, 2));
										setJsonDraftError('');
									}}
								>
									Sync from preview
								</button>
							</>
						)}
					</div>
					<div className="canvas">
						{stageView === 'json' ? (
							<div className="json-stage">
								<textarea
									aria-label="Live Discord JSON editor"
									spellCheck={false}
									value={jsonDraft}
									onChange={(e) => {
										const nextText = e.target.value;
										setJsonDraft(nextText);
										try {
											parseProject(nextText);
											setJsonDraftError('');
										} catch (err) {
											setJsonDraftError(err instanceof Error ? err.message : 'Invalid JSON.');
										}
									}}
									onKeyDown={(e) => {
										if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
											e.preventDefault();
											applyJsonStage();
										}
									}}
								/>
								{jsonDraftError && <p className="issue">{jsonDraftError}</p>}
							</div>
						) : (
							<>
								{compare && (
									<div className="sample" style={{ maxWidth: mobile ? width : 730 }}>
										<small>Before</small>
										<Preview {...baseline} />
									</div>
								)}
								<div className="sample" style={{ maxWidth: mobile ? width : 730 }}>
									{compare && <small>Current</small>}
									{creatingNew || isEmptyDoc(doc) ? (
										<NewBuilder
											key={`${creatingNew ? 'new' : 'empty'}-${form ? 'modal' : classic ? 'classic' : 'v2'}`}
											initialMode={form ? 'modal' : classic ? 'classic' : 'v2'}
											isModalOverlay={creatingNew}
											quickOptions={addContext.options}
											onQuickAdd={(opt) => addAt(opt.create(), opt.targetPath)}
											onCreate={(nextDoc, label) => {
												const nextProject = { doc: nextDoc, theme };
												setCreatingNew(false);
												commit(nextProject, [], `Created ${label}.`);
												saveBase(nextProject);
												split(false);
											}}
											{...(creatingNew && { onCancel: () => setCreatingNew(false) })}
										/>
									) : (
										<div ref={previewRef} className="preview-stage">
											<Preview {...project} />
										</div>
									)}
								</div>
							</>
						)}
					</div>
					<div className="validation" role="status">
						{dragState?.valid === false && dragState.reason ? (
							<div className="issue">{dragState.reason}</div>
						) : (
							<>
								{notice && !modal.current?.open && <p>{notice}</p>}
								{isEmptyDoc(doc) ? (
									<span className="empty-status">
										Empty canvas · Add a component before exporting to Discord
									</span>
								) : errors.length ? (
									[...new Set(errors)].map((e) => (
										<div className="issue" key={e}>
											{e}
										</div>
									))
								) : (
									<span>✓ No validation errors</span>
								)}
							</>
						)}
						<small> {new TextEncoder().encode(JSON.stringify(doc)).length} bytes</small>
					</div>
				</section>
				<aside className="inspector">
					<div className="toolbar">
						{['Properties', 'Theme'].map((tab) => (
							<button
								type="button"
								key={tab}
								aria-pressed={mode === tab}
								onClick={() => panel(tab)}
							>
								{tab}
							</button>
						))}
					</div>
					{mode === 'Properties' ? (
						<>
							<h2>
								{active?.label ?? 'Message'}
								<button type="button" onClick={() => open('Edit JSON')}>
									Edit JSON
								</button>
							</h2>
							<code>{path.join('.') || 'root'}</code>
							{renderSmartProperties()}
							{list(siblings) && typeof index === 'number' && (
								<div className="palette">
									<button type="button" disabled={index === 0} onClick={() => shift(-1)}>
										↑ Up
									</button>
									<button
										type="button"
										disabled={index === siblings.length - 1}
										onClick={() => shift(1)}
									>
										↓ Down
									</button>
									<button
										type="button"
										disabled={!canDuplicateCheck.ok}
										title={canDuplicateCheck.ok ? 'Duplicate layer' : canDuplicateCheck.reason}
										onClick={handleDuplicate}
									>
										Duplicate
									</button>
									<button type="button" onClick={() => copy(item)}>
										Copy layer
									</button>
									<button
										type="button"
										className="issue"
										disabled={!deleteCheck.ok}
										title={deleteCheck.ok ? 'Delete layer' : deleteCheck.reason}
										onClick={() => {
											if (!deleteCheck.ok) {
												notify(deleteCheck.reason ?? 'Cannot delete this component.');
												return;
											}
											const remaining = siblings.filter((_, i) => i !== index);
											if (
												classic &&
												siblingParent.length === 1 &&
												siblingParent[0] === 'components' &&
												remaining.length === 0
											) {
												const copy = structuredClone(doc);
												delete copy.components;
												change(copy, []);
											} else {
												change(update(doc, siblingParent, remaining), []);
											}
										}}
									>
										Delete
									</button>
								</div>
							)}
							{clip && (
								<button
									type="button"
									disabled={!pastePlan?.check.ok}
									title={pastePlan?.check.ok ? 'Paste copied layer' : pastePlan?.check.reason}
									onClick={handlePaste}
								>
									Paste layer
								</button>
							)}
						</>
					) : (
						<>
							<label htmlFor="prop-base-theme">
								Base theme
								<StudioSelect
									id="prop-base-theme"
									ariaLabel="Base theme"
									value={theme.extends}
									options={builtins.map((t) => ({
										value: t,
										label: t[0]?.toUpperCase() + t.slice(1),
									}))}
									onChange={(val) => replaceTheme({ ...theme, extends: val as ThemeName })}
								/>
							</label>
							{(['primary', 'background', 'card', 'text', 'muted', 'link'] as const).map((key) => (
								<label key={key}>
									{key}
									<input
										type="color"
										value={theme.colors?.[key] ?? defaults[key]}
										onChange={(e) =>
											replaceTheme({ ...theme, colors: { ...theme.colors, [key]: e.target.value } })
										}
									/>
								</label>
							))}
							<label>
								Font family
								<input
									value={theme.typography?.fontFamily ?? ''}
									placeholder="System default"
									onChange={(e) =>
										replaceTheme({
											...theme,
											typography: { ...theme.typography, fontFamily: e.target.value || undefined },
										})
									}
								/>
							</label>
							{(['fontSize', 'messageGap', 'padding', 'radius'] as const).map((key) => {
								const value =
									key === 'fontSize'
										? (theme.typography?.fontSize ?? 14)
										: key === 'radius'
											? (theme.radius ?? 8)
											: (theme.spacing?.[key] ?? (key === 'padding' ? 16 : 12));
								return (
									<label key={key}>
										{key} · {value}px
										<input
											type="range"
											min={key === 'fontSize' ? 10 : 0}
											max={40}
											value={value}
											onChange={(e) => {
												const n = Number(e.target.value);
												replaceTheme({
													...theme,
													...(key === 'fontSize'
														? { typography: { ...theme.typography, fontSize: n } }
														: key === 'radius'
															? { radius: n }
															: { spacing: { ...theme.spacing, [key]: n } }),
												});
											}}
										/>
									</label>
								);
							})}
							<p className={Math.min(ratio.text, ratio.muted) < 4.5 ? 'issue' : ''}>
								Contrast · text {ratio.text.toFixed(2)} / muted {ratio.muted.toFixed(2)}. Aim for
								4.5 or higher.
							</p>
							<div className="palette">
								<button type="button" onClick={() => open('Theme')}>
									Theme JSON
								</button>
								<button
									type="button"
									onClick={() => download(JSON.stringify(theme, null, 2), 'theme.json')}
								>
									Save theme
								</button>
								<button type="button" onClick={() => replaceTheme(initial.theme)}>
									Reset
								</button>
							</div>
						</>
					)}
				</aside>
			</main>
			<dialog
				ref={modal}
				onClose={() => {
					notify('');
					show('');
					setFileName('');
				}}
			>
				<div className="dialog-head">
					<h2>{dialog}</h2>
					<button type="button" className="dialog-close" onClick={() => modal.current?.close()}>
						Close
					</button>
				</div>
				{dialog === 'Export' ? (
					<>
						<div className="dialog-row">
							<StudioSelect
								ariaLabel="Output format"
								value={format}
								options={formats.map((f) => ({ value: f, label: f }))}
								onChange={(val) => choose(val)}
							/>
						</div>
						<textarea aria-label="Generated code" readOnly value={code} />
						{errors.length > 0 && (
							<p className="issue">Fix validation errors before sending this to Discord.</p>
						)}
						<div className="dialog-foot">
							<div className="toolbar">
								<button
									type="button"
									onClick={async () => {
										try {
											await navigator.clipboard.writeText(code);
											notify('Copied');
										} catch {
											notify('Select the code and copy it manually.');
										}
									}}
								>
									Copy
								</button>
								<button
									type="button"
									className="primary"
									onClick={() =>
										download(
											code,
											`cordkit.${['json', 'js', 'js', 'js', 'jsx', 'html', 'json'][formats.indexOf(format)] ?? 'txt'}`,
										)
									}
								>
									Download
								</button>
							</div>
							<p role="status">{notice}</p>
						</div>
					</>
				) : (
					<>
						<label className="file-picker">
							<input
								type="file"
								accept=".json,application/json"
								aria-label="JSON file"
								className="sr-only-input"
								onChange={async (e) => {
									const f = e.target.files?.[0];
									if (f) {
										setFileName(f.name);
										write(await f.text());
									}
								}}
							/>
							<span className="file-picker-btn">Choose JSON file</span>
							<span className="file-picker-name">{fileName || 'No file selected'}</span>
						</label>
						<textarea
							aria-label="Source JSON"
							placeholder="Paste Discord API JSON or a saved project"
							spellCheck={false}
							value={source}
							onChange={(e) => write(e.target.value)}
						/>
						<div className="dialog-foot">
							<button type="button" className="primary" onClick={apply}>
								Apply JSON
							</button>
							<p role="status">{notice}</p>
						</div>
					</>
				)}
			</dialog>
		</div>
	);
}
