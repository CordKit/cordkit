import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { checkedUrl, type TranscriptStorage, uniqueName, validateKey } from './storage';

export function localStorage({
	directory,
	baseUrl,
}: {
	directory: string;
	baseUrl: string;
}): TranscriptStorage {
	const root = resolve(directory);
	const base = new URL(checkedUrl(baseUrl));
	if (!base.pathname.endsWith('/')) base.pathname += '/';
	return {
		async upload(file) {
			file.signal?.throwIfAborted();
			const key = uniqueName(file);
			await mkdir(root, { recursive: true, mode: 0o700 });
			await writeFile(resolve(root, key), file.bytes, { flag: 'wx', mode: 0o600 });
			return { key, url: new URL(key, base).href };
		},
		async delete(key) {
			validateKey(key);
			await unlink(resolve(root, key));
		},
	};
}
