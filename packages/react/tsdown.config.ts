import { defineConfig } from 'tsdown';
import { clientBoundary } from '../../scripts/client-boundary.mts';

export default defineConfig({
	entry: ['src/index.ts', 'src/static.tsx'],
	format: 'esm',
	dts: true,
	outDir: 'dist',
	clean: true,
	...clientBoundary(['client-controls', 'static']),
	fixedExtension: false,
	deps: {
		neverBundle: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
	},
});
