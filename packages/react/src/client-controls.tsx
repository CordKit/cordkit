'use client';

import {
	type ChangeEvent,
	type ChangeEventHandler,
	type CSSProperties,
	createContext,
	type HTMLAttributes,
	type KeyboardEvent as ReactKeyboardEvent,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { createPortal } from 'react-dom';
import { formatHexColor, normalizeAudioUrl, normalizeLinkUrl, normalizeMediaUrl } from './safety';
import { StaticRenderContext } from './static-context';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface PortalRegistry {
	registerChild: (element: HTMLElement) => () => void;
}

const PortalRegistryContext = createContext<PortalRegistry | null>(null);

type FloatingMode = 'popout' | 'menu-end' | 'popover-start' | 'tooltip-top';

interface FloatingPosition {
	top: number;
	left: number;
	width?: number;
	ready: boolean;
}

function clampValue(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(value, max));
}

function resolveNearestTheme(element: HTMLElement | null): string | undefined {
	return element?.closest('[data-theme]')?.getAttribute('data-theme') ?? undefined;
}

function computeFloatingPosition(
	anchor: DOMRect,
	floating: DOMRect,
	mode: FloatingMode,
	padding = 12,
): { top: number; left: number } {
	const viewportW = window.innerWidth;
	const viewportH = window.innerHeight;
	const maxLeft = Math.max(padding, viewportW - floating.width - padding);
	const maxTop = Math.max(padding, viewportH - floating.height - padding);

	if (mode === 'popout') {
		const sideGap = 12;
		const fitsRight = anchor.right + sideGap + floating.width <= viewportW - padding;
		const fitsLeft = anchor.left - sideGap - floating.width >= padding;
		if (fitsRight) {
			return {
				left: anchor.right + sideGap,
				top: clampValue(anchor.top - 12, padding, maxTop),
			};
		}
		if (fitsLeft) {
			return {
				left: anchor.left - sideGap - floating.width,
				top: clampValue(anchor.top - 12, padding, maxTop),
			};
		}
		const verticalGap = 8;
		const fitsBelow = anchor.bottom + verticalGap + floating.height <= viewportH - padding;
		const fitsAbove = anchor.top - verticalGap - floating.height >= padding;
		const top = fitsBelow
			? anchor.bottom + verticalGap
			: fitsAbove
				? anchor.top - verticalGap - floating.height
				: clampValue(anchor.bottom + verticalGap, padding, maxTop);
		return {
			left: clampValue(anchor.left, padding, maxLeft),
			top: clampValue(top, padding, maxTop),
		};
	}

	if (mode === 'menu-end') {
		const gap = 6;
		const fitsBelow = anchor.bottom + gap + floating.height <= viewportH - padding;
		const fitsAbove = anchor.top - gap - floating.height >= padding;
		const top = fitsBelow || !fitsAbove ? anchor.bottom + gap : anchor.top - gap - floating.height;
		return {
			left: clampValue(anchor.right - floating.width, padding, maxLeft),
			top: clampValue(top, padding, maxTop),
		};
	}

	if (mode === 'tooltip-top') {
		const gap = 8;
		const fitsAbove = anchor.top - gap - floating.height >= padding;
		const top = fitsAbove ? anchor.top - gap - floating.height : anchor.bottom + gap;
		return {
			left: clampValue(anchor.left + anchor.width / 2 - floating.width / 2, padding, maxLeft),
			top: clampValue(top, padding, maxTop),
		};
	}

	const gap = 6;
	const fitsBelow = anchor.bottom + gap + floating.height <= viewportH - padding;
	const fitsAbove = anchor.top - gap - floating.height >= padding;
	const top = fitsBelow || !fitsAbove ? anchor.bottom + gap : anchor.top - gap - floating.height;
	return {
		left: clampValue(anchor.left, padding, maxLeft),
		top: clampValue(top, padding, maxTop),
	};
}

function portalTarget(anchor: HTMLElement | null): HTMLElement | ShadowRoot {
	const root = anchor?.getRootNode();
	return root instanceof ShadowRoot ? root : (anchor?.ownerDocument ?? document).body;
}

interface FloatingPortalProps {
	anchorRef: RefObject<HTMLElement | null>;
	open: boolean;
	mode: FloatingMode;
	matchAnchorWidth?: boolean;
	onClose?: (() => void) | undefined;
	pointerEvents?: 'auto' | 'none';
	ssrFallback?: boolean;
	includeInStaticMarkup?: boolean;
	children: ReactNode;
}

function FloatingPortal({
	anchorRef,
	open,
	mode,
	matchAnchorWidth = false,
	onClose,
	pointerEvents = 'auto',
	ssrFallback = false,
	includeInStaticMarkup = true,
	children,
}: FloatingPortalProps) {
	const isStaticRender = useContext(StaticRenderContext);
	const floatingRef = useRef<HTMLDivElement>(null);
	const childPortalsRef = useRef<Set<HTMLElement>>(new Set());
	const parentRegistry = useContext(PortalRegistryContext);
	const [mounted, setMounted] = useState(false);
	const [theme, setTheme] = useState<string | undefined>(undefined);
	const [position, setPosition] = useState<FloatingPosition>({ top: 0, left: 0, ready: false });

	const registry = useMemo<PortalRegistry>(
		() => ({
			registerChild: (element: HTMLElement) => {
				childPortalsRef.current.add(element);
				const unregisterFromParent = parentRegistry?.registerChild(element);
				return () => {
					childPortalsRef.current.delete(element);
					unregisterFromParent?.();
				};
			},
		}),
		[parentRegistry],
	);

	useEffect(() => {
		setMounted(true);
	}, []);

	useEffect(() => {
		if (!open || !mounted || !parentRegistry) return;
		const el = floatingRef.current;
		if (!el) return;
		return parentRegistry.registerChild(el);
	}, [open, mounted, parentRegistry]);

	const updatePosition = useCallback(() => {
		const anchorEl = anchorRef.current;
		const floatingEl = floatingRef.current;
		if (!anchorEl || !floatingEl) return;
		const nextTheme = resolveNearestTheme(anchorEl);
		setTheme(nextTheme);
		const anchorRect = anchorEl.getBoundingClientRect();
		const floatingRect = floatingEl.getBoundingClientRect();
		const effectiveRect = matchAnchorWidth
			? new DOMRect(
					floatingRect.x,
					floatingRect.y,
					Math.max(anchorRect.width, 180),
					floatingRect.height,
				)
			: floatingRect;
		const next = computeFloatingPosition(anchorRect, effectiveRect, mode);
		setPosition({
			top: next.top,
			left: next.left,
			...(matchAnchorWidth && { width: anchorRect.width }),
			ready: true,
		});
	}, [anchorRef, matchAnchorWidth, mode]);

	useIsomorphicLayoutEffect(() => {
		if (!open || !mounted) {
			setPosition((prev) => (prev.ready ? { ...prev, ready: false } : prev));
			return;
		}
		updatePosition();
		const rafId = window.requestAnimationFrame(updatePosition);
		window.addEventListener('resize', updatePosition);
		window.addEventListener('scroll', updatePosition, true);
		return () => {
			window.cancelAnimationFrame(rafId);
			window.removeEventListener('resize', updatePosition);
			window.removeEventListener('scroll', updatePosition, true);
		};
	}, [open, mounted, updatePosition]);

	useEffect(() => {
		if (!open || !onClose) return;
		const onPointerDown = (event: PointerEvent) => {
			const target = event.composedPath()[0] as Node | undefined;
			if (!target) return;
			if (anchorRef.current?.contains(target)) return;
			if (floatingRef.current?.contains(target)) return;
			for (const childPortal of childPortalsRef.current) {
				if (childPortal.contains(target)) return;
			}
			onClose();
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') onClose();
		};
		document.addEventListener('pointerdown', onPointerDown);
		document.addEventListener('keydown', onKeyDown);
		return () => {
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('keydown', onKeyDown);
		};
	}, [open, onClose, anchorRef]);

	if (isStaticRender && includeInStaticMarkup && mode !== 'tooltip-top') {
		return (
			<span
				className="zdc-portal-layer"
				data-archive-popover={mode}
				data-match-width={matchAnchorWidth || undefined}
				popover="auto"
			>
				{children}
			</span>
		);
	}

	if (!open) return null;

	if (!mounted || typeof document === 'undefined') {
		return ssrFallback ? children : null;
	}

	const custom = anchorRef.current?.closest<HTMLElement>('[data-theme]')?.style;
	const variables: Record<string, string> = {};
	if (custom)
		for (let i = 0; i < custom.length; i++) {
			const key = custom.item(i);
			if (key.startsWith('--zdc-')) variables[key] = custom.getPropertyValue(key);
		}
	const style: CSSProperties = {
		...variables,
		left: `${position.left}px`,
		pointerEvents,
		top: `${position.top}px`,
		visibility: position.ready ? 'visible' : 'hidden',
		...(position.width !== undefined && { width: `${position.width}px` }),
	};

	return createPortal(
		<PortalRegistryContext.Provider value={registry}>
			<div className="zdc-root zdc-portal-layer" data-theme={theme} ref={floatingRef} style={style}>
				{children}
			</div>
		</PortalRegistryContext.Provider>,
		portalTarget(anchorRef.current),
	);
}

