'use client';
import {
	ComponentType,
	type MessageComponent,
	type ModalComponent,
	themeName,
	type ValidationIssue,
	validateComponentEmbed,
	validateMessageComponents,
	validateModalComponents,
} from '@cordkit/core';
import type { ComponentInteractionEvent } from '@cordkit/react';
import { CordKitPreview } from './preview';

export { isPreviewPayload } from './payload';
export { CordKitPreview, type CordKitPreviewProps } from './preview';

import { useEffect, useMemo, useState } from 'react';
import { parsePayloadString, presetOptions, presetPayload } from './payload';
import { DEFAULT_PLAYGROUND_PRESETS } from './presets.js';
import type {
	PlaygroundPreset,
	PreviewPayloadInput,
	PreviewRenderOptions,
	PreviewTheme,
} from './types';

const THEMES: ReadonlyArray<PreviewTheme> = ['dark', 'ash', 'darker', 'onyx', 'light'];

export interface CordKitPlaygroundProps {
	options?: PreviewRenderOptions;
	presets?: ReadonlyArray<PlaygroundPreset>;
	initialPreset?: string;
	initialPayload?: PreviewPayloadInput;
	initialTheme?: PreviewTheme;
	editable?: boolean;
	showJson?: boolean;
	showEventLog?: boolean;
	className?: string;
	onInteraction?: (event: ComponentInteractionEvent) => void;
}

function serializePreset(preset: PlaygroundPreset): string {
	return JSON.stringify(presetPayload(preset), null, 2);
}
function countMessageMetrics(components: ReadonlyArray<MessageComponent>): {
	count: number;
	chars: number;
} {
	let count = 0;
	let chars = 0;
	const walk = (item: unknown) => {
		if (typeof item !== 'object' || item === null) return;
		const record = item as Record<string, unknown>;
		if (typeof record.type === 'number') {
			count += 1;
			if (record.type === ComponentType.TextDisplay && typeof record.content === 'string') {
				chars += record.content.length;
			}
		}
		if (Array.isArray(record.components)) {
			for (const child of record.components) walk(child);
		}
		if (Array.isArray(record.items)) {
			for (const child of record.items) walk(child);
		}
		if (Array.isArray(record.groups)) {
			for (const child of record.groups) walk(child);
		}
		if (record.accessory !== undefined) walk(record.accessory);
	};
	for (const root of components) walk(root);
	return { count, chars };
}

