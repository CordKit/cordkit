import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ComponentType } from '@cordkit/core';

const load = process.argv[2]
	? createRequire(path.resolve(process.argv[2], 'package.json'))
	: createRequire(import.meta.url);
const { ComponentType: upstream } = load('discord-api-types/v10');
// Known upstream entries outside the builder surface. Match name AND value.
const expected = { ...ComponentType, SelectMenu: 3, ContentInventoryEntry: 16 };
function changes(current) {
	const reported = Object.fromEntries(
		Object.entries(current).filter(([, value]) => typeof value === 'number'),
	);
	assert.ok(Object.keys(reported).length, 'Missing Discord component enum');
	return [...new Set([...Object.keys(reported), ...Object.keys(expected)])]
		.filter((key) => expected[key] !== reported[key])
		.map((key) => `${key}: expected ${expected[key]}, upstream ${reported[key]}`);
}
assert.ok(
	changes({ ...upstream, FutureComponent: 999 }).some((row) => row.startsWith('FutureComponent:')),
);
const drift = changes(upstream);
for (const line of drift) console.error(`::error title=Discord component change::${line}`);
assert.deepEqual(drift, []);
console.log('Discord API v10 component IDs match CordKit and the two documented exceptions.');
