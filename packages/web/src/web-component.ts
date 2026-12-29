import { themeName } from '@cordkit/core';
import { disposeDomPreview, renderPayloadToDom } from './dom-renderer';
import { isPreviewPayload, parsePayloadString, presetOptions, presetPayload } from './payload';
import type { CordKitPlaygroundProps } from './react';

import type {
	PlaygroundPreset,
	PreviewInteractionDetail,
	PreviewMode,
	PreviewPayloadInput,
	PreviewRenderOptions,
	PreviewTheme,
} from './types';

declare const CORDKIT_PREVIEW_STYLES: string;

// Construct a sheet once per document, including when a page mounts many previews.
function sharedStyle(css: string) {
	const sheets = new WeakMap<Document, CSSStyleSheet>();
	return (root: ShadowRoot) => {
		const doc = root.ownerDocument;
		const Sheet = doc.defaultView?.CSSStyleSheet;
		if (Sheet?.prototype.replaceSync && 'adoptedStyleSheets' in root) {
			let sheet = sheets.get(doc);
			if (!sheet) {
				sheet = new Sheet();
				sheet.replaceSync(css);
				sheets.set(doc, sheet);
			}
			root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
		} else {
			const style = doc.createElement('style');
			style.textContent = css;
			root.append(style);
		}
	};
}
const applyStyles = sharedStyle(`:host { display:block; }\n${CORDKIT_PREVIEW_STYLES}`);

interface Playground {
	presets: readonly PlaygroundPreset[];
	render(props: CordKitPlaygroundProps, doc: Document): HTMLElement;
	applyStyles: (root: ShadowRoot) => void;
}

let playground: Playground | undefined;
// Only connected elements awaiting a late import need to be refreshed.
const waiting = new Set<CordKitPreviewElement>();
export function installPlayground(extension: Omit<Playground, 'applyStyles'>, css: string) {
	playground = { ...extension, applyStyles: sharedStyle(css) };
	for (const element of waiting) element.render();
	waiting.clear();
}

const VALID_THEMES: ReadonlySet<string> = new Set(['dark', 'ash', 'darker', 'onyx', 'light']);
const BaseElement: typeof HTMLElement =
	typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

const strings = {
	author: 'author',
	avatar: 'avatar',
	timestamp: 'timestamp',
	'bot-badge-label': 'botBadgeLabel',
	'timestamp-title': 'timestampTitle',
	'role-color': 'roleColor',
	'guild-tag': 'guildTag',
	'message-id': 'messageId',
	'edited-label': 'editedLabel',
	'silent-label': 'silentLabel',
	'ephemeral-notice': 'ephemeralNotice',
	'ephemeral-dismiss-label': 'ephemeralDismissLabel',
	'modal-title': 'modalTitle',
	'app-name': 'appName',
	'app-icon': 'appIcon',
	'submit-label': 'submitLabel',
	'cancel-label': 'cancelLabel',
	'submission-notice': 'submissionNotice',
	locale: 'locale',
	'time-zone': 'timeZone',
	'components-class': 'className',
} as const;
const booleans = {
	bot: 'bot',
	verified: 'verified',
	'show-header': 'showHeader',
	edited: 'edited',
	ephemeral: 'ephemeral',
	'show-close-button': 'showCloseButton',
} as const;

export class CordKitPreviewElement extends BaseElement {
	static readonly observedAttributes = [
		'theme',
		'mode',
		'payload',
		'preset',
		'highlighted',
		'playground',
		'editable',
		'show-json',
		'show-event-log',
		'app-icon-loading',
		...Object.keys(strings),
		...Object.keys(booleans),
	];
	#payload: PreviewPayloadInput | null = null;
	#options: PreviewRenderOptions = {};
	#presets?: readonly PlaygroundPreset[];
	#mount: HTMLDivElement | null = null;
	#root: HTMLElement | null = null;
	#invalid = false;
	#editorStyled = false;