interface ParsedPlaygroundState {
	parseError: string | null;
	payload: PreviewPayloadInput | null;
	issues: readonly ValidationIssue[];
	countLabel: string;
	charsLabel: string;
}
function parseEditedJson(raw: string, preset: PlaygroundPreset): ParsedPlaygroundState {
	try {
		const payload = parsePayloadString(raw);
		if (!payload) throw new Error('Expected a message, history, modal or component embed.');
		if ('component' in payload) {
			const check = validateComponentEmbed(payload);
			return {
				payload,
				parseError: null,
				issues: check.success ? [] : check.issues,
				countLabel: 'Link embed',
				charsLabel: 'Validated via validateComponentEmbed()',
			};
		}
		if ('custom_id' in payload || (preset.mode === 'modal' && Array.isArray(payload))) {
			const items =
				'components' in payload ? payload.components : Array.isArray(payload) ? payload : undefined;
			if (!items) throw new Error('Missing modal components.');
			const check = validateModalComponents(items as readonly ModalComponent[]);
			return {
				payload,
				parseError: null,
				issues: check.success ? [] : check.issues,
				countLabel: `${items.length} / 5 top-level modal items`,
				charsLabel: 'Validated via validateModalComponents()',
			};
		}
		const lists: Array<readonly MessageComponent[]> =
			'messages' in payload
				? payload.messages.map((item) => ('components' in item ? (item.components ?? []) : []))
				: [
						('components' in payload
							? (payload.components ?? [])
							: Array.isArray(payload)
								? payload
								: []) as readonly MessageComponent[],
					];
		const issues = lists.flatMap((list) => {
			const check = validateMessageComponents(list);
			return check.success ? [] : check.issues;
		});
		const metrics = countMessageMetrics(lists.flat());
		return {
			payload,
			parseError: null,
			issues,
			countLabel: lists.length > 1 ? `${lists.length} entries` : `${metrics.count} / 40 components`,
			charsLabel:
				lists.length > 1
					? `${metrics.chars} TextDisplay chars`
					: `${metrics.chars} / 4,000 TextDisplay chars`,
		};
	} catch (error) {
		return {
			parseError: error instanceof Error ? error.message : 'Invalid JSON syntax.',
			payload: null,
			issues: [],
			countLabel: 'Parse error',
			charsLabel: 'Fix JSON to preview',
		};
	}
}
export function CordKitPlayground({
	presets = DEFAULT_PLAYGROUND_PRESETS,
	initialPreset,
	initialPayload,
	options,
	initialTheme = themeName(options?.theme) ?? 'dark',
	editable = true,
	showJson = true,
	showEventLog = true,
	className,
	onInteraction,
}: CordKitPlaygroundProps) {
	const resolvedPresets = presets.length > 0 ? presets : DEFAULT_PLAYGROUND_PRESETS;
	const fallbackPreset = DEFAULT_PLAYGROUND_PRESETS[0];
	const startingPreset =
		resolvedPresets.find((item) => item.id === initialPreset) ??
		resolvedPresets[0] ??
		fallbackPreset;

	const [custom, setCustom] = useState(initialPayload !== undefined);
	const [activePresetId, setActivePresetId] = useState<string>(startingPreset?.id ?? '');
	const [theme, setTheme] = useState<PreviewTheme>(initialTheme);
	const [jsonText, setJsonText] = useState<string>(() =>
		initialPayload
			? JSON.stringify(initialPayload, null, 2)
			: startingPreset
				? serializePreset(startingPreset)
				: '[]',
	);
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		if (!copied) return;
		const id = window.setTimeout(() => setCopied(false), 1800);
		return () => window.clearTimeout(id);
	}, [copied]);
	const [log, setLog] = useState<string>('Ready. Interact with components or edit JSON.');

	const activePreset = resolvedPresets.find((item) => item.id === activePresetId) ?? startingPreset;

	const state = useMemo(
		() => (activePreset ? parseEditedJson(jsonText, activePreset) : null),
		[jsonText, activePreset],
	);

	if (!activePreset || !state) {
		return null;
	}

	const isValid = state.parseError === null && state.issues.length === 0;

	const handleSelectPreset = (next: PlaygroundPreset) => {
		setCustom(false);
		setActivePresetId(next.id);
		setJsonText(serializePreset(next));
		setLog(`Loaded preset: ${next.label}`);
	};

	const handleReset = () => {
		setJsonText(
			custom && initialPayload
				? JSON.stringify(initialPayload, null, 2)
				: serializePreset(activePreset),
		);
		setLog(custom ? 'Reset custom preview' : `Reset preset: ${activePreset.label}`);
	};

	const handleCopy = () => {
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(jsonText).then(
				() => {
					setCopied(true);
				},
				() => setLog('Clipboard access denied.'),
			);
		}
	};

	const previewOptions: PreviewRenderOptions = {
		...(!custom && presetOptions(activePreset)),
		mode:
			state.payload &&
			('custom_id' in state.payload ||
				(Array.isArray(state.payload) && activePreset.mode === 'modal'))
				? 'modal'
				: 'message',
		...options,
		theme: typeof options?.theme === 'object' ? { ...options.theme, extends: theme } : theme,
		onInteraction: (detail) => {
			setLog(
				[
					detail.source,
					detail.customId,
					detail.label,
					detail.value === undefined ? undefined : JSON.stringify(detail.value),
				]
					.filter(Boolean)
					.join(' · '),
			);
			options?.onInteraction?.(detail);
		},
	};

	return (
		<div className={className ? `ckp-root ${className}` : 'ckp-root'} data-theme={theme}>
			<div className="ckp-toolbar">
				<div className="ckp-group">
					<span className="ckp-label">Preset</span>
					{resolvedPresets.map((item) => (
						<button
							className={
								!custom && activePreset.id === item.id ? 'ckp-pill ckp-pill-active' : 'ckp-pill'
							}
							key={item.id}
							onClick={() => handleSelectPreset(item)}
							type="button"
						>
							{item.label}
						</button>
					))}
				</div>

				<div className="ckp-group">
					<span className="ckp-label">Theme</span>
					{THEMES.map((item) => (
						<button
							className={theme === item ? 'ckp-pill ckp-pill-active' : 'ckp-pill'}
							key={item}
							data-preview-theme={item}
							onClick={() => setTheme(item)}
							type="button"
						>
							{item}
						</button>
					))}
				</div>
			</div>

			<div className={showJson ? 'ckp-split' : 'ckp-single'}>
				<div className="ckp-card">
					<div className="ckp-card-bar">
						<span className="ckp-card-title">Live Preview ({theme})</span>
					</div>
					<div className="ckp-card-body">
						{state.parseError !== null ? (
							<div className="ckp-error-box">
								<strong>JSON Parse Error</strong>
								<p>{state.parseError}</p>
							</div>
						) : state.payload ? (
							<div className={previewOptions.mode === 'modal' ? 'ckp-modal-center' : undefined}>
								<CordKitPreview
									key={custom ? 'custom' : activePreset.id}
									payload={state.payload}
									options={previewOptions}
									{...(onInteraction && { onComponentInteraction: onInteraction })}
								/>
							</div>
						) : null}
					</div>
					{showEventLog && (
						<div className="ckp-log">
							<strong>Event</strong>
							<span>{log}</span>
						</div>
					)}
				</div>

				{showJson && (
					<div className="ckp-card">
						<div className="ckp-card-bar">
							<span className="ckp-card-title">
								{editable ? 'Editable Discord JSON Payload' : 'Validated Discord JSON Payload'}
							</span>
							<div className="ckp-card-actions">
								{editable && (
									<button className="ckp-action-btn" onClick={handleReset} type="button">
										Reset
									</button>
								)}
								<button className="ckp-action-btn" onClick={handleCopy} type="button">
									{copied ? 'Copied' : 'Copy JSON'}
								</button>
							</div>
						</div>

						{editable ? (
							<textarea
								aria-label="Discord Components JSON editor"
								className="ckp-json-editor"
								onChange={(event) => setJsonText(event.target.value)}
								spellCheck={false}
								value={jsonText}
							/>
						) : (
							<pre className="ckp-json-pre">{jsonText}</pre>
						)}

						{state.issues.length > 0 && (
							<ul className="ckp-issues">
								{state.issues.map((issue) => (
									<li key={`${issue.code}-${issue.path}-${issue.message}`}>
										<code>{issue.path}</code>: {issue.message}
									</li>
								))}
							</ul>
						)}

						<div className="ckp-budget">
							<span className={isValid ? 'ckp-status-ok' : 'ckp-status-err'}>
								{isValid ? 'Valid' : 'Invalid'}
							</span>
							<span>
								<strong>{state.countLabel}</strong>
							</span>
							<span>{state.charsLabel}</span>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
