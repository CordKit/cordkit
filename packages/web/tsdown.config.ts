import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type UserConfig } from 'tsdown';
import { clientBoundary } from '../../scripts/client-boundary.mts';

const runtimeModules = [
	'react/jsx-runtime',
	'react/jsx-dev-runtime',
	'@cordkit/react',
	'preact',
	'react',
	'react-dom',
];
function inlineCss(path: string) {
	return JSON.stringify(
		readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n'),
	);
}
const webRuntime: UserConfig = {
	alias: {
		'react/jsx-runtime': fileURLToPath(import.meta.resolve('preact/jsx-runtime')),
		'react/jsx-dev-runtime': fileURLToPath(import.meta.resolve('preact/jsx-dev-runtime')),
		'react-dom': fileURLToPath(import.meta.resolve('preact/compat')),
		react: fileURLToPath(import.meta.resolve('preact/compat')),
	},
	define: {
		CORDKIT_PREVIEW_STYLES: inlineCss('../react/src/styles.css'),
		CORDKIT_PLAYGROUND_STYLES: inlineCss('./src/playground.css'),
	},
	inputOptions: {
		onLog(level, log, forward) {
			if (
				log.code === 'MODULE_LEVEL_DIRECTIVE' &&
				(log.id?.replaceAll('\\', '/').endsWith('/react/dist/client-controls.js') ||
					log.id?.replaceAll('\\', '/').endsWith('/web/src/react.tsx')) &&
				log.message.includes('use client')
			)
				return;
			forward(level, log);
		},
	},
	outDir: 'dist',
};
const standalone = (name: string, source: string): UserConfig => ({
	...webRuntime,
	entry: { [name]: source },
	format: ['esm', 'iife'],
	globalName: 'CordKitPreview',
	dts: false,
	clean: false,
	minify: true,
	deps: {
		dts: { neverBundle: ['react'], alwaysBundle: ['@cordkit/react'] },
		onlyBundle: ['preact'],
		alwaysBundle: ['@cordkit/core', ...runtimeModules],
	},
});
export default defineConfig([
	{
		...webRuntime,
		entry: [
			'src/index.ts',
			'src/element.ts',
			'src/components.ts',
			'src/dom.ts',
			'src/playground.ts',
		],
		format: 'esm',
		dts: true,
		clean: true,
		fixedExtension: false,
		deps: {
			dts: { neverBundle: ['react'], alwaysBundle: ['@cordkit/react'] },
			onlyBundle: ['preact'],
			alwaysBundle: runtimeModules,
			// The React entry emits the framework-independent presets once for both runtimes.
			neverBundle: ['./presets.js'],
		},
	},
	{
		entry: ['src/react.tsx', 'src/presets.ts'],
		format: 'esm',
		dts: true,
		outDir: 'dist',
		clean: false,
		...clientBoundary(['react'], 'presets.js'),
		fixedExtension: false,
		deps: {
			neverBundle: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', '@cordkit/react'],
		},
	},
	standalone('browser', 'src/element.ts'),
	standalone('playground', 'src/playground.ts'),
]);