	get payload() {
		return this.#payload;
	}
	set payload(value: PreviewPayloadInput | string | null) {
		this.#payload = typeof value === 'string' ? parsePayloadString(value) : value;
		this.#invalid = value !== null && this.#payload === null;
		this.render();
	}
	get options() {
		return this.#options;
	}
	set options(value: PreviewRenderOptions) {
		this.#options = value;
		this.render();
	}
	get presets() {
		return this.#presets ?? playground?.presets ?? [];
	}
	set presets(value: readonly PlaygroundPreset[]) {
		this.#presets = value;
		this.render();
	}
	get theme(): PreviewTheme {
		const raw = this.getAttribute('theme');
		return raw && VALID_THEMES.has(raw)
			? (raw as PreviewTheme)
			: (themeName(this.#options.theme) ?? 'dark');
	}
	set theme(value: PreviewTheme) {
		this.setAttribute('theme', value);
	}
	get mode(): PreviewMode | undefined {
		const raw = this.getAttribute('mode');
		return raw === 'modal' || raw === 'message' ? raw : this.#options.mode;
	}
	set mode(value: PreviewMode | undefined) {
		if (value === undefined) this.removeAttribute('mode');
		else this.setAttribute('mode', value);
	}
	get preset() {
		return this.getAttribute('preset');
	}
	set preset(value: string | null) {
		if (value === null) this.removeAttribute('preset');
		else this.setAttribute('preset', value);
	}

	connectedCallback() {
		// Upgrade properties assigned before the browser loaded the definition.
		for (const key of ['options', 'presets', 'theme', 'mode', 'preset', 'payload']) {
			const own = Object.getOwnPropertyDescriptor(this, key);
			if (!own || !('value' in own)) continue;
			const value: unknown = own.value;
			Reflect.deleteProperty(this, key);
			if (
				key === 'payload' &&
				!isPreviewPayload(value) &&
				typeof value !== 'string' &&
				value !== null
			)
				continue;
			Reflect.set(this, key, value);
		}
		if (!this.shadowRoot) {
			const shadow = this.attachShadow({ mode: 'open' });
			applyStyles(shadow);
			this.#mount = this.ownerDocument.createElement('div');
			shadow.append(this.#mount);
		}
		this.render();
	}
	disconnectedCallback() {
		this.#dispose();
	}
	attributeChangedCallback(name: string, previous: string | null, next: string | null) {
		if (previous === next && name !== 'preset' && name !== 'payload') return;
		if (name === 'theme') {
			if (this.hasAttribute('playground')) {
				this.#mount
					?.querySelector<HTMLButtonElement>(`[data-preview-theme="${this.theme}"]`)
					?.click();
				return;
			}
			for (const element of this.shadowRoot?.querySelectorAll<HTMLElement>('[data-theme]') ?? [])
				element.dataset.theme = this.theme;
			return;
		}
		if (name === 'payload') {
			this.payload = next;
			return;
		}
		if (name === 'preset' && next) {
			this.payload = null;
			return;
		}
		this.render();
	}
	#dispose() {
		waiting.delete(this);
		if (this.#root) disposeDomPreview(this.#root);
		this.#root = null;
	}
	render() {
		if (!this.isConnected || !this.#mount) return;
		this.#dispose();
		const editor = this.hasAttribute('playground') ? playground : undefined;
		const preset =
			this.#payload === null && !this.#invalid
				? this.presets.find((item) => item.id === this.preset)
				: undefined;
		const payload = this.#payload ?? (preset && presetPayload(preset));
		if (!editor && (!payload || this.hasAttribute('playground'))) {
			const needsEditor =
				!playground &&
				(this.hasAttribute('playground') || (this.preset && !this.#presets && !this.#invalid));
			if (needsEditor) waiting.add(this);
			const error = this.ownerDocument.createElement('div');
			error.className = 'zdc-root zdc-unknown-component';
			error.dataset.theme = this.theme;
			error.textContent = this.#invalid
				? 'Invalid CordKit payload.'
				: needsEditor
					? 'Import @cordkit/web/playground to use the editor or built-in presets.'
					: 'Set a CordKit payload or choose a preset.';
			this.#mount.replaceChildren(error);
			return;
		}
		const options: PreviewRenderOptions = {
			...(preset && !editor && presetOptions(preset)),
			...this.#options,
			theme:
				typeof this.#options.theme === 'object'
					? { ...this.#options.theme, extends: this.theme }
					: this.theme,
			...(this.mode && { mode: this.mode }),
		};
		for (const [attribute, key] of Object.entries(strings)) {
			const value = this.getAttribute(attribute);
			if (value !== null) options[key] = value;
		}
		for (const [attribute, key] of Object.entries(booleans)) {
			const value = this.getAttribute(attribute);
			if (value !== null) options[key] = value !== 'false';
		}
		const highlighted = this.getAttribute('highlighted');
		if (highlighted !== null)
			options.highlighted =
				highlighted === 'jump' || highlighted === 'mention' ? highlighted : highlighted !== 'false';
		const loading = this.getAttribute('app-icon-loading');
		if (loading === 'lazy' || loading === 'eager') options.appIconLoading = loading;
		options.onInteraction = (detail) => {
			this.#options.onInteraction?.(detail);
			this.dispatchEvent(
				new CustomEvent<PreviewInteractionDetail>('cordkit-interaction', {
					detail,
					bubbles: true,
					composed: true,
				}),
			);
		};
		if (editor) {
			if (this.shadowRoot && !this.#editorStyled) {
				editor.applyStyles(this.shadowRoot);
				this.#editorStyled = true;
			}
			this.#root = editor.render(
				{
					options,
					presets: this.presets,
					...(preset && { initialPreset: preset.id }),
					...(this.#payload && { initialPayload: this.#payload }),
					initialTheme: this.theme,
					editable: this.getAttribute('editable') !== 'false',
					showJson: this.getAttribute('show-json') !== 'false',
					showEventLog: this.getAttribute('show-event-log') !== 'false',
				},
				this.ownerDocument,
			);
		} else if (payload) {
			this.#root = renderPayloadToDom(payload, options, this.ownerDocument);
		} else return;
		this.#mount.replaceChildren(this.#root);
	}
}
export function defineCordKitPreview(tagName = 'cordkit-preview'): void {
	if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
	customElements.define(
		tagName,
		tagName === 'cordkit-preview' ? CordKitPreviewElement : class extends CordKitPreviewElement {},
	);
}
