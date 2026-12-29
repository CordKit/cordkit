import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { PackageFolder } from './release-policy';
import { releaseVersions } from './release-versions';

const root = resolve(import.meta.dirname, '..');
const { values, positionals } = parseArgs({
	options: { 'registry-deps': { type: 'boolean' }, package: { type: 'string' } },
	allowPositionals: true,
});
const versions = await releaseVersions(root);
async function dependency(name: PackageFolder) {
	const { version: current }: { version: string } = JSON.parse(
		await readFile(resolve(root, 'packages', name, 'package.json'), 'utf8'),
	);
	const spec = `@cordkit/${name}`;
	const version = versions.get(spec) ?? current;
	return values['registry-deps'] && (name === 'core' || name === 'react')
		? `${spec}@${version}`
		: resolve(root, `dist/npm/cordkit-${name}-${version}.tgz`);
}

async function checkConsumer(name: 'transcripts' | 'web') {
	const dir = await mkdtemp(resolve(tmpdir(), 'cordkit-consumer-'));
	function run(command: string[], quiet = false) {
		const proc = Bun.spawnSync(command, {
			cwd: dir,
			stdout: quiet ? 'pipe' : 'inherit',
			stderr: 'inherit',
		});
		if (proc.exitCode !== 0)
			throw new Error(`Failed: ${command[0]} ${proc.stdout?.toString() ?? ''}`);
	}
	async function verify(files: string[], deps: string[]) {
		for (const file of files)
			await copyFile(resolve(root, 'tests', name, file), resolve(dir, file));
		run(['npm', 'install', '--ignore-scripts', '--no-audit', '--no-fund', ...deps]);
		run(['npm', 'ls', '--all'], true);
		run([
			'node',
			'./node_modules/typescript/bin/tsc',
			'--strict',
			'--exactOptionalPropertyTypes',
			'--target',
			'es2022',
			'--module',
			'nodenext',
			...(name !== 'web' ? ['--lib', 'es2022', '--types', 'node'] : []),
			'--noEmit',
			...files.filter((f) => f.endsWith('.mts')),
		]);
		for (const bin of ['node', 'bun', ...positionals])
			for (const file of files.filter((f) => f.endsWith('.mjs'))) run([bin, file]);
	}
	try {
		await writeFile(
			resolve(dir, 'package.json'),
			JSON.stringify({ name: 'cordkit-consumer', type: 'module', private: true }),
		);
		const deps = [await dependency('core'), await dependency(name), 'typescript@7.1.2'];
		if (name === 'transcripts') {
			await verify(
				['consumer.mts', 'packed.mjs'],
				[...deps, await dependency('react'), 'discord.js@14.29.0', '@types/node@22'],
			);
		} else {
			// Verify plain browser consumers before installing the optional React peers.
			await verify(['consumer.mts', 'packed.mjs'], deps);
			await verify(
				['react-consumer.mts', 'packed-react.mjs'],
				[await dependency('react'), 'react@19', 'react-dom@19'],
			);
		}
	} finally {
		await rm(dir, { recursive: true, force: true, maxRetries: 3 });
	}
}
if (values.package && values.package !== 'web' && values.package !== 'transcripts')
	throw new Error('Unknown consumer');
for (const name of ['transcripts', 'web'] as const)
	if (!values.package || values.package === name) await checkConsumer(name);
