import { mkdir, writeFile } from 'node:fs/promises';
import { container, separator, textDisplay } from '@cordkit/core';
import { renderTicketTranscript } from '@cordkit/transcripts';

const messages = [
	{
		id: 'report',
		author: 'Maya',
		timestamp: '14:31',
		content: 'After adding the bot to our server, the /help command does not appear in the list.',
	},
	{
		id: 'diagnosis',
		author: 'Alex',
		roleColor: '#8ea1ff',
		timestamp: '14:34',
		content:
			'I checked the invite settings. The integration is missing the application commands scope. Re-authorizing the bot now.',
	},
	{
		id: 'confirmation',
		author: 'Maya',
		timestamp: '14:40',
		content: 'After re-adding the bot, /help shows up right away. Thanks!',
	},
] as const;

const resolution = [
	container({
		accentColor: 0x3ba55c,
		components: [
			textDisplay('### Ticket resolved'),
			separator(),
			textDisplay('**Resolution:** re-authorized the bot with the `applications.commands` scope.'),
		],
	}),
];

const html = await renderTicketTranscript(
	{
		id: '0142',
		subject: 'Bot commands not showing up',
		channel: 'ticket-0142',
		status: 'Resolved',
		historyLabel: 'Conversation history',
		footer: `${messages.length + 1} messages · CordKit sample export`,
		entries: [
			{ kind: 'date', id: 'day-1', label: 'December 27, 2026' },
			{
				kind: 'system',
				id: 'opened',
				author: 'Maya',
				timestamp: '14:30',
				content: 'opened a support ticket.',
			},
			...messages.map((message) => ({ kind: 'message' as const, ...message })),
			{
				kind: 'message',
				id: 'resolved',
				author: 'ZombieBot',
				timestamp: '14:42',
				bot: true,
				verified: true,
				components: resolution,
			},
		],
	},
	{ search: true },
);

const outputDirectory = new URL('./dist/', import.meta.url);
await mkdir(outputDirectory, { recursive: true });
await writeFile(new URL('ticket-0142.html', outputDirectory), html, 'utf8');
console.log('Saved examples/transcripts/dist/ticket-0142.html');
