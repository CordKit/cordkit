export const packageFolders = ['core', 'react', 'transcripts', 'web'] as const;
export type PackageFolder = (typeof packageFolders)[number];

export const releaseTag = 'latest';

export function checkRelease(version: string, configuredTag?: string, requestedTag?: string) {
	if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version))
		throw new Error(`Expected a stable version for latest, got ${version}`);
	if (configuredTag !== releaseTag || (requestedTag !== undefined && requestedTag !== releaseTag))
		throw new Error('All CordKit packages must use the latest npm tag.');
}

// A missing npm package has no trusted publisher configured yet. Keep the
// existing packages releasable while new names await their first manual release.
export function canDeferFirstRelease(folder: PackageFolder, selected: boolean) {
	return !selected && (folder === 'web' || folder === 'transcripts');
}

export const webAssets = [
	'dist/preact.LICENSE',
	'dist/browser.iife.js',
	'dist/playground.iife.js',
	'dist/browser.mjs',
	'dist/playground.mjs',
];

export function checkPackageFiles(
	folder: PackageFolder,
	files: Set<string>,
	exports: Record<string, Record<string, string>>,
) {
	for (const name of [
		'package.json',
		'README.md',
		'LICENSE',
		'dist/index.js',
		'dist/index.d.ts',
		...Object.values(exports).flatMap((entry) =>
			Object.values(entry).map((path) => path.replace(/^\.\//, '')),
		),
		...(folder === 'web' ? webAssets : []),
	]) {
		if (!files.has(name)) throw new Error(`Missing ${name} in ${folder}`);
	}
	for (const name of files) {
		if (folder === 'web' && webAssets.includes(name)) continue;
		if (!/^(?:package\.json|README\.md|LICENSE|dist\/[\w.-]+\.(?:js|css|d\.ts))$/.test(name))
			throw new Error(`Unexpected artifact ${name}`);
	}
}
