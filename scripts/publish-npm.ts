import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
	canDeferFirstRelease,
	checkPackageFiles,
	checkRelease,
	type PackageFolder,
	packageFolders,
	releaseTag,
} from './release-policy';
import { releaseVersions } from './release-versions';

const root = resolve(import.meta.dirname, '..');
const registry = 'https://registry.npmjs.org/';
const { values: flags } = parseArgs({
	options: {
		'pack-only': { type: 'boolean' },
		'dry-run': { type: 'boolean' },
		package: { type: 'string' },
		'dist-tag': { type: 'string' },
		tag: { type: 'boolean' },
		provenance: { type: 'boolean' },
	},
});
const packOnly = flags['pack-only'] || flags['dry-run'];
const requestedTag = flags['dist-tag'];
const output = resolve(root, 'dist/npm');
const selected = flags.package?.replace(/^@cordkit\//, '');
if (selected !== undefined && !packageFolders.some((folder) => folder === selected))
	throw new Error('Unknown package');
type Manifest = {
	name: string;
	version: string;
	private?: boolean;
	dependencies?: Record<string, string>;
	exports: Record<string, Record<string, string>>;
	peerDependencies?: Record<string, string>;
	publishConfig?: { access?: string; tag?: string };
	scripts?: Record<string, string>;
	devDependencies?: Record<string, string>;
};
const versions = await releaseVersions(root);
if (!packOnly && versions.size)
	throw new Error('Pending Changesets must be versioned before publishing.');
const all = new Map<string, Manifest>();
const targets: PackageFolder[] = [];
for (const folder of packageFolders) {
	const manifest: Manifest = JSON.parse(
		await readFile(resolve(root, 'packages', folder, 'package.json'), 'utf8'),
	);
	if (manifest.name !== `@cordkit/${folder}` || !manifest.version)
		throw new Error(`Invalid workspace ${folder}`);
	manifest.version = versions.get(manifest.name) ?? manifest.version;
	all.set(manifest.name, manifest);
	if (selected && selected !== folder) continue;
	if (manifest.private || manifest.publishConfig?.access !== 'public')
		throw new Error(`Package not configured for public access: ${manifest.name}`);
	// Check the entire release plan before processing the first tarball.
	checkRelease(manifest.version, manifest.publishConfig.tag, requestedTag);
	targets.push(folder);
}
if (new Set([...all.values()].map((item) => item.version)).size !== 1)
	throw Error('CordKit package versions must match');
function run(args: string[], cwd = root, allowMissing = false) {
	const proc = Bun.spawnSync(args, { cwd, stdout: 'pipe', stderr: 'pipe' });
	const err = proc.stderr.toString();
	if (proc.exitCode !== 0) {
		if (allowMissing && /E404/.test(err)) return '';
		throw new Error(`${args.slice(0, 2).join(' ')} failed: ${proc.stdout.toString()}\n${err}`);
	}
	return proc.stdout.toString().trim();
}
function published(spec: string) {
	return run(['npm', 'view', spec, 'version', '--registry', registry], root, true);
}
async function waitUntilPublished(spec: string, expected: string, attempts = 20, delayMs = 3000) {
	for (let attempt = 0; attempt < attempts; attempt += 1) {
		if (published(spec) === expected) return true;
		if (attempt + 1 < attempts) await Bun.sleep(delayMs);
	}
	return false;
}

async function pack(folder: PackageFolder, manifest: Manifest) {
	const stage = await mkdtemp(resolve(tmpdir(), 'cordkit-pack-'));
	try {
		const source = resolve(root, 'packages', folder);
		const { scripts: _scripts, devDependencies: _dev, ...data } = manifest;
		const internal = new Map<string, string>();
		for (const dependencies of [data.dependencies, data.peerDependencies]) {
			if (!dependencies) continue;
			for (const [name, range] of Object.entries(dependencies)) {
				if (!range.startsWith('workspace:')) continue;
				const local = all.get(name);
				if (!local || local.private) throw new Error(`Unpublishable dependency ${name}`);
				if (
					(folder === 'transcripts' || folder === 'web') &&
					!Bun.semver.satisfies(local.version, '>=0.2.0')
				)
					throw new Error(`${folder} requires ${name} 0.2.0 or later.`);
				dependencies[name] = `^${local.version}`;
				internal.set(name, local.version);
			}
		}
		const json = JSON.stringify(data, null, 2);
		if (json.includes('workspace:')) throw new Error('Unresolved workspace dependency');
		await writeFile(resolve(stage, 'package.json'), `${json}\n`);
		for (const item of ['dist', 'README.md', 'LICENSE'])
			await cp(resolve(source, item), resolve(stage, item), { recursive: true });
		const result: { filename: string; files: { path: string }[]; integrity: string }[] = JSON.parse(
			run(['npm', 'pack', '--json', '--ignore-scripts', '--pack-destination', output], stage),
		);
		const artifact = result[0];
		if (!artifact) throw new Error('No archive produced');
		const files = new Set(artifact.files.map((file) => file.path));
		checkPackageFiles(folder, files, data.exports);
		console.log(artifact.filename, artifact.integrity);
		return { path: resolve(output, artifact.filename), internal };
	} finally {
		await rm(stage, { recursive: true, force: true });
	}
}
await mkdir(output, { recursive: true });
for (const folder of targets) {
	const name = `@cordkit/${folder}`;
	const manifest = all.get(name);
	if (!manifest) throw new Error(`Unknown package: ${name}`);
	if (packOnly) {
		await pack(folder, manifest);
		continue;
	}
	const version = manifest.version;
	const spec = `${name}@${version}`;
	if (published(spec) === version) continue;
	if (flags.provenance && !published(name)) {
		if (!canDeferFirstRelease(folder, selected !== undefined))
			throw new Error(`First release requires manual setup: ${name}`);
		console.warn(`::warning::First release of ${spec} requires manual setup. Skipping in CI.`);
		continue;
	}
	const { path, internal } = await pack(folder, manifest);
	for (const [dependency, required] of internal) {
		if (published(`${dependency}@${required}`) !== required)
			throw new Error(`Publish dependency first: ${dependency}@${required}`);
	}
	if (folder === 'transcripts' || folder === 'web')
		run(['bun', 'scripts/test-packed.ts', '--registry-deps', `--package=${folder}`]);
	// Only publish the tarball inspected above. No lifecycle scripts or workspace rewrites.
	const command = [
		'npm',
		'publish',
		path,
		'--ignore-scripts',
		'--access',
		'public',
		'--registry',
		registry,
		'--tag',
		releaseTag,
	];
	if (flags.provenance) command.push('--provenance');
	const proc = Bun.spawnSync(command, {
		cwd: root,
		stdin: 'inherit',
		stdout: 'inherit',
		stderr: 'inherit',
	});
	if (proc.exitCode !== 0) throw new Error(`Publication failed for ${spec}`);
	if (!(await waitUntilPublished(`${name}@${releaseTag}`, version)))
		throw new Error(`Registry has not confirmed ${spec} as latest`);
	if (flags.tag) run(['git', 'tag', spec]);
}