const DISCORD_COLOR_PRESETS = [
	'#5865F2',
	'#57F287',
	'#FEE75C',
	'#EB459E',
	'#ED4245',
	'#00A8FC',
	'#FFFFFF',
] as const;

export interface ColorPickerControlProps {
	customId: string;
	defaultColor: number | undefined;
	required: boolean | undefined;
	className: string | undefined;
	ariaLabel: string | undefined;
	ariaLabelledBy: string | undefined;
	ariaDescribedBy: string | undefined;
	onChange: ChangeEventHandler<HTMLInputElement> | undefined;
	onValueChange?: ((color: number | null) => void) | undefined;
}

export function ColorPickerControl({
	customId,
	defaultColor,
	required,
	className,
	ariaLabel,
	ariaLabelledBy,
	ariaDescribedBy,
	onChange,
	onValueChange,
}: ColorPickerControlProps) {
	const initialHex =
		defaultColor !== undefined ? formatHexColor(defaultColor).toUpperCase() : '#5865F2';
	const [hex, setHex] = useState<string>(initialHex);
	const [cleared, setCleared] = useState<boolean>(defaultColor === undefined && required === false);
	const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
	const inputRef = useRef<HTMLInputElement>(null);

	const handleSwatchChange = (event: ChangeEvent<HTMLInputElement>) => {
		const next = event.target.value.toUpperCase();
		setHex(next);
		setCleared(false);
		onChange?.(event);
		onValueChange?.(Number.parseInt(next.slice(1), 16));
	};

	const handleHexInputChange = (event: ChangeEvent<HTMLInputElement>) => {
		const raw = event.target.value.trim();
		const normalized = raw.startsWith('#') ? raw.toUpperCase() : `#${raw.toUpperCase()}`;
		setHex(normalized);
		setCleared(false);
		if (/^#[\dA-F]{6}$/u.test(normalized) && inputRef.current) {
			inputRef.current.value = normalized.toLowerCase();
			onValueChange?.(Number.parseInt(normalized.slice(1), 16));
		}
	};

	const selectPreset = (preset: string) => {
		setHex(preset);
		onValueChange?.(Number.parseInt(preset.slice(1), 16));
		setCleared(false);
		if (inputRef.current) {
			inputRef.current.value = preset.toLowerCase();
		}
	};

	return (
		<div className={className ? `zdc-color-picker ${className}` : 'zdc-color-picker'}>
			<div className="zdc-color-picker-row">
				<input
					aria-describedby={ariaDescribedBy}
					aria-label={ariaLabel ?? (ariaLabelledBy === undefined ? 'Choose color' : undefined)}
					aria-labelledby={ariaLabelledBy}
					className="zdc-color-picker-swatch"
					name={customId}
					onChange={handleSwatchChange}
					ref={inputRef}
					required={required}
					type="color"
					value={/^#[\dA-F]{6}$/u.test(hex) ? hex.toLowerCase() : '#5865f2'}
				/>
				<input
					aria-label="Hex color code"
					className="zdc-color-picker-hex-input"
					maxLength={7}
					onChange={handleHexInputChange}
					placeholder="#5865F2"
					type="text"
					value={cleared ? '' : hex}
				/>
				<div className="zdc-color-picker-actions">
					{required === false && !cleared && (
						<button
							aria-label="Clear color"
							className="zdc-color-picker-clear"
							onClick={() => {
								setCleared(true);
								onValueChange?.(null);
							}}
							title="Clear"
							type="button"
						>
							×
						</button>
					)}
					<button
						aria-expanded={paletteOpen}
						aria-label="Toggle color presets"
						className={
							paletteOpen
								? 'zdc-color-picker-chevron zdc-color-picker-chevron-open'
								: 'zdc-color-picker-chevron'
						}
						onClick={() => setPaletteOpen((prev) => !prev)}
						type="button"
					>
						<svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
							<path
								d="M6 9l6 6 6-6"
								fill="none"
								stroke="currentColor"
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth="2"
							/>
						</svg>
					</button>
				</div>
			</div>
			{paletteOpen && (
				<fieldset aria-label="Color presets" className="zdc-color-picker-presets">
					{DISCORD_COLOR_PRESETS.map((preset) => (
						<button
							aria-label={`Select color ${preset}`}
							className={
								!cleared && hex === preset
									? 'zdc-color-preset zdc-color-preset-active'
									: 'zdc-color-preset'
							}
							key={preset}
							onClick={() => selectPreset(preset)}
							style={{ backgroundColor: preset }}
							title={preset}
							type="button"
						/>
					))}
				</fieldset>
			)}
		</div>
	);
}

export interface FileUploadControlProps {
	onFilesChange?: ((names: readonly string[]) => void) | undefined;
	accept: string | undefined;
	multiple: boolean;
	maxValues: number | undefined;
	required: boolean | undefined;
	className: string | undefined;
	ariaLabel: string | undefined;
	ariaLabelledBy: string | undefined;
	ariaDescribedBy: string | undefined;
}

interface UploadedFileItem {
	id: string;
	name: string;
	size: number;
	previewUrl: string | undefined;
}

function formatUploadBytes(bytes: number): string {
	if (bytes < 1_024) return `${bytes} B`;
	if (bytes < 1_048_576) return `${(bytes / 1_024).toFixed(1)} KB`;
	if (bytes < 1_073_741_824) return `${(bytes / 1_048_576).toFixed(2)} MB`;
	return `${(bytes / 1_073_741_824).toFixed(2)} GB`;
}

function isPreviewableImageFile(file: File): boolean {
	if (file.type.startsWith('image/')) return true;
	return /\.(png|jpe?g|gif|webp|avif|bmp|ico)$/iu.test(file.name);
}

export function FileUploadControl({
	onFilesChange,
	accept,
	multiple,
	maxValues,
	required,
	className,
	ariaLabel,
	ariaLabelledBy,
	ariaDescribedBy,
}: FileUploadControlProps) {
	const [files, setFiles] = useState<ReadonlyArray<UploadedFileItem>>([]);
	const [dragging, setDragging] = useState(false);
	const [lightboxFile, setLightboxFile] = useState<UploadedFileItem | null>(null);
	const filesRef = useRef<ReadonlyArray<UploadedFileItem>>([]);
	const inputRef = useRef<HTMLInputElement>(null);
	const previewUrlsRef = useRef<Set<string>>(new Set());
	filesRef.current = files;

	const limit = maxValues ?? 1;
	const hint = limit > 1 ? `Upload up to ${limit} files under 1 GB.` : 'Upload 1 file under 1 GB.';

	useEffect(() => {
		const urls = previewUrlsRef.current;
		return () => {
			for (const url of urls) {
				URL.revokeObjectURL(url);
			}
			urls.clear();
		};
	}, []);

	useEffect(() => {
		if (!lightboxFile) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') setLightboxFile(null);
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [lightboxFile]);

	const addFiles = useCallback(
		(incoming: ReadonlyArray<File>) => {
			if (incoming.length === 0) return;
			const prev = filesRef.current;
			const base = limit === 1 ? [] : [...prev];
			if (limit === 1) {
				for (const existing of prev) {
					if (existing.previewUrl !== undefined) {
						URL.revokeObjectURL(existing.previewUrl);
						previewUrlsRef.current.delete(existing.previewUrl);
					}
				}
			}
			for (const file of incoming) {
				if (base.length >= limit) break;
				const duplicate = base.some(
					(existing) => existing.name === file.name && existing.size === file.size,
				);
				if (duplicate) continue;
				const previewUrl =
					typeof URL !== 'undefined' &&
					typeof URL.createObjectURL === 'function' &&
					isPreviewableImageFile(file)
						? URL.createObjectURL(file)
						: undefined;
				if (previewUrl !== undefined) {
					previewUrlsRef.current.add(previewUrl);
				}
				base.push({
					id: `${file.name}-${file.size}-${file.lastModified}-${base.length}`,
					name: file.name,
					size: file.size,
					previewUrl,
				});
			}
			filesRef.current = base;
			setFiles(base);
			onFilesChange?.(base.map((file) => file.name));
		},
		[limit, onFilesChange],
	);

	const removeFile = useCallback(
		(id: string) => {
			const prev = filesRef.current;
			const target = prev.find((item) => item.id === id);
			if (target?.previewUrl !== undefined) {
				URL.revokeObjectURL(target.previewUrl);
				previewUrlsRef.current.delete(target.previewUrl);
			}
			const next = prev.filter((item) => item.id !== id);
			filesRef.current = next;
			setFiles(next);
			onFilesChange?.(next.map((file) => file.name));
			setLightboxFile((current) => (current?.id === id ? null : current));
		},
		[onFilesChange],
	);

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		const picked = Array.from(event.target.files ?? []);
		addFiles(picked);
		event.target.value = '';
	};

	const atLimit = files.length >= limit;

	return (
		<div
			className={
				className
					? `zdc-file-dropzone ${dragging ? 'zdc-file-dropzone-dragging' : ''} ${className}`
					: `zdc-file-dropzone ${dragging ? 'zdc-file-dropzone-dragging' : ''}`
			}
		>
			<input
				accept={accept}
				aria-describedby={ariaDescribedBy}
				aria-label={ariaLabel ?? (ariaLabelledBy === undefined ? 'Upload files' : undefined)}
				aria-labelledby={ariaLabelledBy}
				className="zdc-file-upload-input"
				multiple={multiple}
				onChange={handleChange}
				ref={inputRef}
				required={required === true && files.length === 0}
				type="file"
			/>
			<button
				className="zdc-file-dropzone-trigger"
				onClick={() => inputRef.current?.click()}
				onDragLeave={() => setDragging(false)}
				onDragOver={(event) => {
					event.preventDefault();
					setDragging(true);
				}}
				onDrop={(event) => {
					event.preventDefault();
					setDragging(false);
					const dropped = Array.from(event.dataTransfer.files ?? []);
					addFiles(dropped);
				}}
				type="button"
			>
				<svg
					aria-hidden="true"
					className="zdc-file-dropzone-icon"
					height="24"
					viewBox="0 0 24 24"
					width="24"
				>
					<path
						d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 2 4 4h-4V4Zm-2 7 4 4h-2.5v3h-3v-3H8l4-4Z"
						fill="currentColor"
					/>
				</svg>
				<span className="zdc-file-dropzone-text">
					{atLimit && limit > 1 ? (
						<>Maximum {limit} files attached</>
					) : (
						<>
							Drop files here or <span className="zdc-file-dropzone-browse">browse</span>
						</>
					)}
				</span>
				<span className="zdc-file-dropzone-hint">{hint}</span>
			</button>
			{files.length > 0 && (
				<div className="zdc-file-dropzone-list">
					{files.map((item) => (
						<div className="zdc-file-preview-item" key={item.id}>
							{item.previewUrl !== undefined ? (
								<button
									aria-label={`Preview ${item.name}`}
									className="zdc-file-preview-thumb-btn"
									onClick={() => setLightboxFile(item)}
									title="Click to preview image"
									type="button"
								>
									<img alt={item.name} className="zdc-file-preview-thumb" src={item.previewUrl} />
								</button>
							) : (
								<span aria-hidden="true" className="zdc-file-preview-doc">
									<svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
										<path
											d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 2 4 4h-4V4Z"
											fill="currentColor"
										/>
									</svg>
								</span>
							)}
							<div className="zdc-file-preview-meta">
								<span className="zdc-file-preview-name" title={item.name}>
									{item.name}
								</span>
								<span className="zdc-file-preview-size">{formatUploadBytes(item.size)}</span>
							</div>
							<button
								aria-label={`Remove ${item.name}`}
								className="zdc-file-preview-remove"
								onClick={() => removeFile(item.id)}
								title="Remove file"
								type="button"
							>
								✕
							</button>
						</div>
					))}
				</div>
			)}
			{lightboxFile !== null &&
				lightboxFile.previewUrl !== undefined &&
				typeof document !== 'undefined' &&
				createPortal(
					<div className="zdc-root zdc-lightbox-backdrop" role="dialog">
						<button
							aria-label="Close image preview"
							className="zdc-lightbox-dismiss"
							onClick={() => setLightboxFile(null)}
							type="button"
						/>
						<figure className="zdc-lightbox-frame">
							<img
								alt={lightboxFile.name}
								className="zdc-lightbox-image"
								src={lightboxFile.previewUrl}
							/>
							<figcaption className="zdc-lightbox-caption">
								<span>{lightboxFile.name}</span>
								<span>{formatUploadBytes(lightboxFile.size)}</span>
							</figcaption>
						</figure>
					</div>,
					portalTarget(inputRef.current),
				)}
		</div>
	);
}

export interface OverflowMenuControlProps {
	children: ReactNode;
	triggerLabel: string;
	defaultOpen?: boolean;
	className: string | undefined;
}

export function OverflowMenuControl({
	children,
	triggerLabel,
	defaultOpen = false,
	className,
}: OverflowMenuControlProps) {
	const [open, setOpen] = useState(defaultOpen);
	const rootRef = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);

	return (
		<div
			className={
				className
					? `zdc-overflow-menu ${open ? 'zdc-overflow-menu-open' : ''} ${className}`
					: `zdc-overflow-menu ${open ? 'zdc-overflow-menu-open' : ''}`
			}
			ref={rootRef}
		>
			<button
				aria-expanded={open}
				aria-haspopup="menu"
				aria-label={triggerLabel}
				className="zdc-overflow-trigger"
				onClick={() => setOpen((prev) => !prev)}
				type="button"
			>
				<span aria-hidden="true" className="zdc-overflow-dots">
					•••
				</span>
			</button>
			<FloatingPortal anchorRef={rootRef} mode="menu-end" onClose={close} open={open} ssrFallback>
				<div
					className="zdc-overflow-popover"
					onClick={(event) => {
						const target = event.target as HTMLElement | null;
						if (target?.closest('[role="menuitem"]')) {
							setOpen(false);
						}
					}}
					onKeyDown={(event) => {
						if (event.key === 'Escape') setOpen(false);
					}}
					role="menu"
				>
					{children}
				</div>
			</FloatingPortal>
		</div>
	);
}

