import { createContext } from 'react';

// Both entry points must read the same context instance.
export const StaticRenderContext = createContext(false);
