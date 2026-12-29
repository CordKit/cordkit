import { randomUUID } from 'node:crypto';

export interface StorageFile {
	name: string;
	bytes: Uint8Array;
	contentType: string;
	signal?: AbortSignal;
}

export interface StoredFile {
	key: string;
	url: string;
}

export interface TranscriptStorage {
	upload(file: StorageFile): Promise<StoredFile>;
	delete(key: string): Promise<void>;
}

export function uniqueName(file: StorageFile) {
	const ext = file.name.match(/\.([a-z0-9]{1,10})$/i)?.[1];
	if (!ext) throw new Error('Invalid storage file extension.');
	return `${randomUUID()}.${ext.toLowerCase()}`;
}

export function validateKey(key: string) {
	if (!/^[a-f0-9-]{36}\.[a-z0-9]{1,10}$/.test(key)) throw new Error('Invalid storage key.');
}

export function checkedUrl(url: string) {
	const parsed = new URL(url);
	if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
		throw new Error('Storage must return an HTTPS URL.');
	return parsed.href;
}
