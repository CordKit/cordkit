import { defineConfig } from 'tsdown';

export default defineConfig({
	entry: ['src/index.ts'],
	format: 'esm',
	dts: true,
	outDir: 'dist',
	clean: true,
	unbundle: true,
	fixedExtension: false,
	deps: {
		neverBundle: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
	},
});
