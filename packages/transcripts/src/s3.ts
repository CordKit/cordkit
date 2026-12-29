import {
	DeleteObjectCommand,
	GetObjectCommand,
	PutObjectCommand,
	type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { checkedUrl, type TranscriptStorage, uniqueName, validateKey } from './storage';

interface S3Options {
	client: S3Client;
	bucket: string;
	prefix?: string;
	expiresIn?: number;
	/** Stable, authenticated application route instead of a temporary download URL. */
	resolveUrl?: (key: string) => string | Promise<string>;
}

export function s3Storage({
	client,
	bucket,
	prefix = '',
	expiresIn = 3600,
	resolveUrl,
}: S3Options): TranscriptStorage {
	if (!Number.isSafeInteger(expiresIn) || expiresIn < 1 || expiresIn > 604800)
		throw new RangeError('Invalid signed URL lifetime in seconds.');
	const folder = prefix.replace(/\/+$/, '');
	const path = folder ? `${folder}/` : '';
	return {
		async upload(file) {
			const key = path + uniqueName(file);
			const target = { Bucket: bucket, Key: key };
			const url = checkedUrl(
				resolveUrl
					? await resolveUrl(key)
					: await getSignedUrl(client, new GetObjectCommand(target), { expiresIn }),
			);
			file.signal?.throwIfAborted();
			await client.send(
				new PutObjectCommand({
					...target,
					Body: file.bytes,
					ContentType: file.contentType,
					CacheControl: 'private, no-store',
					...(file.contentType === 'text/html' && { ContentDisposition: 'attachment' }),
				}),
				file.signal ? { abortSignal: file.signal } : undefined,
			);
			return { key, url };
		},
		async delete(key) {
			if (!key.startsWith(path)) throw new Error('Key outside storage prefix.');
			validateKey(key.slice(path.length));
			await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
		},
	};
}
