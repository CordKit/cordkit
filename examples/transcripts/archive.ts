import { mkdir, readFile, writeFile } from 'node:fs/promises';
import {
	actionRow,
	ButtonStyle,
	button,
	channelSelect,
	collapsible,
	collapsibleItem,
	container,
	file,
	mediaGallery,
	mentionableSelect,
	menuActionItem,
	overflowMenu,
	overflowMenuGroup,
	roleSelect,
	section,
	separator,
	stringSelect,
	ThumbnailSize,
	textDisplay,
	thumbnail,
	userSelect,
} from '@cordkit/core';
import {
	createTranscript,
	type DiscordMessageSource,
	type ExportOptions,
} from '@cordkit/transcripts';

// Use only the bundled artwork for this fictional channel.
const artwork = [
	'avatars/alex.svg',
	'avatars/sam.svg',
	'avatars/media-card.svg',
	'avatars/taylor.svg',
	'favicon.png',
	'avatars/zombie-bot.webp',
	'avatars/zombie-bot-banner.webp',
];
const avatar = (index: number) => `https://cordkit.github.io/${artwork[index]}`;
const assets = await Promise.all(
	artwork.map((file) => readFile(new URL(`../../docs/public/${file}`, import.meta.url))),
);
const videoBytes = await readFile(
	new URL('../../docs/public/examples/media/flower.mp4', import.meta.url),
);
const audioBytes = await readFile(
	new URL('../../docs/public/examples/media/t-rex-roar.mp3', import.meta.url),
);
const imageSize = assets[4]?.length ?? 0;
const authors = {
	taylor: {
		id: '101',
		username: 'taylor.mov',
		displayName: 'Taylor',
		color: '#50d9c2',
		image: 3,
		bio: 'Video editor and workshop host at Studio.',
		memberSince: 'August 18, 2024',
		role: 'Creator',
	},
	alex: {
		id: '102',
		username: 'alex.dev',
		displayName: 'Alex',
		color: '#b3a5ff',
		image: 0,
		bio: 'I help the Studio team with bots and channel permissions.',
		memberSince: 'March 12, 2023',
		role: 'Support',
	},
	sam: {
		id: '103',
		username: 'sam.qa',
		displayName: 'Sam',
		color: '#ffac75',
		image: 1,
		bio: 'I test uploads across desktop and mobile.',
		memberSince: 'May 4, 2025',
		role: 'QA',
	},
	bot: {
		id: '104',
		username: 'ZombieBot',
		displayName: 'ZombieBot',
		color: '#87beff',
		image: 5,
		bio: 'Next-generation Discord bot combining Z-Shield AI & AntiScam, Automod, Web Dashboard, OCR & Image Analysis and Honeypot Traps. https://www.zombiebot.pl/',
		memberSince: 'Jul 11, 2020',
		role: 'App',
	},
};
function entry(
	id: number,
	author: keyof typeof authors,
	time: string,
	content: string,
	extra: Partial<DiscordMessageSource> = {},
): DiscordMessageSource {
	const person = authors[author];
	return {
		id: String(id),
		author: { ...person, bot: author === 'bot', displayAvatarURL: () => avatar(person.image) },
		member: { displayName: person.displayName, displayHexColor: person.color },
		createdTimestamp: Date.parse(`2026-12-${time}:00Z`),
		content,
		...extra,
	};
}
const mediaBase = 'https://cordkit.github.io/examples/media';
const png = { name: 'studio.png', url: avatar(4), size: imageSize, contentType: 'image/png' };
const messages = [
	entry(1001, 'taylor', '26T21:04', 'opened a support ticket.', { system: true }),
	entry(
		1002,
		'taylor',
		'26T21:05',
		'The clips I shared in <#301> only show up as links. Yesterday we could play them right in the channel. Can you take a look before our next workshop?',
	),
	entry(1003, 'bot', '26T21:06', '', {
		interaction: {
			commandName: 'ticket check',
			user: { ...authors.taylor, displayAvatarURL: () => avatar(3) },
		},
		embeds: [
			{
				title: 'Media preview check',
				color: 0xefa950,
				description:
					'Both files are available. **Embed Links** is disabled for the bot that shares clips in this channel.',
				fields: [
					{ name: 'Channel', value: '<#301>', inline: true },
					{ name: 'Category', value: 'Studio', inline: true },
					{ name: 'Priority', value: 'Normal', inline: true },
				],
				footer: { text: 'Automated check · CK-0286' },
			},
		],
	}),
	entry(
		1004,
		'alex',
		'26T21:09',
		'<@101> I’ll check the permissions with <@&201>. Are image previews missing too?',
		{
			reference: { messageId: '1002' },
			guildTag: 'HELP',
			thread: {
				name: 'Channel permissions',
				messageCount: 3,
				messages: [
					entry(
						2001,
						'alex',
						'26T21:09',
						'Does the bot inherit its permissions from the Studio category?',
					),
					entry(
						2002,
						'sam',
						'26T21:10',
						'The category allows embeds. I’ll compare it with the channel settings.',
					),
					entry(2003, 'taylor', '26T21:10', 'I can see a separate rule on <#301>.', {
						reference: { messageId: '2002' },
					}),
				],
			},
		},
	),
	entry(1005, 'taylor', '26T21:11', 'Yes. The bot posted a link even for this little test image.', {
		attachments: [png],
	}),
	entry(
		1006,
		'sam',
		'26T21:16',
		'I can reproduce it on desktop and mobile. Is anyone seeing it on just one device?',
		{
			messageSnapshots: [
				{
					content: 'No previews in <#301> on my phone either.',
					createdTimestamp: Date.parse('2026-12-26T21:13:00Z'),
				},
			],
			poll: {
				question: { text: 'Where are previews missing?' },
				allowMultiselect: false,
				answers: [
					{ text: 'Desktop and mobile', voteCount: 2, emoji: { name: '📱' } },
					{ text: 'Mobile only', voteCount: 1 },
					{ text: 'Desktop only', voteCount: 0 },
				],
			},
		},
	),
	entry(1007, 'bot', '26T21:17', '!internal Export filter check'),
	entry(
		1008,
		'alex',
		'27T08:12',
		'I restored **Embed Links** for the bot in <#301>. Could you try playing these two clips?',
		{
			editedTimestamp: Date.parse('2026-12-27T08:13:00Z'),
			attachments: [
				{
					name: 'flower.mp4',
					url: `${mediaBase}/flower.mp4`,
					contentType: 'video/mp4',
					size: videoBytes.length,
				},
				{
					name: 't-rex-roar.mp3',
					url: `${mediaBase}/t-rex-roar.mp3`,
					contentType: 'audio/mpeg',
					size: audioBytes.length,
					duration: 2,
				},
			],
		},
	),
	entry(
		1009,
		'taylor',
		'27T08:18',
		'Both clips play now, and the thumbnails are back. Thanks for getting this fixed before the workshop!',
		{
			reference: { messageId: '1008' },
			reactions: {
				cache: [
					{ emoji: { name: '💚' }, count: 2 },
					{ emoji: { name: '🙌' }, count: 1 },
				],
			},
		},
	),
	entry(1010, 'bot', '27T08:19', '', {
		attachments: [png],
		components: [
			container({
				accentColor: 0x5865f2,
				components: [
					section({
						components: [
							textDisplay('### Preview checks for <#301>\nAll three media checks passed.'),
						],
						accessory: thumbnail({ media: { url: avatar(5) }, size: ThumbnailSize.Medium }),
					}),
					separator(),
					section({
						components: [
							textDisplay('**Test files**\nThe second thumbnail is marked as a spoiler.'),
						],
						accessory: overflowMenu({
							groups: [
								overflowMenuGroup({
									label: 'Report',
									components: [menuActionItem({ label: 'View details', customId: 'details' })],
								}),
							],
						}),
					}),
					mediaGallery({
						items: [
							{ media: { url: avatar(2) }, description: 'Profile thumbnail' },
							{ media: { url: avatar(0) }, spoiler: true },
						],
					}),
					file({ file: { url: 'attachment://studio.png' }, name: 'studio.png', size: imageSize }),
					collapsible({
						items: [
							collapsibleItem({
								label: 'Ticket settings',
								description: 'Assignment and notifications',
								expanded: false,
								components: [
									actionRow([
										stringSelect({
											customId: 'priority',
											placeholder: 'Priority',
											options: [
												{ label: 'Normal', value: 'normal', default: true },
												{ label: 'High', value: 'high' },
											],
										}),
									]),
									actionRow([userSelect({ customId: 'owner', placeholder: 'Assigned to' })]),
									actionRow([roleSelect({ customId: 'team', placeholder: 'Support team' })]),
									actionRow([channelSelect({ customId: 'logs', placeholder: 'Report channel' })]),
									actionRow([mentionableSelect({ customId: 'notify', placeholder: 'Notify' })]),
								],
							}),
						],
					}),
					actionRow([
						button({ style: ButtonStyle.Primary, customId: 'assign', label: 'Claim' }),
						button({ style: ButtonStyle.Secondary, customId: 'transfer', label: 'Transfer' }),
						button({ style: ButtonStyle.Success, customId: 'resolve', label: 'Resolve' }),
						button({ style: ButtonStyle.Danger, customId: 'close', label: 'Close' }),
					]),
				],
			}),
		],
	}),
	entry(1011, 'bot', '27T08:20', '', {
		pinned: true,
		components: [
			container({
				accentColor: 0x3ba55c,
				components: [
					textDisplay(
						'### Ticket resolved\nMedia previews are working again in <#301> on desktop and mobile.',
					),
					collapsible({
						items: [
							collapsibleItem({
								label: 'What changed?',
								description: 'Alex · December 27',
								components: [
									textDisplay(
										'Alex restored the `Embed Links` permission for the bot. Taylor confirmed that PNG thumbnails, MP4 video and MP3 audio work again.',
									),
								],
							}),
						],
					}),
					actionRow([
						button({
							style: ButtonStyle.Link,
							label: 'Discord Help Center',
							url: 'https://support.discord.com/hc/en-us',
						}),
					]),
				],
			}),
		],
	}),
];
// Stand-in for a discord.js channel. Replace this value with a real channel or thread.
const channel = {
	id: '286',
	name: 'ticket-0286',
	topic: '**Studio** • Support for the workshop media channel.',
	guild: { name: 'Studio', iconURL: () => avatar(5) },
	messages: {
		async fetch({ before, limit }: { before?: string; limit: number }) {
			return messages
				.filter((message) => !before || Number(message.id) < Number(before))
				.reverse()
				.slice(0, limit);
		},
	},
};
const findPerson = (id: string) => Object.values(authors).find((person) => person.id === id);
const options = {
	title: 'Missing media previews',
	status: 'Resolved',
	filename: 'ticket-0286.html',
	footerText: 'Studio · {number} messages',
	timeline: true,
	profiles: true,
	showParticipants: true,
	limit: 100,
	before: '3000',
	after: '1000',
	from: new Date('2026-12-26T00:00:00Z'),
	until: new Date('2026-12-28T00:00:00Z'),
	filter: (message) => !message.content.startsWith('!internal'),
	onProgress: (count) => console.log(`Read ${count} messages`),
	signal: AbortSignal.timeout(60000),
	callbacks: {
		resolveProfile: (message) => {
			const profile = findPerson(message.author.id ?? '');
			if (!profile) return undefined;
			const isBot = profile.id === authors.bot.id;
			return {
				bio: profile.bio,
				memberSince: profile.memberSince,
				roles: [{ name: profile.role, color: profile.color }],
				...(isBot && { bannerColor: '#0c1829', bannerImage: avatar(6) }),
			};
		},
		resolveUser: findPerson,
		resolveRole: (id) => (id === '201' ? 'QA' : undefined),
		resolveChannel: (id) => (id === '301' ? 'workshop-media' : undefined),
		resolveImageSrc: (attachment) => attachment.url,
	},
} satisfies ExportOptions;
const docs = process.argv.includes('--docs');
const archive = await createTranscript(channel, {
	...options,

	returnType: 'attachment',
});
const directory = new URL(docs ? '../../docs/public/examples/' : './dist/', import.meta.url);
await mkdir(directory, { recursive: true });
let html = archive.attachment.toString('utf8');
for (const [index, bytes] of assets.entries()) {
	const mime = artwork[index]?.endsWith('.svg')
		? 'image/svg+xml'
		: artwork[index]?.endsWith('.webp')
			? 'image/webp'
			: 'image/png';
	html = html.replaceAll(avatar(index), `data:${mime};base64,${bytes.toString('base64')}`);
}
if (docs) {
	html = html
		.replaceAll(`${mediaBase}/flower.mp4`, 'media/flower.mp4')
		.replaceAll(`${mediaBase}/t-rex-roar.mp3`, 'media/t-rex-roar.mp3');
} else {
	html = html
		.replaceAll(`${mediaBase}/flower.mp4`, `data:video/mp4;base64,${videoBytes.toString('base64')}`)
		.replaceAll(
			`${mediaBase}/t-rex-roar.mp3`,
			`data:audio/mpeg;base64,${audioBytes.toString('base64')}`,
		);
}
await writeFile(new URL(archive.name, directory), html);
console.log(`Saved ${archive.name} (${Buffer.byteLength(html)} bytes)`);