export interface SelectMenuOptionItem {
	value: string;
	label: string;
	description?: string;
	emoji?: ReactNode;
	dotColor?: string;
	defaultSelected?: boolean;
}

export interface SelectMenuControlProps {
	customId: string;
	options: ReadonlyArray<SelectMenuOptionItem>;
	placeholder: string;
	multiple: boolean;
	minValues?: number;
	maxValues?: number;
	disabled?: boolean;
	required?: boolean;
	className?: string;
	ariaLabel?: string;
	ariaLabelledBy?: string;
	ariaDescribedBy?: string;
	onValueChange?: (values: ReadonlyArray<string>) => void;
}

export function SelectMenuControl({
	customId,
	options,
	placeholder,
	multiple,
	minValues = 0,
	maxValues = 1,
	disabled = false,
	required = false,
	className,
	ariaLabel,
	ariaLabelledBy,
	ariaDescribedBy,
	onValueChange,
}: SelectMenuControlProps) {
	const [open, setOpen] = useState(false);
	const [selectedValues, setSelectedValues] = useState<ReadonlyArray<string>>(() =>
		options.filter((opt) => opt.defaultSelected === true).map((opt) => opt.value),
	);
	const selectedValuesRef = useRef<ReadonlyArray<string>>(selectedValues);
	selectedValuesRef.current = selectedValues;
	const [activeIndex, setActiveIndex] = useState(0);
	const rootRef = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);

	const selectedItems = useMemo(
		() => options.filter((opt) => selectedValues.includes(opt.value)),
		[options, selectedValues],
	);

	const limit = Math.max(1, maxValues);

	const toggleOption = useCallback(
		(optionValue: string) => {
			const prev = selectedValuesRef.current;
			const exists = prev.includes(optionValue);
			let next: ReadonlyArray<string> | undefined;
			if (!multiple) {
				next = exists && minValues === 0 ? [] : [optionValue];
			} else if (exists) {
				if (prev.length > minValues) {
					next = prev.filter((item) => item !== optionValue);
				}
			} else if (prev.length >= limit) {
				next = [...prev.slice(1), optionValue];
			} else {
				next = [...prev, optionValue];
			}
			if (next !== undefined) {
				selectedValuesRef.current = next;
				setSelectedValues(next);
				onValueChange?.(next);
			}
			if (!multiple) {
				setOpen(false);
			}
		},
		[limit, minValues, multiple, onValueChange],
	);

	const removeSelected = useCallback(
		(optionValue: string) => {
			const prev = selectedValuesRef.current;
			if (prev.length <= minValues) return;
			const next = prev.filter((item) => item !== optionValue);
			selectedValuesRef.current = next;
			setSelectedValues(next);
			onValueChange?.(next);
		},
		[minValues, onValueChange],
	);

	const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
		if (disabled) return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!open) {
				setOpen(true);
				setActiveIndex(0);
				return;
			}
			setActiveIndex((prev) => {
				if (options.length === 0) return 0;
				return event.key === 'ArrowDown'
					? (prev + 1) % options.length
					: (prev - 1 + options.length) % options.length;
			});
		} else if (event.key === 'Enter' || event.key === ' ') {
			if (open && options[activeIndex] !== undefined) {
				event.preventDefault();
				toggleOption(options[activeIndex].value);
			}
		} else if (event.key === 'Escape' && open) {
			event.preventDefault();
			setOpen(false);
		}
	};

	return (
		<div
			className={
				className
					? `zdc-select-wrap ${open ? 'zdc-select-wrap-open' : ''} ${className}`
					: `zdc-select-wrap ${open ? 'zdc-select-wrap-open' : ''}`
			}
			ref={rootRef}
		>
			<input
				name={customId}
				required={required && selectedValues.length === 0}
				type="hidden"
				value={selectedValues.join(',')}
			/>
			<button
				aria-describedby={ariaDescribedBy}
				aria-expanded={open}
				aria-haspopup="listbox"
				aria-label={ariaLabel ?? (ariaLabelledBy === undefined ? placeholder : undefined)}
				aria-labelledby={ariaLabelledBy}
				className={
					open ? 'zdc-select zdc-select-trigger zdc-select-open' : 'zdc-select zdc-select-trigger'
				}
				disabled={disabled}
				onClick={() => {
					if (!disabled) setOpen((prev) => !prev);
				}}
				onKeyDown={handleTriggerKeyDown}
				type="button"
			>
				<span className="zdc-select-value">
					{selectedItems.length === 0 ? (
						<span className="zdc-select-placeholder">{placeholder}</span>
					) : multiple ? (
						<span className="zdc-select-chips">
							{selectedItems.map((item) => (
								<span className="zdc-select-chip" key={item.value}>
									{item.dotColor !== undefined && (
										<span
											aria-hidden="true"
											className="zdc-role-dot"
											style={{ backgroundColor: item.dotColor }}
										/>
									)}
									{item.emoji !== undefined && (
										<span className="zdc-select-opt-emoji">{item.emoji}</span>
									)}
									<span>{item.label}</span>
									{!disabled && selectedItems.length > minValues && (
										<span
											aria-hidden="true"
											className="zdc-select-chip-remove"
											onClick={(event) => {
												event.stopPropagation();
												removeSelected(item.value);
											}}
										>
											×
										</span>
									)}
								</span>
							))}
						</span>
					) : (
						<span className="zdc-select-single">
							{selectedItems[0]?.dotColor !== undefined && (
								<span
									aria-hidden="true"
									className="zdc-role-dot"
									style={{ backgroundColor: selectedItems[0].dotColor }}
								/>
							)}
							{selectedItems[0]?.emoji !== undefined && (
								<span className="zdc-select-opt-emoji">{selectedItems[0].emoji}</span>
							)}
							<span className="zdc-select-single-label">{selectedItems[0]?.label}</span>
						</span>
					)}
				</span>
				<span
					aria-hidden="true"
					className={open ? 'zdc-select-chevron zdc-select-chevron-open' : 'zdc-select-chevron'}
				>
					<svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
						<path
							d="M6 9l6 6 6-6"
							fill="none"
							stroke="currentColor"
							strokeLinecap="round"
							strokeLinejoin="round"
							strokeWidth="2"
						/>
					</svg>
				</span>
			</button>
			<FloatingPortal
				anchorRef={rootRef}
				matchAnchorWidth
				mode="popover-start"
				onClose={close}
				open={open}
			>
				<div
					aria-label={placeholder}
					aria-multiselectable={multiple || undefined}
					className="zdc-select-popover"
					role="listbox"
				>
					{options.length === 0 ? (
						<div className="zdc-select-empty">No options available</div>
					) : (
						options.map((option, idx) => {
							const isSelected = selectedValues.includes(option.value);
							const isActive = idx === activeIndex;
							return (
								<button
									aria-selected={isSelected}
									className={
										isSelected
											? 'zdc-select-option zdc-select-option-selected'
											: isActive
												? 'zdc-select-option zdc-select-option-active'
												: 'zdc-select-option'
									}
									key={option.value}
									onClick={() => toggleOption(option.value)}
									onMouseEnter={() => setActiveIndex(idx)}
									role="option"
									type="button"
								>
									{option.dotColor !== undefined && (
										<span
											aria-hidden="true"
											className="zdc-role-dot"
											style={{ backgroundColor: option.dotColor }}
										/>
									)}
									{option.emoji !== undefined && (
										<span className="zdc-select-opt-emoji">{option.emoji}</span>
									)}
									<span className="zdc-select-opt-text">
										<span className="zdc-select-opt-label">{option.label}</span>
										{option.description !== undefined && (
											<span className="zdc-select-opt-desc">{option.description}</span>
										)}
									</span>
									{isSelected && (
										<span aria-hidden="true" className="zdc-select-check">
											<svg aria-hidden="true" height="14" viewBox="0 0 24 24" width="14">
												<path
													d="M5 13l4 4L19 7"
													fill="none"
													stroke="currentColor"
													strokeLinecap="round"
													strokeLinejoin="round"
													strokeWidth="2.8"
												/>
											</svg>
										</span>
									)}
								</button>
							);
						})
					)}
				</div>
			</FloatingPortal>
		</div>
	);
}

