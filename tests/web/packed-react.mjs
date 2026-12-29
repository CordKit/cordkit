import assert from 'node:assert/strict';
import { CordKitPlayground, CordKitPreview } from '@cordkit/web/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

assert.match(
	renderToStaticMarkup(createElement(CordKitPreview, { payload: { content: '**Hello**' } })),
	/Hello/,
);
assert.match(
	renderToStaticMarkup(createElement(CordKitPlayground, { initialPreset: 'ticket' })),
	/Ticket #0142/,
);
console.log('Packed Web React adapter OK', process.versions.bun ?? process.version);
