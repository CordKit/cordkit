import { CordKitPlayground, CordKitPreview } from '@cordkit/web/react';
import { createElement } from 'react';

createElement(CordKitPreview, { payload: { content: 'Preview' } });
createElement(CordKitPlayground, { initialPreset: 'ticket' });