export interface DiscordGuildTagTrait {
	label: string;
	emoji?: ReactNode;
}

export interface DiscordGuildTag {
	label: string;
	icon?: ReactNode;
	serverName?: string;
	serverIcon?: string;
	bannerColor?: string;
	bannerImage?: string;
	verified?: boolean;
	onlineCount?: number | string;
	memberCount?: number | string;
	onlineLabel?: string;
	membersLabel?: string;
	established?: string;
	description?: string;
	traits?: ReadonlyArray<DiscordGuildTagTrait | string>;
	ctaLabel?: string;
	ctaHref?: string;
	ctaVariant?: 'success' | 'primary' | 'secondary';
	onCtaClick?: () => void;
	onClick?: () => void;
	interactive?: boolean;
}

export interface GuildTagTriggerProps {
	tag: DiscordGuildTag | string;
	className?: string;
	onTagClick?: () => void;
}

function formatGuildStat(value: number | string): string {
	if (typeof value === 'string') return value;
	if (!Number.isFinite(value)) return '0';
	return new Intl.NumberFormat('en-US').format(Math.max(0, Math.trunc(value)));
}

function renderGuildTagInner(tag: DiscordGuildTag): ReactNode {
	return (
		<>
			{tag.icon !== undefined && (
				<span aria-hidden="true" className="zdc-guild-tag-icon">
					{tag.icon}
				</span>
			)}
			<span className="zdc-guild-tag-label">{tag.label}</span>
		</>
	);
}

export function GuildTagTrigger({ tag, className, onTagClick }: GuildTagTriggerProps) {
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLSpanElement>(null);
	const close = useCallback(() => setOpen(false), []);

	const normalized: DiscordGuildTag = typeof tag === 'string' ? { label: tag } : tag;
	const baseClass = className ? `zdc-guild-tag ${className}` : 'zdc-guild-tag';

	if (normalized.interactive === false) {
		return <span className={baseClass}>{renderGuildTagInner(normalized)}</span>;
	}

	const serverTitle = normalized.serverName ?? normalized.label;
	const safeServerIcon = normalizeMediaUrl(normalized.serverIcon);
	const safeBannerImage = normalizeMediaUrl(normalized.bannerImage);
	const safeCtaHref = normalizeLinkUrl(normalized.ctaHref);
	const hasExtendedInfo =
		normalized.serverName !== undefined ||
		normalized.onlineCount !== undefined ||
		normalized.memberCount !== undefined ||
		normalized.established !== undefined ||
		normalized.description !== undefined ||
		(normalized.traits !== undefined && normalized.traits.length > 0) ||
		normalized.ctaLabel !== undefined;

	const bannerStyle: CSSProperties | undefined =
		normalized.bannerColor !== undefined ||
		(safeBannerImage !== undefined && !safeBannerImage.startsWith('attachment://'))
			? {
					...(normalized.bannerColor !== undefined && {
						background: normalized.bannerColor,
					}),
					...(safeBannerImage !== undefined &&
						!safeBannerImage.startsWith('attachment://') && {
							backgroundImage: `url(${safeBannerImage})`,
							backgroundPosition: 'center',
							backgroundSize: 'cover',
						}),
				}
			: undefined;

	const ctaVariant = normalized.ctaVariant ?? 'success';
	const ctaClass = `zdc-guild-popout-cta zdc-guild-popout-cta-${ctaVariant}`;

	return (
		<span className="zdc-popout-anchor" ref={rootRef}>
			<button
				aria-expanded={open}
				aria-haspopup="dialog"
				aria-label={`${serverTitle} server tag`}
				className={`${baseClass} zdc-guild-tag-interactive`}
				onClick={(event) => {
					event.stopPropagation();
					setOpen((prev) => !prev);
					normalized.onClick?.();
					onTagClick?.();
				}}
				type="button"
			>
				{renderGuildTagInner(normalized)}
			</button>
			<FloatingPortal anchorRef={rootRef} mode="popout" onClose={close} open={open}>
				<aside aria-label={`${serverTitle} server profile`} className="zdc-guild-popout">
					<div className="zdc-guild-popout-banner" style={bannerStyle} />
					<div className="zdc-guild-popout-body">
						<div className="zdc-guild-popout-icon-wrap">
							<div className="zdc-guild-popout-icon">
								{safeServerIcon !== undefined && !safeServerIcon.startsWith('attachment://') ? (
									<img alt="" src={safeServerIcon} />
								) : normalized.icon !== undefined ? (
									<span aria-hidden="true" className="zdc-guild-popout-icon-glyph">
										{normalized.icon}
									</span>
								) : (
									<span aria-hidden="true" className="zdc-guild-popout-icon-glyph">
										{serverTitle.slice(0, 1).toUpperCase()}
									</span>
								)}
							</div>
						</div>

						<div className="zdc-guild-popout-header">
							<strong className="zdc-guild-popout-name">{serverTitle}</strong>
							{normalized.verified && (
								<span
									aria-label="Verified server"
									className="zdc-guild-verified-badge"
									role="img"
									title="Verified"
								>
									<svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
										<path
											d="M12 1.8 14.9 3.5 18.2 3.4 19.6 6.4 22.2 8.5 21.3 11.7 22.2 14.9 19.6 17 18.2 20 14.9 19.9 12 21.6 9.1 19.9 5.8 20 4.4 17 1.8 14.9 2.7 11.7 1.8 8.5 4.4 6.4 5.8 3.4 9.1 3.5 12 1.8Z"
											fill="#23a55a"
										/>
										<path
											d="M8.6 12.1 10.9 14.4 15.6 9.5"
											fill="none"
											stroke="#ffffff"
											strokeLinecap="round"
											strokeLinejoin="round"
											strokeWidth="2.2"
										/>
									</svg>
								</span>
							)}
							<span className="zdc-guild-tag">{renderGuildTagInner(normalized)}</span>
						</div>

						{(normalized.onlineCount !== undefined || normalized.memberCount !== undefined) && (
							<div className="zdc-guild-popout-stats">
								{normalized.onlineCount !== undefined && (
									<span className="zdc-guild-stat">
										<span aria-hidden="true" className="zdc-guild-stat-dot zdc-guild-stat-online" />
										<span>
											{formatGuildStat(normalized.onlineCount)} {normalized.onlineLabel ?? 'online'}
										</span>
									</span>
								)}
								{normalized.memberCount !== undefined && (
									<span className="zdc-guild-stat">
										<span
											aria-hidden="true"
											className="zdc-guild-stat-dot zdc-guild-stat-members"
										/>
										<span>
											{formatGuildStat(normalized.memberCount)}{' '}
											{normalized.membersLabel ?? 'members'}
										</span>
									</span>
								)}
							</div>
						)}

						{normalized.established !== undefined && (
							<div className="zdc-guild-popout-established">{normalized.established}</div>
						)}

						{normalized.description !== undefined ? (
							<p className="zdc-guild-popout-desc">{normalized.description}</p>
						) : !hasExtendedInfo ? (
							<p className="zdc-guild-popout-desc">Discord Server Tag badge.</p>
						) : null}

						{normalized.traits !== undefined && normalized.traits.length > 0 && (
							<div className="zdc-guild-popout-traits">
								{normalized.traits.map((trait) => {
									const traitObj: DiscordGuildTagTrait =
										typeof trait === 'string' ? { label: trait } : trait;
									return (
										<span className="zdc-guild-trait" key={traitObj.label}>
											{traitObj.emoji !== undefined && (
												<span aria-hidden="true" className="zdc-guild-trait-emoji">
													{traitObj.emoji}
												</span>
											)}
											<span>{traitObj.label}</span>
										</span>
									);
								})}
							</div>
						)}

						{normalized.ctaLabel !== undefined &&
							(safeCtaHref !== undefined ? (
								<a
									className={ctaClass}
									href={safeCtaHref}
									onClick={() => {
										normalized.onCtaClick?.();
									}}
									rel="noreferrer noopener"
									target="_blank"
								>
									{normalized.ctaLabel}
								</a>
							) : (
								<button
									className={ctaClass}
									onClick={() => {
										normalized.onCtaClick?.();
									}}
									type="button"
								>
									{normalized.ctaLabel}
								</button>
							))}
					</div>
				</aside>
			</FloatingPortal>
		</span>
	);
}

