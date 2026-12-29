// The same components and serializer as @cordkit/react, compiled for Preact.
export * from '@cordkit/react';
export { createElement, Fragment } from 'react';

import { type ComponentChild, render } from 'preact';
import type { ReactNode } from 'react';
export function mount(node: ReactNode, target: Element | ShadowRoot): () => void {
	render(node as ComponentChild, target);
	return () => render(null, target);
}
