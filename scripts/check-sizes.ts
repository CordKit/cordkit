import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { releaseVersions } from './release-versions';

const root = resolve(import.meta.dirname, '..');
const versions = await releaseVersions(root);
const failures: string[] = [];
function check(label: string, bytes: number, budgetKiB: number) {
	const line = `${label}: ${(bytes / 1024).toFixed(2)} / ${budgetKiB} KiB`;
	console.log(line);
	if (bytes > budgetKiB * 1024) failures.push(line);
}
for (const [folder, budget] of Object.entries({
	core: 19,
	react: 68,
	web: 395,
	transcripts: 64,
})) {
	const { name, version }: { name: string; version: string } = JSON.parse(
		await readFile(resolve(root, 'packages', folder, 'package.json'), 'utf8'),
	);
	const packed = resolve(
		root,
		'dist/npm',
		`cordkit-${folder}-${versions.get(name) ?? version}.tgz`,
	);
	check(name, (await stat(packed)).size, budget);
}
for (const [file, budget] of Object.entries({ 'browser.iife.js': 67, 'playground.iife.js': 75 })) {
	const source = await readFile(resolve(root, 'packages/web/dist', file));
	check(`${file} gzip`, gzipSync(source).length, budget);
}
if (failures.length) throw Error(`Size budgets exceeded\n${failures.join('\n')}`);
