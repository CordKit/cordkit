import { copyFile } from 'node:fs/promises';

const web = new URL('../packages/web/', import.meta.url);
await Promise.all([
	copyFile(new URL('../react/src/styles.css', web), new URL('dist/styles.css', web)),
	copyFile(new URL('src/playground.css', web), new URL('dist/playground.css', web)),
	copyFile(new URL('src/styles.css.d.ts', web), new URL('dist/styles.css.d.ts', web)),
	copyFile(new URL('node_modules/preact/LICENSE', web), new URL('dist/preact.LICENSE', web)),
]);
