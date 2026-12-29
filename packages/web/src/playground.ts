import type { ComponentChild } from 'preact';
import { createElement } from 'react';
import { mountPreview } from './dom-renderer';
import { DEFAULT_PLAYGROUND_PRESETS } from './presets.js';
import { CordKitPlayground, type CordKitPlaygroundProps } from './react';
import { defineCordKitPreview, installPlayground } from './web-component';

declare const CORDKIT_PLAYGROUND_STYLES: string;

export function renderPlaygroundToDom(
	props: CordKitPlaygroundProps = {},
	doc: Document = document,
): HTMLElement {
	const root = doc.createElement('div');
	mountPreview(createElement(CordKitPlayground, props) as ComponentChild, root);
	return root;
}

installPlayground(
	{ presets: DEFAULT_PLAYGROUND_PRESETS, render: renderPlaygroundToDom },
	CORDKIT_PLAYGROUND_STYLES,
);
defineCordKitPreview();

export * as components from './components';
export * from './index';
export { DEFAULT_PLAYGROUND_PRESETS };
