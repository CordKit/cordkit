import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDirectory = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptsDirectory, '..');
const stylesheetSource = resolve(root, 'packages/react/src/styles.css');
const declarationSource = resolve(root, 'packages/react/src/styles.css.d.ts');
const stylesheetTarget = resolve(root, 'packages/react/dist/styles.css');
const declarationTarget = resolve(root, 'packages/react/dist/styles.css.d.ts');

await mkdir(dirname(stylesheetTarget), { recursive: true });
await Promise.all([
	copyFile(stylesheetSource, stylesheetTarget),
	copyFile(declarationSource, declarationTarget),
]);
