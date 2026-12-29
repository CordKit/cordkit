import { useState } from 'react';
import { type AddOption, buildNewDoc, type NewMessageSpec, type Row } from './model';

type Mode = NewMessageSpec['mode'];

interface ModeInfo {
	id: Mode;
	title: string;
	badge: string;
	summary: string;
	defaults: ReadonlyArray<string>;
	blocks: ReadonlyArray<{ id: string; label: string; hint: string }>;
}

const MODES: ReadonlyArray<ModeInfo> = [
	{
		id: 'v2',
		title: 'Components V2',
		badge: 'V2',
		summary: 'Containers, sections, collapsibles, galleries, buttons and selects.',
		defaults: ['container', 'text', 'buttons'],
		blocks: [
			{ id: 'container', label: 'Container', hint: 'Accented card wrapper' },
			{ id: 'text', label: 'Text block', hint: 'Markdown heading and copy' },
			{ id: 'separator', label: 'Separator', hint: 'Divider line' },
			{ id: 'section', label: 'Section', hint: 'Text with thumbnail' },
			{ id: 'collapsible', label: 'Collapsible', hint: 'Expandable details' },
			{ id: 'buttons', label: 'Buttons', hint: 'Interactive ActionRow' },
			{ id: 'urlButton', label: 'URL Button', hint: 'External link button' },
			{ id: 'select', label: 'Select menu', hint: 'Dropdown choices' },
		],
	},
	{
		id: 'classic',
		title: 'Classic message',
		badge: 'MSG',
		summary: 'Mix message text (content), up to 10 embeds, and up to 5 button or select rows.',
		defaults: ['content', 'embed'],
		blocks: [
			{ id: 'content', label: 'Text content', hint: 'Plain or Markdown text above embeds' },
			{ id: 'embed', label: 'Embed card', hint: 'Rich card with fields and color' },
			{ id: 'buttons', label: 'Buttons row', hint: 'Interactive buttons below embed' },
			{ id: 'urlButton', label: 'URL Button row', hint: 'External link button row' },
			{ id: 'select', label: 'Select menu', hint: 'Dropdown row' },
		],
	},
	{
		id: 'modal',
		title: 'Modal form',
		badge: 'FRM',
		summary: 'Interactive dialog with up to 5 inputs, radios, checkboxes or pickers.',
		defaults: ['input'],
		blocks: [
			{ id: 'input', label: 'Text input', hint: 'Single or multi-line field' },
			{ id: 'dropdown', label: 'Dropdown', hint: 'String select menu' },
			{ id: 'radio', label: 'Radio group', hint: 'Single choice list' },
			{ id: 'choices', label: 'Checkbox group', hint: 'Multi-select checkboxes' },
			{ id: 'checkbox', label: 'Checkbox', hint: 'Yes/no toggle' },
			{ id: 'color', label: 'Color picker', hint: 'Interactive color input' },
			{ id: 'upload', label: 'File upload', hint: 'Attachment picker' },
			{ id: 'text', label: 'Text block', hint: 'Read-only instructions' },
		],
	},
];

export interface NewBuilderProps {
	initialMode: Mode;
	isModalOverlay?: boolean;
	quickOptions?: ReadonlyArray<AddOption>;
	onQuickAdd?: (option: AddOption) => void;
	onCreate: (doc: Row, label: string) => void;
	onCancel?: () => void;
}

