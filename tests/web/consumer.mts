import { defineCordKitPreview } from '@cordkit/web';
import { createElement, TextDisplay } from '@cordkit/web/components';
import { renderPayloadToDom } from '@cordkit/web/dom';
import { CordKitPreviewElement } from '@cordkit/web/element';
import { renderPlaygroundToDom } from '@cordkit/web/playground';
import { DEFAULT_PLAYGROUND_PRESETS } from '@cordkit/web/presets';
import '@cordkit/web/styles.css';
import '@cordkit/web/playground.css';

defineCordKitPreview();
const el = new CordKitPreviewElement();
el.payload = { content: 'Hello' };
renderPlaygroundToDom({ presets: DEFAULT_PLAYGROUND_PRESETS });
createElement(TextDisplay, { content: 'ok' });
renderPayloadToDom({ content: 'ok' });