export interface UserPopoutRole {
	name: string;
	color?: string;
}

export interface UserPopoutActivity {
	header: string;
	text: string;
	emoji?: string;
}

export interface DiscordUserProfile {
	displayName?: string;
	username: string;
	tag?: string;
	guildTag?: DiscordGuildTag | string;
	avatar?: string;
	bannerColor?: string;
	bannerImage?: string;
	bio?: string;
	bot?: boolean;
	verified?: boolean;
	botBadgeLabel?: string;
	supportsCommands?: boolean;
	mutualServers?: string;
	actionLabel?: string;
	onActionClick?: () => void;
	activity?: UserPopoutActivity;
	messagePlaceholder?: string;
	onMessageSubmit?: (message: string) => void;
	status?: 'online' | 'idle' | 'dnd' | 'offline';
	roles?: ReadonlyArray<UserPopoutRole>;
	memberSince?: string;
}

export interface UserPopoutTriggerProps {
	userId?: string;
	profile: DiscordUserProfile;
	trigger: ReactNode;
	triggerClassName?: string;
	triggerStyle?: CSSProperties;
	onTriggerClick?: () => void;
}

export function UserPopoutTrigger({
	userId,
	profile,
	trigger,
	triggerClassName,
	triggerStyle,
	onTriggerClick,
}: UserPopoutTriggerProps) {
	const [open, setOpen] = useState(false);
	const [draftMessage, setDraftMessage] = useState('');
	const rootRef = useRef<HTMLSpanElement>(null);
	const close = useCallback(() => setOpen(false), []);

	const status = profile.status ?? 'online';
	const displayName = profile.displayName ?? profile.username;
	const showBottomInput =
		profile.actionLabel === undefined || profile.onMessageSubmit !== undefined;
	const bannerStyle: CSSProperties = {
		backgroundColor: profile.bannerColor ?? '#5865f2',
		...(profile.bannerImage !== undefined && {
			backgroundImage: `url(${profile.bannerImage})`,
			backgroundPosition: 'center',
			backgroundSize: 'cover',
		}),
	};

	return (
		<span className="zdc-popout-anchor" ref={rootRef}>
			<button
				data-user-id={userId}
				aria-expanded={open}
				aria-haspopup="dialog"
				className={
					triggerClassName ? `zdc-author-trigger ${triggerClassName}` : 'zdc-author-trigger'
				}
				onClick={() => {
					setOpen((prev) => !prev);
					onTriggerClick?.();
				}}
				style={triggerStyle}
				type="button"
			>
				{trigger}
			</button>
			<FloatingPortal
				includeInStaticMarkup={userId !== undefined}
				anchorRef={rootRef}
				mode="popout"
				onClose={close}
				open={open}
			>
				<aside aria-label={`${displayName} profile`} className="zdc-user-popout">
					<div className="zdc-user-popout-banner" style={bannerStyle} />
					<div className="zdc-user-popout-body">
						<div className="zdc-user-popout-avatar-wrap">
							<div className="zdc-user-popout-avatar">
								{profile.avatar ? (
									<img alt="" src={profile.avatar} />
								) : (
									<span>{displayName.slice(0, 1).toUpperCase()}</span>
								)}
							</div>
							<span
								aria-label={`Status: ${status}`}
								className={`zdc-status-dot zdc-status-${status}`}
								role="img"
							/>
						</div>
						<div className="zdc-user-popout-identity">
							<div className="zdc-user-popout-name-row">
								<strong className="zdc-user-popout-displayname">{displayName}</strong>
								{profile.bot && (
									<span className="zdc-app-badge">
										{profile.verified && (
											<span aria-label="Verified" className="zdc-app-check" role="img">
												✓
											</span>
										)}
										{profile.botBadgeLabel ?? 'APP'}
									</span>
								)}
							</div>
							<div className="zdc-user-popout-handle-row">
								<span className="zdc-user-popout-username">
									{profile.tag ?? `@${profile.username}`}
								</span>
								{profile.supportsCommands && (
									<span
										aria-label="Supports slash commands"
										className="zdc-command-badge"
										role="img"
									>
										&#123;/&#125;
									</span>
								)}
								{profile.guildTag !== undefined && <GuildTagTrigger tag={profile.guildTag} />}
							</div>
							{profile.mutualServers && (
								<div className="zdc-user-popout-mutual">{profile.mutualServers}</div>
							)}
						</div>

						{profile.actionLabel && (
							<button
								className="zdc-user-popout-cta"
								onClick={() => {
									profile.onActionClick?.();
								}}
								type="button"
							>
								{profile.actionLabel}
							</button>
						)}

						{profile.bio && (
							<div className="zdc-user-popout-section">
								<p className="zdc-user-popout-bio">
									{(() => {
										let offset = 0;
										return profile.bio.split(/(https?:\/\/[^\s]+)/g).map((part) => {
											const start = offset;
											offset += part.length;
											const safeUrl = /^https?:\/\//i.test(part)
												? normalizeLinkUrl(part)
												: undefined;
											return safeUrl !== undefined ? (
												<a
													className="zdc-link"
													href={safeUrl}
													key={`${start}:${safeUrl}`}
													rel="noopener noreferrer"
													target="_blank"
												>
													{part}
												</a>
											) : (
												part
											);
										});
									})()}
								</p>
							</div>
						)}

						{profile.activity && (
							<div className="zdc-user-popout-card">
								<span className="zdc-user-popout-card-title">{profile.activity.header}</span>
								<div className="zdc-user-popout-activity-row">
									{profile.activity.emoji && <span>{profile.activity.emoji}</span>}
									<span>{profile.activity.text}</span>
								</div>
							</div>
						)}

						{profile.memberSince && (
							<div className="zdc-user-popout-section">
								<span className="zdc-user-popout-heading">Member Since</span>
								<span className="zdc-user-popout-meta">{profile.memberSince}</span>
							</div>
						)}

						{profile.roles && profile.roles.length > 0 && (
							<div className="zdc-user-popout-section">
								<span className="zdc-user-popout-heading">Roles</span>
								<div className="zdc-user-popout-roles">
									{profile.roles.map((role) => (
										<span className="zdc-role-pill" key={role.name}>
											<span
												aria-hidden="true"
												className="zdc-role-dot"
												style={{ backgroundColor: role.color ?? '#99aab5' }}
											/>
											<span>{role.name}</span>
										</span>
									))}
								</div>
							</div>
						)}

						{showBottomInput && (
							<form
								className="zdc-user-popout-message-box"
								onSubmit={(event) => {
									event.preventDefault();
									const trimmed = draftMessage.trim();
									if (trimmed.length === 0) return;
									profile.onMessageSubmit?.(trimmed);
									setDraftMessage('');
								}}
							>
								<input
									aria-label={profile.messagePlaceholder ?? `Message @${profile.username}`}
									className="zdc-user-popout-input"
									onChange={(event) => setDraftMessage(event.target.value)}
									placeholder={profile.messagePlaceholder ?? `Message @${displayName}`}
									type="text"
									value={draftMessage}
								/>
							</form>
						)}
					</div>
				</aside>
			</FloatingPortal>
		</span>
	);
}

