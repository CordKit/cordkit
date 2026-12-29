import type { UserConfig } from 'tsdown';

// Unbundled modules retain their directives. Replace the generic warning for
// the declared client modules with a hard check of the actual emitted code.
export function clientBoundary(
	clientModules: readonly string[],
	serverEntry = 'index.js',
): UserConfig {
	return {
		unbundle: true,
		inputOptions: {
			onLog(level, log, forward) {
				if (
					level === 'warn' &&
					log.code === 'MODULE_LEVEL_DIRECTIVE' &&
					log.pos === 0 &&
					clientModules.some((moduleName) =>
						log.id?.replaceAll('\\', '/').endsWith(`/src/${moduleName}.tsx`),
					) &&
					log.message.includes('directive "use client"')
				)
					return;
				forward(level, log);
			},
		},
		hooks: {
			'build:done'({ chunks }) {
				for (const moduleName of clientModules) {
					const name = `${moduleName}.js`;
					const client = chunks.find((chunk) => chunk.fileName === name);
					if (client?.type !== 'chunk' || !/^['"]use client['"];/.test(client.code))
						throw new Error(`Missing use client directive in ${name}`);
				}
				const entry = chunks.find((chunk) => chunk.fileName === serverEntry);
				if (entry?.type !== 'chunk' || /^['"]use client['"];/.test(entry.code))
					throw new Error(`Expected a server-compatible ${serverEntry}`);
			},
		},
	};
}
