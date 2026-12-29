import { assembleReleasePlan } from '@changesets/assemble-release-plan';
import { readConfig } from '@changesets/config';
import { readPreState } from '@changesets/pre';
import { readChangesets } from '@changesets/read';
import { getPackages } from '@manypkg/get-packages';

// Project exactly the versions Changesets would write, without editing the checkout.
export async function releaseVersions(root: string) {
	const workspaces = await getPackages(root);
	const [{ config, errors, warnings }, changesets, pre] = await Promise.all([
		readConfig(root, workspaces),
		readChangesets(root),
		readPreState(root),
	]);
	if (!config || warnings.length) throw new Error([...(errors ?? []), ...warnings].join('\n'));
	const plan = assembleReleasePlan(changesets, workspaces, config, pre);
	return new Map(
		plan.releases
			.filter((release) => release.type !== 'none')
			.map((release) => [release.name, release.newVersion]),
	);
}
