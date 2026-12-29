import { DiscordStaticMarkupProvider } from '@cordkit/react/static';
import {
	createTranscript,
	generateFromApiMessages,
	generateFromMessages,
	renderTicketTranscript,
	streamChannelTranscript,
	streamTranscript,
} from '@cordkit/transcripts';
import { ffmpegCompression } from '@cordkit/transcripts/compression/ffmpeg';
import type { Message, TextChannel, ThreadChannel } from 'discord.js';
import { createElement } from 'react';

export async function consumer(channel: TextChannel, thread: ThreadChannel) {
	const raw: string = await generateFromApiMessages([], channel, {
		returnType: 'string',
		includeBots: false,
		showSeconds: true,
		strictThreads: true,
	});
	const file: { attachment: Buffer; name: string } = await createTranscript(channel, {
		mode: 'auto',
		maxOutputBytes: 8 * 1024 * 1024,
		threadLimit: 20,
		saveMedia: { transform: ffmpegCompression({ video: false }), video: false, fallback: 'throw' },
	});
	const html: string = await createTranscript(thread, { returnType: 'string' });
	const collection = await channel.messages.fetch();
	const bytes: Buffer = await generateFromMessages(collection, channel, { returnType: 'buffer' });
	const array: Message[] = [...collection.values()];
	const second = await generateFromMessages(array, channel);
	const ticket: string = await renderTicketTranscript({
		id: '42',
		channel: 'ticket',
		subject: 'Help',
		entries: [],
	});
	const paged: AsyncGenerator<string> = streamChannelTranscript(channel, { anonymize: true });
	const streamed: AsyncGenerator<string> = streamTranscript(array, thread, { batchSize: 50 });
	return { raw, html, bytes, file, second, ticket, paged, streamed };
}

export const archived = createElement(DiscordStaticMarkupProvider, { children: 'Export' });