export interface MentionPopoverTriggerProps {
	kind: 'channel' | 'role' | 'everyone' | 'here';
	id?: string;
	label: string;
	description?: string;
	color?: string;
	href?: string;
	className?: string;
	onTriggerClick?: () => void;
}

export function MentionPopoverTrigger({
	kind,
	id,
	label,
	description,
	color,
	href,
	className,
	onTriggerClick,
}: MentionPopoverTriggerProps) {
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLSpanElement>(null);
	const close = useCallback(() => setOpen(false), []);

	const triggerClass = className
		? `zdc-mention zdc-mention-interactive zdc-mention-${kind} ${className}`
		: `zdc-mention zdc-mention-interactive zdc-mention-${kind}`;

	const roleStyle: CSSProperties | undefined =
		kind === 'role' && color !== undefined
			? ({
					'--zdc-role-color': color,
					backgroundColor: `${color}26`,
					color,
				} as CSSProperties)
			: undefined;

	if (href !== undefined) {
		return (
			<a
				className={triggerClass}
				href={href}
				onClick={onTriggerClick}
				rel="noreferrer noopener"
				style={roleStyle}
				target="_blank"
			>
				{label}
			</a>
		);
	}

	const kindHeading =
		kind === 'channel'
			? 'Channel'
			: kind === 'role'
				? 'Role'
				: kind === 'everyone'
					? 'Server mention'
					: 'Online mention';

	const fallbackDescription =
		kind === 'everyone'
			? 'Notifies all members with access to this channel.'
			: kind === 'here'
				? 'Notifies all online members in this channel.'
				: undefined;

	const resolvedDescription = description ?? fallbackDescription;

	return (
		<span className="zdc-popout-anchor" ref={rootRef}>
			<button
				aria-expanded={open}
				aria-haspopup="dialog"
				className={triggerClass}
				onClick={() => {
					setOpen((prev) => !prev);
					onTriggerClick?.();
				}}
				style={roleStyle}
				type="button"
			>
				{label}
			</button>
			<FloatingPortal anchorRef={rootRef} mode="popover-start" onClose={close} open={open}>
				<aside aria-label={label} className="zdc-mention-popover">
					<span className="zdc-mention-popover-kicker">{kindHeading}</span>
					<div className="zdc-mention-popover-title">
						{kind === 'role' && color !== undefined && (
							<span
								aria-hidden="true"
								className="zdc-role-dot"
								style={{ backgroundColor: color }}
							/>
						)}
						<strong>{label}</strong>
					</div>
					{resolvedDescription !== undefined && (
						<p className="zdc-mention-popover-desc">{resolvedDescription}</p>
					)}
					{id !== undefined && <span className="zdc-mention-popover-id">ID: {id}</span>}
				</aside>
			</FloatingPortal>
		</span>
	);
}

export interface CommandPillControlProps {
	label: ReactNode;
	details?: string;
	showIcon?: boolean;
	className?: string;
}

export function CommandPillControl({
	label,
	details,
	showIcon = true,
	className,
}: CommandPillControlProps) {
	const [pinned, setPinned] = useState(false);
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	const [mounted, setMounted] = useState(false);
	const rootRef = useRef<HTMLSpanElement>(null);
	const close = useCallback(() => {
		setPinned(false);
		setHovered(false);
		setFocused(false);
	}, []);

	useEffect(() => {
		setMounted(true);
	}, []);

	const icon = showIcon ? (
		<svg aria-hidden="true" className="zdc-command-icon" height="12" viewBox="0 0 16 16" width="12">
			<circle cx="4.5" cy="4.5" fill="currentColor" r="2" />
			<circle cx="11.5" cy="4.5" fill="currentColor" r="2" />
			<circle cx="4.5" cy="11.5" fill="currentColor" r="2" />
			<path d="M9.5 11.5a2 2 0 1 1 4 0 2 2 0 0 1-4 0Z" fill="currentColor" />
		</svg>
	) : null;

	const pillClass = className ? `zdc-command ${className}` : 'zdc-command';

	if (details === undefined || details.length === 0) {
		return (
			<span className={pillClass}>
				{icon}
				<span>{label}</span>
			</span>
		);
	}

	const tooltipVisible = pinned || hovered || focused;

	return (
		<span
			className={pinned ? 'zdc-command-wrap zdc-command-wrap-open' : 'zdc-command-wrap'}
			ref={rootRef}
		>
			<button
				aria-expanded={pinned}
				className={`${pillClass} zdc-command-interactive`}
				onBlur={() => setFocused(false)}
				onClick={() => setPinned((prev) => !prev)}
				onFocus={() => setFocused(true)}
				onMouseEnter={() => setHovered(true)}
				onMouseLeave={() => setHovered(false)}
				type="button"
			>
				{icon}
				<span>{label}</span>
			</button>
			{!mounted && (
				<span className="zdc-command-tooltip" role="tooltip">
					{details}
				</span>
			)}
			<FloatingPortal
				anchorRef={rootRef}
				mode="tooltip-top"
				onClose={pinned ? close : undefined}
				open={mounted && tooltipVisible}
				pointerEvents="none"
			>
				<span className="zdc-command-tooltip zdc-command-tooltip-portal" role="tooltip">
					{details}
				</span>
			</FloatingPortal>
		</span>
	);
}

const DEFAULT_VOICE_WAVEFORM: ReadonlyArray<number> = [
	28, 52, 74, 40, 88, 66, 95, 48, 70, 32, 60, 82, 46, 76, 36, 58, 42, 24, 62, 78, 50, 34, 68, 44,
];

const DEFAULT_PLAYBACK_RATES: ReadonlyArray<number> = [1, 1.5, 2];

function parseDurationSeconds(value: string | undefined): number {
	if (value === undefined) return 15;
	const parts = value
		.trim()
		.split(':')
		.map((part) => Number.parseInt(part, 10));
	if (parts.some((part) => Number.isNaN(part) || part < 0)) return 15;
	if (parts.length === 2) {
		const minutes = parts[0] ?? 0;
		const seconds = parts[1] ?? 0;
		return Math.max(1, minutes * 60 + seconds);
	}
	if (parts.length === 3) {
		const hours = parts[0] ?? 0;
		const minutes = parts[1] ?? 0;
		const seconds = parts[2] ?? 0;
		return Math.max(1, hours * 3600 + minutes * 60 + seconds);
	}
	return 15;
}

