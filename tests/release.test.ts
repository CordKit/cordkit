import { describe, expect, it } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
	canDeferFirstRelease,
	checkPackageFiles,
	checkRelease,
	packageFolders,
	webAssets,
} from '../scripts/release-policy';
import { releaseVersions } from '../scripts/release-versions';

describe('npm release preparation', () => {
	it('rejects prerelease versions and non-default registry tags', () => {
		expect(() => checkRelease('0.1.0-beta.1', 'latest')).toThrow('stable version');
		expect(() => checkRelease('0.1.0', 'next')).toThrow('latest');
		expect(() => checkRelease('0.1.0', 'latest', 'next')).toThrow('latest');
		expect(() => checkRelease('0.1.0', 'latest', 'latest')).not.toThrow();
	});
	it('only defers the first Web and Transcripts releases in a batch CI run', () => {
		for (const folder of packageFolders) {
			expect(canDeferFirstRelease(folder, true)).toBe(false);
			expect(canDeferFirstRelease(folder, false)).toBe(
				folder === 'web' || folder === 'transcripts',
			);
		}
	});
	it('prepares all four configured packages for latest', async () => {
		const root = resolve(import.meta.dirname, '..');
		const versions = await releaseVersions(root);
		expect(packageFolders).toEqual(['core', 'react', 'transcripts', 'web']);
		for (const folder of packageFolders) {
			const pkg: {
				name: string;
				version: string;
				private?: boolean;
				publishConfig: { access: string; tag: string };
			} = JSON.parse(await readFile(resolve(root, 'packages', folder, 'package.json'), 'utf8'));
			expect(pkg.private).not.toBe(true);
			expect(pkg.publishConfig.access).toBe('public');
			const version = versions.get(pkg.name) ?? pkg.version;
			expect(version).toBe(
				versions.get('@cordkit/core') ??
					JSON.parse(await readFile(resolve(root, 'packages/core/package.json'), 'utf8')).version,
			);
			expect(pkg.publishConfig.tag).toBe('latest');
			expect(() => checkRelease(version, pkg.publishConfig.tag)).not.toThrow();
		}
	});
	it('requires the standalone builds and Preact notice and rejects source files', () => {
		const files = new Set([
			'package.json',
			'README.md',
			'LICENSE',
			'dist/index.js',
			'dist/index.d.ts',
			...webAssets,
		]);
		const entries = { '.': { import: './dist/index.js', types: './dist/index.d.ts' } };
		expect(() => checkPackageFiles('web', files, entries)).not.toThrow();
		for (const path of webAssets) {
			const missing = new Set(files);
			missing.delete(path);
			expect(() => checkPackageFiles('web', missing, entries)).toThrow(path);
		}
		files.add('dist/private.ts');
		expect(() => checkPackageFiles('web', files, entries)).toThrow('Unexpected artifact');
	});
	it('keeps docs version pill, changelog and package docs in sync with package versions', async () => {
		const root = resolve(import.meta.dirname, '..');
		const corePkg: { version: string } = JSON.parse(
			await readFile(resolve(root, 'packages/core/package.json'), 'utf8'),
		);
		const reactPkg: { version: string } = JSON.parse(
			await readFile(resolve(root, 'packages/react/package.json'), 'utf8'),
		);
		expect(reactPkg.version).toBe(corePkg.version);

		const heroSource = await readFile(
			resolve(root, 'docs/src/components/HeroShowcase.tsx'),
			'utf8',
		);
		expect(heroSource).toContain("import corePkg from '../../../packages/core/package.json'");
		expect(heroSource).toContain('v{corePkg.version}');
		expect(heroSource).not.toMatch(/v\d+\.\d+\.\d+/);

		const docsChangelog = await readFile(
			resolve(root, 'docs/src/content/docs/reference/changelog.mdx'),
			'utf8',
		);
		const latestDocRelease = /^## `(\d+\.\d+\.\d+)`/m.exec(docsChangelog)?.[1];
		expect(latestDocRelease).toBe(corePkg.version);

		const coreChangelog = await readFile(resolve(root, 'packages/core/CHANGELOG.md'), 'utf8');
		expect(coreChangelog).toContain(`## ${corePkg.version}`);

		const versions = await releaseVersions(root);
		const plannedVersion = versions.get('@cordkit/core') ?? corePkg.version;
		const webDoc = await readFile(resolve(root, 'docs/src/content/docs/web.mdx'), 'utf8');
		const webPeerMatch = /@cordkit\/react@\^(\d+\.\d+\.\d+)/.exec(webDoc);
		if (webPeerMatch) {
			expect(webPeerMatch[1]).toBe(plannedVersion);
		}
	});
});
