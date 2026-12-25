import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

interface PublishablePackageJson {
	name: string;
	version: string;
	dependencies?: Record<string, string>;
}

const REGISTRY = 'https://registry.npmjs.org/';
const PACKAGE_DIRS = ['packages/core', 'packages/react'] as const;

const args = new Set(process.argv.slice(2));
const useProvenance = args.has('--provenance');
const dryRun = args.has('--dry-run');
const runChangesetTag = args.has('--tag');

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptsDir, '..');

function runCommand(
	cmd: ReadonlyArray<string>,
	cwd: string,
): {
	exitCode: number;
	stdout: string;
	stderr: string;
} {
	const proc = Bun.spawnSync([...cmd], {
		cwd,
		stdout: 'pipe',
		stderr: 'pipe',
	});
	return {
		exitCode: proc.exitCode,
		stdout: proc.stdout.toString('utf8'),
		stderr: proc.stderr.toString('utf8'),
	};
}

function runInherited(cmd: ReadonlyArray<string>, cwd: string): number {
	const proc = Bun.spawnSync([...cmd], {
		cwd,
		stdout: 'inherit',
		stderr: 'inherit',
		stdin: 'inherit',
	});
	return proc.exitCode;
}

function isPublishablePackageJson(value: unknown): value is PublishablePackageJson {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const record = value as Record<string, unknown>;
	return typeof record.name === 'string' && typeof record.version === 'string';
}

async function readPackageJson(pkgDir: string): Promise<{
	raw: string;
	parsed: PublishablePackageJson;
	filePath: string;
}> {
	const filePath = resolve(rootDir, pkgDir, 'package.json');
	const raw = await readFile(filePath, 'utf8');
	const parsed: unknown = JSON.parse(raw);
	if (!isPublishablePackageJson(parsed)) {
		throw new Error(`Invalid package.json at ${filePath}`);
	}
	return { raw, parsed, filePath };
}

function checkRegistryStatus(
	name: string,
	version: string,
): 'not_found' | 'version_exists' | 'ready_to_publish' {
	const pkgLookup = runCommand(['npm', 'view', name, 'version', '--registry', REGISTRY], rootDir);
	if (pkgLookup.exitCode !== 0) {
		if (pkgLookup.stderr.includes('E404') || pkgLookup.stdout.includes('E404')) {
			return 'not_found';
		}
		throw new Error(
			`Failed to query npm registry for ${name}: ${pkgLookup.stderr.trim() || pkgLookup.stdout.trim()}`,
		);
	}

	const verLookup = runCommand(
		['npm', 'view', `${name}@${version}`, 'version', '--registry', REGISTRY],
		rootDir,
	);
	if (verLookup.exitCode === 0 && verLookup.stdout.trim() === version) {
		return 'version_exists';
	}

	return 'ready_to_publish';
}

const corePkg = await readPackageJson('packages/core');
const coreVersion = corePkg.parsed.version;
let publishedCount = 0;

for (const pkgDir of PACKAGE_DIRS) {
	const { raw, parsed, filePath } = await readPackageJson(pkgDir);
	const status = checkRegistryStatus(parsed.name, parsed.version);

	if (status === 'version_exists') {
		console.log(`Skipping ${parsed.name}@${parsed.version} (already published on npmjs.com).`);
		continue;
	}

	if (status === 'not_found' && useProvenance && !dryRun) {
		console.log(
			`Skipping ${parsed.name}@${parsed.version}: package is not yet on npmjs.com. Publish the initial version manually with "bun run publish:packages" and configure npm Trusted Publisher for release.yml first.`,
		);
		continue;
	}

	const workspaceRef = parsed.dependencies?.['@cordkit/core'];
	const needsRewrite = workspaceRef === 'workspace:*';

	if (needsRewrite) {
		const updated = raw.replace(
			'"@cordkit/core": "workspace:*"',
			`"@cordkit/core": "^${coreVersion}"`,
		);
		await writeFile(filePath, updated, 'utf8');
	}

	try {
		const publishArgs = ['npm', 'publish', '--access', 'public', '--registry', REGISTRY];
		if (useProvenance) {
			publishArgs.push('--provenance');
		}
		if (dryRun) {
			publishArgs.push('--dry-run');
		}

		console.log(`Publishing ${parsed.name}@${parsed.version}...`);
		const exitCode = runInherited(publishArgs, resolve(rootDir, pkgDir));
		if (exitCode !== 0) {
			process.exit(exitCode);
		}
		publishedCount += 1;
	} finally {
		if (needsRewrite) {
			await writeFile(filePath, raw, 'utf8');
		}
	}
}

if (runChangesetTag && publishedCount > 0 && !dryRun) {
	const tagExitCode = runInherited(['bunx', 'changeset', 'tag'], rootDir);
	if (tagExitCode !== 0) {
		process.exit(tagExitCode);
	}
}