function formatAudioTime(seconds: number): string {
	const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
	const minutes = Math.floor(safe / 60);
	const remaining = safe % 60;
	return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

export interface VoiceMessageControlProps
	extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'title'> {
	duration?: string;
	src?: string;
	waveform?: ReadonlyArray<number>;
	playbackRates?: ReadonlyArray<number>;
	title?: string;
	onPlayStateChange?: (playing: boolean) => void;
}

export function VoiceMessageControl({
	duration,
	src,
	waveform = DEFAULT_VOICE_WAVEFORM,
	playbackRates = DEFAULT_PLAYBACK_RATES,
	title,
	className,
	onPlayStateChange,
	...props
}: VoiceMessageControlProps) {
	const safeSrc = normalizeAudioUrl(src);
	const fallbackDuration = useMemo(() => parseDurationSeconds(duration), [duration]);
	const [playing, setPlaying] = useState(false);
	const [currentTime, setCurrentTime] = useState(0);
	const [totalDuration, setTotalDuration] = useState(fallbackDuration);
	const [rateIndex, setRateIndex] = useState(0);
	const [muted, setMuted] = useState(false);
	const [audioError, setAudioError] = useState(false);
	const [scrubbing, setScrubbing] = useState(false);

	const audioRef = useRef<HTMLAudioElement>(null);
	const waveRef = useRef<HTMLDivElement>(null);
	const lastFrameRef = useRef<number | null>(null);
	const currentTimeRef = useRef(0);
	currentTimeRef.current = currentTime;

	const rates = playbackRates.length > 0 ? playbackRates : DEFAULT_PLAYBACK_RATES;
	const playbackRate = rates[rateIndex % rates.length] ?? 1;

	useEffect(() => {
		setTotalDuration(fallbackDuration);
		currentTimeRef.current = 0;
		setCurrentTime(0);
		setPlaying(false);
		setAudioError(false);
	}, [fallbackDuration]);

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;
		audio.playbackRate = playbackRate;
	}, [playbackRate]);

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;
		audio.muted = muted;
	}, [muted]);

	useEffect(() => {
		if (!playing) {
			lastFrameRef.current = null;
			return;
		}
		if (safeSrc !== undefined) {
			let frameId = 0;
			const tick = () => {
				const audio = audioRef.current;
				if (audio && !audio.paused) {
					currentTimeRef.current = audio.currentTime;
					setCurrentTime(audio.currentTime);
					frameId = window.requestAnimationFrame(tick);
				}
			};
			frameId = window.requestAnimationFrame(tick);
			return () => window.cancelAnimationFrame(frameId);
		}

		let frameId = 0;
		const tick = (now: number) => {
			const previous = lastFrameRef.current ?? now;
			lastFrameRef.current = now;
			const deltaSeconds = ((now - previous) / 1000) * playbackRate;
			const next = currentTimeRef.current + deltaSeconds;
			if (next >= totalDuration) {
				currentTimeRef.current = totalDuration;
				setCurrentTime(totalDuration);
				setPlaying(false);
				onPlayStateChange?.(false);
				return;
			}
			currentTimeRef.current = next;
			setCurrentTime(next);
			frameId = window.requestAnimationFrame(tick);
		};
		frameId = window.requestAnimationFrame(tick);
		return () => window.cancelAnimationFrame(frameId);
	}, [playing, safeSrc, playbackRate, totalDuration, onPlayStateChange]);

	useEffect(() => {
		return () => {
			audioRef.current?.pause();
		};
	}, []);

	const seekToSeconds = useCallback(
		(targetSeconds: number) => {
			const clamped = clampValue(targetSeconds, 0, totalDuration);
			currentTimeRef.current = clamped;
			setCurrentTime(clamped);
			const audio = audioRef.current;
			if (audio && safeSrc !== undefined && Number.isFinite(audio.duration)) {
				audio.currentTime = clampValue(clamped, 0, audio.duration);
			}
		},
		[safeSrc, totalDuration],
	);

	const seekFromClientX = useCallback(
		(clientX: number) => {
			const waveEl = waveRef.current;
			if (!waveEl) return;
			const rect = waveEl.getBoundingClientRect();
			if (rect.width <= 0) return;
			const ratio = clampValue((clientX - rect.left) / rect.width, 0, 1);
			seekToSeconds(ratio * totalDuration);
		},
		[seekToSeconds, totalDuration],
	);

	const togglePlay = () => {
		if (safeSrc !== undefined) {
			const audio = audioRef.current;
			if (!audio) return;
			setAudioError(false);
			if (playing) {
				audio.pause();
				setPlaying(false);
				onPlayStateChange?.(false);
				return;
			}
			if (currentTime >= totalDuration - 0.05) {
				audio.currentTime = 0;
				setCurrentTime(0);
			}
			audio.playbackRate = playbackRate;
			audio.muted = muted;
			const playPromise = audio.play();
			if (playPromise !== undefined) {
				playPromise
					.then(() => {
						setPlaying(true);
						onPlayStateChange?.(true);
					})
					.catch(() => {
						setPlaying(false);
						setAudioError(true);
						onPlayStateChange?.(false);
					});
			} else {
				setPlaying(true);
				onPlayStateChange?.(true);
			}
			return;
		}

		if (playing) {
			setPlaying(false);
			onPlayStateChange?.(false);
		} else {
			if (currentTime >= totalDuration - 0.05) {
				setCurrentTime(0);
			}
			setPlaying(true);
			onPlayStateChange?.(true);
		}
	};

	const handleWavePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		setScrubbing(true);
		seekFromClientX(event.clientX);
	};

	const handleWavePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (!scrubbing) return;
		seekFromClientX(event.clientX);
	};

	const handleWavePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (!scrubbing) return;
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		setScrubbing(false);
	};

	const handleWaveKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
			event.preventDefault();
			seekToSeconds(currentTime + 2);
		} else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
			event.preventDefault();
			seekToSeconds(currentTime - 2);
		} else if (event.key === 'Home') {
			event.preventDefault();
			seekToSeconds(0);
		} else if (event.key === 'End') {
			event.preventDefault();
			seekToSeconds(totalDuration);
		} else if (event.key === ' ' || event.key === 'Enter') {
			event.preventDefault();
			togglePlay();
		}
	};

	const progress = totalDuration > 0 ? clampValue(currentTime / totalDuration, 0, 1) : 0;
	const displayTime =
		playing || currentTime > 0
			? formatAudioTime(currentTime)
			: (duration ?? formatAudioTime(totalDuration));
	const totalFormatted = formatAudioTime(totalDuration);

	const bars = waveform.map((level, position) => ({
		id: `bar-${position}`,
		level: clampValue(level, 18, 100),
		ratio: (position + 0.5) / Math.max(1, waveform.length),
	}));

	return (
		<section
			{...props}
			aria-label={props['aria-label'] ?? title ?? 'Voice message'}
			className={
				className
					? `zdc-voice-message ${playing ? 'zdc-voice-message-playing' : ''} ${className}`
					: `zdc-voice-message ${playing ? 'zdc-voice-message-playing' : ''}`
			}
		>
			{safeSrc !== undefined && (
				<audio
					onEnded={() => {
						setPlaying(false);
						setCurrentTime(totalDuration);
						onPlayStateChange?.(false);
					}}
					onError={() => {
						setPlaying(false);
						setAudioError(true);
					}}
					onLoadedMetadata={(event) => {
						const mediaDuration = event.currentTarget.duration;
						if (Number.isFinite(mediaDuration) && mediaDuration > 0) {
							setTotalDuration(mediaDuration);
						}
					}}
					onPause={() => {
						setPlaying(false);
					}}
					onPlay={() => {
						setPlaying(true);
					}}
					onTimeUpdate={(event) => {
						if (!scrubbing) {
							setCurrentTime(event.currentTarget.currentTime);
						}
					}}
					preload="metadata"
					ref={audioRef}
					src={safeSrc}
				>
					<track kind="captions" />
				</audio>
			)}
			<button
				aria-label={playing ? 'Pause voice message' : 'Play voice message'}
				aria-pressed={playing}
				className="zdc-voice-play"
				onClick={togglePlay}
				type="button"
			>
				{playing ? (
					<svg aria-hidden="true" height="14" viewBox="0 0 16 16" width="14">
						<rect fill="currentColor" height="11" rx="1.2" width="3.5" x="3" y="2.5" />
						<rect fill="currentColor" height="11" rx="1.2" width="3.5" x="9.5" y="2.5" />
					</svg>
				) : (
					<svg aria-hidden="true" height="14" viewBox="0 0 16 16" width="14">
						<path d="M4.2 2.4 13.4 8l-9.2 5.6V2.4Z" fill="currentColor" />
					</svg>
				)}
			</button>
			<div
				aria-label="Audio progress"
				aria-valuemax={Math.round(totalDuration)}
				aria-valuemin={0}
				aria-valuenow={Math.round(currentTime)}
				aria-valuetext={`${formatAudioTime(currentTime)} of ${totalFormatted}`}
				className={scrubbing ? 'zdc-voice-wave zdc-voice-wave-scrubbing' : 'zdc-voice-wave'}
				onKeyDown={handleWaveKeyDown}
				onPointerCancel={handleWavePointerUp}
				onPointerDown={handleWavePointerDown}
				onPointerMove={handleWavePointerMove}
				onPointerUp={handleWavePointerUp}
				ref={waveRef}
				role="slider"
				tabIndex={0}
			>
				{bars.map((bar) => {
					const played = progress > 0 && bar.ratio <= progress;
					return (
						<span
							className={played ? 'zdc-voice-bar zdc-voice-bar-played' : 'zdc-voice-bar'}
							key={bar.id}
							style={{ height: `${bar.level}%` }}
						/>
					);
				})}
			</div>
			<span
				className="zdc-voice-duration"
				title={
					audioError
						? 'Unable to play audio source'
						: `${formatAudioTime(currentTime)} / ${totalFormatted}`
				}
			>
				{audioError ? 'Err' : displayTime}
			</span>
			{rates.length > 1 && (
				<button
					aria-label={`Playback speed ${playbackRate}x`}
					className="zdc-voice-speed"
					onClick={() => setRateIndex((prev) => (prev + 1) % rates.length)}
					title="Change playback speed"
					type="button"
				>
					{playbackRate}x
				</button>
			)}
			{safeSrc !== undefined && (
				<button
					aria-label={muted ? 'Unmute audio' : 'Mute audio'}
					aria-pressed={muted}
					className={muted ? 'zdc-voice-mute zdc-voice-mute-active' : 'zdc-voice-mute'}
					onClick={() => setMuted((prev) => !prev)}
					title={muted ? 'Unmute' : 'Mute'}
					type="button"
				>
					{muted ? (
						<svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
							<path
								d="M11 5 6 9H3v6h3l5 4V5Zm5.5 4.5 4 4m0-4-4 4"
								fill="none"
								stroke="currentColor"
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth="2"
							/>
						</svg>
					) : (
						<svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
							<path
								d="M11 5 6 9H3v6h3l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6"
								fill="none"
								stroke="currentColor"
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth="2"
							/>
						</svg>
					)}
				</button>
			)}
		</section>
	);
}

const HIGHLIGHT_TIMERS = new WeakMap<HTMLElement, number>();