export function NewBuilder({
	initialMode,
	isModalOverlay,
	quickOptions,
	onQuickAdd,
	onCreate,
	onCancel,
}: NewBuilderProps) {
	const [mode, setMode] = useState<Mode>(initialMode);
	const [selected, setSelected] = useState<Record<Mode, string[]>>({
		v2: [...(MODES[0]?.defaults ?? [])],
		classic: [...(MODES[1]?.defaults ?? [])],
		modal: [...(MODES[2]?.defaults ?? [])],
	});
	const [modalTitle, setModalTitle] = useState('Send feedback');

	const currentMode = MODES.find((m) => m.id === mode) ?? MODES[0];
	if (!currentMode) return null;
	const activeBlocks = selected[mode];

	function toggleBlock(id: string) {
		setSelected((prev) => {
			const list = prev[mode];
			const exists = list.includes(id);
			if (exists) {
				return { ...prev, [mode]: list.filter((item) => item !== id) };
			}
			if (mode === 'modal' && list.length >= 5) return prev;
			return { ...prev, [mode]: [...list, id] };
		});
	}

	function handleCreate(empty: boolean) {
		const doc = buildNewDoc({
			mode,
			blocks: empty ? [] : activeBlocks,
			...(mode === 'modal' && { modalTitle }),
		});
		const label = empty ? `Empty (${currentMode.title})` : `New ${currentMode.title}`;
		onCreate(doc, label);
	}

	return (
		<div className="new-builder">
			<div className="new-builder-head">
				<div className="new-builder-title">
					<h3>
						{isModalOverlay
							? 'Create a new Discord payload'
							: mode === 'modal'
								? 'Empty modal'
								: mode === 'classic'
									? 'Empty classic message'
									: 'Empty Components V2 message'}
					</h3>
					<p>Choose a format and toggle the starting blocks you want, or start completely empty.</p>
				</div>
				{onCancel && (
					<button type="button" className="new-builder-cancel" onClick={onCancel}>
						<svg
							width="14"
							height="14"
							viewBox="0 0 16 16"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.8"
							strokeLinecap="round"
							aria-hidden="true"
						>
							<path d="M4 4l8 8M12 4l-8 8" />
						</svg>
						Cancel
					</button>
				)}
			</div>

			<div className="new-section">
				<div className="new-step-label">
					<span className="new-step-num" aria-hidden="true">
						1
					</span>
					Format
				</div>
				<div className="new-mode-grid">
					{MODES.map((entry) => {
						const active = entry.id === mode;
						return (
							<button
								key={entry.id}
								type="button"
								className="new-mode-card"
								aria-pressed={active}
								onClick={() => setMode(entry.id)}
							>
								<span className="new-mode-top">
									<span
										className="layer-badge"
										data-kind={
											entry.badge === 'V2' ? 'ROOT' : entry.badge === 'MSG' ? 'ROW' : 'LBL'
										}
									>
										{entry.badge}
									</span>
									<strong>{entry.title}</strong>
								</span>
								<span className="new-mode-desc">{entry.summary}</span>
							</button>
						);
					})}
				</div>
			</div>

			<div className="new-section">
				<div className="new-step-label">
					<span className="new-step-num" aria-hidden="true">
						2
					</span>
					Starting blocks
					{mode === 'modal' && (
						<span className="new-step-meta">({activeBlocks.length} / 5 max)</span>
					)}
				</div>

				{mode === 'modal' && (
					<label className="new-modal-title" htmlFor="new-modal-title-input">
						Modal title
						<input
							id="new-modal-title-input"
							maxLength={45}
							value={modalTitle}
							onChange={(e) => setModalTitle(e.target.value)}
						/>
					</label>
				)}

				<div className="new-block-grid">
					{currentMode.blocks.map((block) => {
						const checked = activeBlocks.includes(block.id);
						const atModalLimit = mode === 'modal' && !checked && activeBlocks.length >= 5;
						return (
							<button
								key={block.id}
								type="button"
								className="new-block-chip"
								aria-pressed={checked}
								disabled={atModalLimit}
								onClick={() => toggleBlock(block.id)}
							>
								<span className="new-block-check" aria-hidden="true">
									{checked ? '✓' : '+'}
								</span>
								<span className="new-block-text">
									<strong>{block.label}</strong>
									<span className="new-block-hint">{block.hint}</span>
								</span>
							</button>
						);
					})}
				</div>
			</div>

			<div className="new-builder-actions">
				<button
					type="button"
					className="primary new-builder-cta"
					disabled={activeBlocks.length === 0}
					onClick={() => handleCreate(false)}
				>
					<span>
						Create {currentMode.title} ({activeBlocks.length})
					</span>
					<svg
						width="15"
						height="15"
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						aria-hidden="true"
					>
						<path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
					</svg>
				</button>
				<button type="button" onClick={() => handleCreate(true)}>
					Start completely empty
				</button>
			</div>

			{!isModalOverlay && quickOptions && quickOptions.length > 0 && onQuickAdd && (
				<div className="empty-quick">
					<span>Or add directly to this canvas:</span>
					<div className="empty-actions">
						{quickOptions.slice(0, 6).map((opt) => (
							<button
								key={opt.key}
								type="button"
								disabled={!opt.enabled}
								onClick={() => onQuickAdd(opt)}
							>
								+ {opt.label}
							</button>
						))}
					</div>
				</div>
			)}
		</div>
	);
}
