'use client';

import type { ReactNode } from 'react';
import { StaticRenderContext } from './static-context';

/** Include closed thread panels and supported popovers in static HTML.
 * Supply viewer scripts separately or use @cordkit/transcripts.
 */
export function DiscordStaticMarkupProvider({ children }: { children: ReactNode }) {
	return <StaticRenderContext.Provider value={true}>{children}</StaticRenderContext.Provider>;
}