function findMessageElement(
	targetId: string,
	root: Document | DocumentFragment,
): HTMLElement | null {
	const byId = root.getElementById(targetId);
	if (byId instanceof HTMLElement) return byId;
	const candidates = root.querySelectorAll<HTMLElement>('[data-zdc-message-id]');
	for (const candidate of candidates) {
		if (candidate.getAttribute('data-zdc-message-id') === targetId) {
			return candidate;
		}
	}
	return null;
}

export function jumpToDiscordMessage(
	targetMessageId: string,
	highlightDurationMs = 2000,
	root?: Document | DocumentFragment,
): boolean {
	if (!root && typeof document === 'undefined') return false;
	const element = findMessageElement(targetMessageId, root ?? document);
	if (!element) return false;
	const prefersReducedMotion =
		typeof window !== 'undefined' &&
		typeof window.matchMedia === 'function' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	element.scrollIntoView({
		behavior: prefersReducedMotion ? 'auto' : 'smooth',
		block: 'center',
	});
	const existingTimer = HIGHLIGHT_TIMERS.get(element);
	if (existingTimer !== undefined) {
		window.clearTimeout(existingTimer);
	}
	element.classList.remove('zdc-message-jump-highlight');
	void element.offsetWidth;
	element.classList.add('zdc-message-jump-highlight');
	const timerId = window.setTimeout(() => {
		element.classList.remove('zdc-message-jump-highlight');
		HIGHLIGHT_TIMERS.delete(element);
	}, highlightDurationMs);
	HIGHLIGHT_TIMERS.set(element, timerId);
	return true;
}

export interface ReplyJumpControlProps {
	targetMessageId?: string;
	highlightDurationMs?: number;
	onJumpToMessage?: (targetMessageId: string) => void;
	onReplyClick?: () => void;
	ariaLabel?: string;
	className?: string;
	children: ReactNode;
}

export function ReplyJumpControl({
	targetMessageId,
	highlightDurationMs = 2000,
	onJumpToMessage,
	onReplyClick,
	ariaLabel = 'Jump to referenced message',
	className,
	children,
}: ReplyJumpControlProps) {
	return (
		<button
			aria-label={ariaLabel}
			className={className ? `zdc-reply-jump ${className}` : 'zdc-reply-jump'}
			onClick={(event) => {
				if (targetMessageId !== undefined) {
					const root = event.currentTarget.getRootNode();
					jumpToDiscordMessage(
						targetMessageId,
						highlightDurationMs,
						root instanceof ShadowRoot ? root : event.currentTarget.ownerDocument,
					);
					onJumpToMessage?.(targetMessageId);
				}
				onReplyClick?.();
			}}
			type="button"
		>
			{children}
		</button>
	);
}

export interface SpoilerMaskControlProps {
	className?: string;
	children: ReactNode;
}

export function SpoilerMaskControl({ className, children }: SpoilerMaskControlProps) {
	const [revealed, setRevealed] = useState(false);

	return (
		<span
			className={
				className
					? `zdc-spoiler-box ${revealed ? 'zdc-spoiler-revealed' : ''} ${className}`
					: `zdc-spoiler-box ${revealed ? 'zdc-spoiler-revealed' : ''}`
			}
		>
			<span className="zdc-spoiler-content">{children}</span>
			{!revealed && (
				<button
					aria-label="Reveal spoiler"
					className="zdc-spoiler-overlay"
					onClick={() => setRevealed(true)}
					type="button"
				>
					<span aria-hidden="true" className="zdc-spoiler-badge">
						SPOILER
					</span>
				</button>
			)}
		</span>
	);
}

const EphemeralDismissContext = createContext<(() => void) | null>(null);

export interface EphemeralDismissBoundaryProps {
	children: ReactNode;
}

export function EphemeralDismissBoundary({ children }: EphemeralDismissBoundaryProps) {
	const [dismissed, setDismissed] = useState(false);
	const dismiss = useCallback(() => setDismissed(true), []);

	if (dismissed) return null;

	return (
		<EphemeralDismissContext.Provider value={dismiss}>{children}</EphemeralDismissContext.Provider>
	);
}

export interface EphemeralDismissButtonProps {
	label: ReactNode;
	onDismiss?: () => void;
}

export function EphemeralDismissButton({ label, onDismiss }: EphemeralDismissButtonProps) {
	const dismissFromContext = useContext(EphemeralDismissContext);

	return (
		<button
			className="zdc-ephemeral-dismiss"
			onClick={() => {
				if (onDismiss !== undefined) {
					onDismiss();
				} else {
					dismissFromContext?.();
				}
			}}
			type="button"
		>
			{label}
		</button>
	);
}

export interface ThreadCardControlProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	name: ReactNode;
	messageCount?: ReactNode;
	lastAuthor?: ReactNode;
	lastAuthorAvatar?: string;
	lastMessagePreview?: ReactNode;
	formattedTimestamp?: string;
	defaultOpen?: boolean;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	onOpenThread?: () => void;
	children?: ReactNode;
}

export function ThreadCardControl({
	name,
	messageCount,
	lastAuthor,
	lastAuthorAvatar,
	lastMessagePreview,
	formattedTimestamp,
	defaultOpen = false,
	open: controlledOpen,
	onOpenChange,
	onOpenThread,
	children,
	className,
	onClick,
	...props
}: ThreadCardControlProps) {
	const isStaticRender = useContext(StaticRenderContext);
	const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
	const isOpen = controlledOpen ?? uncontrolledOpen;
	const hasPanel = children !== undefined;
	const isInteractive =
		hasPanel || onOpenThread !== undefined || onOpenChange !== undefined || onClick !== undefined;
	const avatarUrl = normalizeMediaUrl(lastAuthorAvatar);

	const toggleThread = () => {
		const nextOpen = !isOpen;
		if (controlledOpen === undefined && hasPanel) {
			setUncontrolledOpen(nextOpen);
		}
		onOpenChange?.(nextOpen);
		onOpenThread?.();
	};

	const cardBody = (
		<>
			<div className="zdc-thread-top">
				<span aria-hidden="true" className="zdc-thread-hash">
					<svg aria-hidden="true" height="15" viewBox="0 0 24 24" width="15">
						<path
							d="M5.43 21a1 1 0 0 1-.97-1.24l1-4H3a1 1 0 1 1 0-2h2.96l1-4H4a1 1 0 1 1 0-2h3.46l1-4.24a1 1 0 1 1 1.94.48L9.52 8h4.96l1-4.24a1 1 0 1 1 1.94.48L16.54 8H20a1 1 0 1 1 0 2h-3.96l-1 4H19a1 1 0 1 1 0 2h-4.46l-1 4.24a1 1 0 1 1-1.94-.48L12.48 16H7.52l-1 4.24a1 1 0 0 1-.97.76h-.12ZM9.02 10l-1 4h4.96l1-4H9.02Z"
							fill="currentColor"
						/>
					</svg>
				</span>
				<strong className="zdc-thread-name">{name}</strong>
				{messageCount !== undefined && <span className="zdc-thread-count">{messageCount}</span>}
				{isInteractive && (
					<span
						aria-hidden="true"
						className={isOpen ? 'zdc-thread-chevron zdc-thread-chevron-open' : 'zdc-thread-chevron'}
					>
						›
					</span>
				)}
			</div>
			{(lastAuthor !== undefined || lastMessagePreview !== undefined) && (
				<div className="zdc-thread-preview">
					{avatarUrl !== undefined && !avatarUrl.startsWith('attachment://') && (
						<img alt="" className="zdc-thread-avatar" src={avatarUrl} />
					)}
					{lastAuthor !== undefined && <strong>{lastAuthor}</strong>}
					{lastMessagePreview !== undefined && (
						<span className="zdc-thread-preview-text">{lastMessagePreview}</span>
					)}
					{formattedTimestamp !== undefined && <time>{formattedTimestamp}</time>}
				</div>
			)}
		</>
	);

	return (
		<div
			{...props}
			className={
				className
					? `zdc-thread-wrap ${isOpen ? 'zdc-thread-wrap-open' : ''} ${className}`
					: `zdc-thread-wrap ${isOpen ? 'zdc-thread-wrap-open' : ''}`
			}
		>
			{isInteractive ? (
				<button
					aria-expanded={hasPanel ? isOpen : undefined}
					className="zdc-thread-card zdc-thread-card-interactive"
					onClick={(event) => {
						toggleThread();
						onClick?.(event as unknown as Parameters<NonNullable<typeof onClick>>[0]);
					}}
					type="button"
				>
					{cardBody}
				</button>
			) : (
				<div className="zdc-thread-card">{cardBody}</div>
			)}
			{hasPanel && (isOpen || isStaticRender) && (
				<section
					aria-label={typeof name === 'string' ? `${name} thread` : 'Thread'}
					className="zdc-thread-panel"
					hidden={!isOpen}
				>
					<header className="zdc-thread-panel-header">
						<div className="zdc-thread-panel-title">
							<span aria-hidden="true">#</span>
							<strong>{name}</strong>
							{messageCount !== undefined && (
								<span className="zdc-thread-panel-count">{messageCount}</span>
							)}
						</div>
						<button
							aria-label="Close thread"
							className="zdc-thread-panel-close"
							onClick={toggleThread}
							type="button"
						>
							✕
						</button>
					</header>
					<div className="zdc-thread-panel-messages">{children}</div>
				</section>
			)}
		</div>
	);
}
