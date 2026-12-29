import { themeName } from '@cordkit/core';
import { type ComponentChild, render } from 'preact';
import { createElement } from 'react';
import { CordKitPreview } from './preview';
import type { PreviewPayloadInput, PreviewRenderOptions } from './types';

const mounted = new WeakSet<Element>();
export function mountPreview(node: ComponentChild, root: HTMLElement) {
	render(node, root);
	mounted.add(root);
}
export function disposeDomPreview(root: Element): void {
	if (mounted.delete(root)) render(null, root);
}

export function renderPayloadToDom(
	payload: PreviewPayloadInput,
	options: PreviewRenderOptions = {},
	doc: Document = document,
): HTMLElement {
	const root = doc.createElement('div');
	root.className = 'ck-preview';
	root.dataset.theme = themeName(options.theme) ?? 'dark';
	try {
		// This build aliases the shared JSX and hooks to the bundled Preact runtime.
		mountPreview(createElement(CordKitPreview, { payload, options }) as ComponentChild, root);
	} catch {
		render(null, root);
		const error = doc.createElement('div');
		error.className = 'zdc-root zdc-unknown-component';
		error.textContent = 'Invalid CordKit payload.';
		root.replaceChildren(error);
	}
	return root;
}
