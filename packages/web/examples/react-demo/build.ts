import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = dirname(fileURLToPath(import.meta.url));
const outdir = resolve(directory, 'dist');

await mkdir(outdir, { recursive: true });

const result = await Bun.build({
	entrypoints: [resolve(directory, 'main.tsx')],
	outdir,
	target: 'browser',
	format: 'iife',
	minify: false,
	naming: {
		entry: 'demo.[ext]',
		asset: '[name].[ext]',
	},
});

if (!result.success) {
	for (const log of result.logs) console.error(log);
	process.exit(1);
}

console.log(`Built ${result.outputs.length} files in ${outdir}`);
