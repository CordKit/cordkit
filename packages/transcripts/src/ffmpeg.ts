import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { MediaTransform } from './assets';

export interface FFmpegOptions {
	executable?: string;
	timeoutMs?: number;
	video?: false | { maxHeight?: number; crf?: number };
	audio?: false | { bitrate?: number };
}
const formats: Readonly<Record<string, string>> = {
	mp4: 'mov',
	quicktime: 'mov',
	'x-m4v': 'mov',
	'x-m4a': 'mov',
	webm: 'matroska',
	ogg: 'ogg',
	opus: 'ogg',
	wav: 'wav',
	'x-wav': 'wav',
	mpeg: 'mp3',
	mp3: 'mp3',
	aac: 'aac',
	flac: 'flac',
};
function integer(value: number, min: number, max: number) {
	if (!Number.isSafeInteger(value) || value < min || value > max)
		throw new RangeError('Invalid FFmpeg option.');
	return value;
}

export function ffmpegCompression({
	executable = 'ffmpeg',
	timeoutMs = 60000,
	video = {},
	audio = {},
}: FFmpegOptions = {}): MediaTransform {
	const height = integer(video === false ? 720 : (video.maxHeight ?? 720), 2, 8192);
	const crf = integer(video === false ? 26 : (video.crf ?? 26), 0, 51);
	const bitrate = integer(audio === false ? 64 : (audio.bitrate ?? 64), 12, 256);
	integer(timeoutMs, 1, 2147483647);
	return async (input, { signal, maxBytes }) => {
		const movie = input.mime.startsWith('video/');
		if ((movie && !video) || (!movie && !audio)) return input;
		const format = formats[input.mime.split('/')[1] ?? ''];
		if (!format) throw new Error('Unsupported media format.');
		signal?.throwIfAborted();
		const dir = await mkdtemp(join(tmpdir(), 'cordkit-media-'));
		try {
			const path = join(dir, 'input');
			await writeFile(path, input.bytes, { mode: 0o600 });
			signal?.throwIfAborted();
			const args = [
				'-nostdin',
				'-loglevel',
				'error',
				'-protocol_whitelist',
				'file',
				'-threads',
				'2',
				'-f',
				format,
				'-i',
				path,
				'-map_metadata',
				'-1',
				'-map_chapters',
				'-1',
				'-threads',
				'2',
			];
			if (movie)
				args.push(
					'-map',
					'0:v:0',
					'-map',
					'0:a:0?',
					'-vf',
					`scale=-2:trunc(min(ih\\,${height})/2)*2`,
					'-pix_fmt',
					'yuv420p',
					'-c:v',
					'libx264',
					'-preset',
					'veryfast',
					'-crf',
					String(crf),
					'-c:a',
					'aac',
					'-b:a',
					'96k',
					'-movflags',
					'frag_keyframe+empty_moov+default_base_moof',
					'-f',
					'mp4',
				);
			else args.push('-map', '0:a:0', '-c:a', 'libopus', '-b:a', `${bitrate}k`, '-f', 'ogg');
			const bytes = await new Promise<Buffer>((resolve, reject) => {
				const child = spawn(executable, [...args, 'pipe:1'], {
					windowsHide: true,
					stdio: ['ignore', 'pipe', 'ignore'],
				});
				const chunks: Buffer[] = [];
				let size = 0;
				let failure: Error | undefined;
				function stop(error: Error) {
					failure = error;
					child.kill('SIGKILL');
				}
				const abort = () => stop(new Error('Media conversion cancelled.'));
				const timer = setTimeout(() => stop(new Error('FFmpeg timeout.')), timeoutMs);
				signal?.addEventListener('abort', abort, { once: true });
				child.once('error', (error) => {
					failure = error;
				});
				child.stdout.on('error', stop);
				child.stdout.on('data', (chunk: Buffer) => {
					if (failure) return;
					size += chunk.length;
					if (size > maxBytes) stop(new RangeError('FFmpeg output exceeds byte limit.'));
					else chunks.push(chunk);
				});
				child.once('close', (code) => {
					clearTimeout(timer);
					signal?.removeEventListener('abort', abort);
					if (failure || code !== 0 || !size)
						reject(failure ?? new Error('FFmpeg conversion failed.'));
					else resolve(Buffer.concat(chunks, size));
				});
			});
			return bytes.length < input.bytes.length
				? { bytes, mime: movie ? 'video/mp4' : 'audio/ogg' }
				: input;
		} finally {
			await rm(dir, { recursive: true, force: true, maxRetries: 3 });
		}
	};
}
