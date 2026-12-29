import {
	actionRow,
	ButtonStyle,
	button,
	channelSelect,
	checkbox,
	checkboxGroup,
	collapsible,
	collapsibleItem,
	colorPicker,
	container,
	file,
	fileUpload,
	label,
	MenuActionItemStyle,
	mediaGallery,
	mentionableSelect,
	menuActionItem,
	modal,
	overflowMenu,
	overflowMenuGroup,
	radioGroup,
	roleSelect,
	section,
	separator,
	stringSelect,
	TextInputStyle,
	ThumbnailSize,
	textDisplay,
	textInput,
	thumbnail,
	userSelect,
} from '@cordkit/core';
import type { PlaygroundPreset } from './types';

const DEFAULT_BOT_AVATAR = 'https://cordkit.github.io/avatars/zombie-bot.webp';
const SAMPLE_IMG_A = 'https://cordkit.github.io/avatars/alex.svg';
const SAMPLE_IMG_B = 'https://cordkit.github.io/avatars/taylor.svg';
const SAMPLE_IMG_C = 'https://cordkit.github.io/avatars/media-card.svg';

export const DEFAULT_PLAYGROUND_PRESETS: ReadonlyArray<PlaygroundPreset> = [
	{
		id: 'moderation',
		label: 'Moderation Alert',
		mode: 'message',
		author: 'ZombieBot',
		avatar: DEFAULT_BOT_AVATAR,
		bot: true,
		verified: true,
		timestamp: 'Today at 14:30',
		components: [
			container({
				accentColor: 0xed4245,
				components: [
					textDisplay(
						'## SafetyGuard Alert\n**User:** `@demo_user`\n**Channel:** `#general` | **Action:** Removed + 1h timeout',
					),
					collapsible({
						items: [
							collapsibleItem({
								label: 'Scan metadata',
								description: '38 ms detection latency',
								expanded: true,
								components: [
									textDisplay(
										'- **Domain:** `free-gift-example[.]invalid`\n- **Layers:** URL blocklist + OCR\n```\nhxxps://free-gift-example[.]invalid/claim\n```',
									),
								],
							}),
						],
					}),
					actionRow([
						button({
							style: ButtonStyle.Secondary,
							customId: 'preview_undo',
							label: 'Undo Timeout',
						}),
						button({
							style: ButtonStyle.Primary,
							customId: 'preview_fp',
							label: 'Report False Positive',
						}),
						overflowMenu({
							groups: [
								overflowMenuGroup({
									label: 'Escalation',
									components: [
										menuActionItem({
											customId: 'preview_allow',
											label: 'Allowlist domain',
										}),
										menuActionItem({
											style: MenuActionItemStyle.Danger,
											customId: 'preview_ban',
											label: 'Ban user',
										}),
									],
								}),
							],
						}),
					]),
				],
			}),
		],
	},
	{
		id: 'ticket',
		label: 'Ticket Panel',
		mode: 'message',
		author: 'ZombieBot',
		avatar: DEFAULT_BOT_AVATAR,
		bot: true,
		verified: true,
		timestamp: 'Today at 14:30',
		components: [
			container({
				accentColor: 0x5865f2,
				components: [
					section({
						components: [
							textDisplay(
								'## Ticket #0142 - Setup Help\n**Status:** Open | **Priority:** Normal\nSelect a support category below or claim the ticket.',
							),
						],
						accessory: thumbnail({
							media: { url: DEFAULT_BOT_AVATAR },
							description: 'Support icon',
							size: ThumbnailSize.Small,
						}),
					}),
					separator(),
					actionRow([
						stringSelect({
							customId: 'preview_ticket_category',
							placeholder: 'Route ticket to department...',
							options: [
								{
									label: 'Technical Support',
									value: 'tech',
									description: 'Bot setup, permissions, and Components V2 help',
									emoji: { name: '🛠️' },
								},
								{
									label: 'Billing & Premium',
									value: 'billing',
									description: 'Subscriptions, invoices, and server boosts',
									emoji: { name: '💳' },
								},
								{
									label: 'Bug Report',
									value: 'bug',
									description: 'Report an issue with reproduction steps',
									emoji: { name: '🐛' },
								},
							],
						}),
					]),
					file({
						file: { url: 'attachment://diagnostics.json' },
						name: 'diagnostics.json',
						size: 1_840,
					}),
					actionRow([
						button({
							style: ButtonStyle.Success,
							customId: 'preview_claim',
							label: 'Claim Ticket',
						}),
						button({
							style: ButtonStyle.Danger,
							customId: 'preview_close',
							label: 'Close',
						}),
					]),
				],
			}),
		],
	},
	{
		id: 'gallery',
		label: 'Gallery & Spoiler',
		mode: 'message',
		author: 'ZombieBot',
		avatar: DEFAULT_BOT_AVATAR,
		bot: true,
		verified: true,
		timestamp: 'Today at 14:30',
		components: [
			textDisplay(
				'## MediaGallery & Spoiler Container\nCompare a 3-item mosaic with a spoiler-wrapped container card.',
			),
			mediaGallery({
				items: [
					{ media: { url: SAMPLE_IMG_A }, description: 'Hero preview' },
					{ media: { url: SAMPLE_IMG_B }, description: 'Detail shot' },
					{ media: { url: SAMPLE_IMG_C }, description: 'Spoiler preview', spoiler: true },
				],
			}),
			container({
				accentColor: 0x22d3ee,
				spoiler: true,
				components: [
					textDisplay(
						'**Spoiler Container**\nClick once to reveal. Inner controls stay interactive without re-blurring.',
					),
					collapsible({
						items: [
							collapsibleItem({
								label: 'Nested collapsible inside spoiler',
								components: [textDisplay('Click freely after revealing the spoiler container!')],
							}),
						],
					}),
				],
			}),
		],
	},
	{
		id: 'modal',
		label: 'Modal V2 Form',
		mode: 'modal',
		appName: 'ZombieBot',
		appIcon: DEFAULT_BOT_AVATAR,
		modal: modal({
			customId: 'preview_modal',
			title: 'Announcement Configurator',
			components: [
				label({
					label: 'Accent color',
					description: 'Pick a swatch, type HEX, or pick a preset',
					component: colorPicker({ customId: 'preview_color', default: 0x22d3ee, required: false }),
				}),
				label({
					label: 'Headline',
					component: textInput({
						customId: 'preview_headline',
						style: TextInputStyle.Short,
						placeholder: 'Release Notes',
						required: true,
					}),
				}),
				label({
					label: 'Visibility',
					component: radioGroup({
						customId: 'preview_vis',
						required: true,
						options: [
							{ label: 'Public', value: 'public', default: true },
							{ label: 'Ephemeral', value: 'ephemeral' },
						],
					}),
				}),
				label({
					label: 'Banner image',
					component: fileUpload({
						customId: 'preview_banner',
						fileTypes: ['image', '.png', '.webp'],
						maxValues: 2,
						required: false,
					}),
				}),
				label({
					label: 'Publish immediately',
					component: checkbox({ customId: 'preview_now', default: true }),
				}),
			],
		}),
	},
	{
		id: 'chat',
		label: 'Chat & embeds',
		mode: 'message',
		author: 'Taylor',
		avatar: SAMPLE_IMG_B,
		bot: false,
		verified: false,
		components: [],
		message: {
			id: '42',
			roleColor: '#20b6a7',
			authorProfile: {
				username: 'taylor',
				displayName: 'Taylor',
				status: 'online',
				roles: [{ name: 'Member', color: '#20b6a7' }],
			},
			guildTag: { label: 'NODE', serverName: 'CordKit', icon: '✦' },
			content: '**Release notes** are ready. Which feature should we demo?',
			edited: true,
			reply: { author: 'Alex', avatar: SAMPLE_IMG_A, content: 'How is the new build looking?' },
			embeds: [
				{
					title: 'Community update',
					color: 0x5865f2,
					thumbnail: { url: DEFAULT_BOT_AVATAR },
					description: 'New layouts for **tickets** and polls.',
					fields: [
						{ name: 'Status', value: 'Ready', inline: true },
						{ name: 'Channel', value: '#updates', inline: true },
					],
					footer: { text: 'CordKit' },
				},
			],
			poll: {
				question: 'Next walkthrough',
				answers: [
					{ text: 'Ticket panels', votes: 12, emoji: '🎫' },
					{ text: 'Media galleries', votes: 8, emoji: '📷' },
				],
			},
			thread: {
				name: 'Feedback',
				messageCount: 2,
				lastAuthor: 'Alex',
				lastMessagePreview: 'Thanks!',
				messages: [
					{ author: 'Taylor', content: 'Try the ticket panel preset.' },
					{ author: 'Alex', content: 'Thanks!' },
				],
			},
			reactions: [{ emoji: '🚀', count: 3, active: true }],
		},
	},
	{
		id: 'selects',
		label: 'Entity selects',
		mode: 'message',
		components: [
			textDisplay('## Recipients'),
			actionRow([userSelect({ customId: 'user', placeholder: 'Select users', maxValues: 3 })]),
			actionRow([roleSelect({ customId: 'role', placeholder: 'Select a role' })]),
			actionRow([mentionableSelect({ customId: 'mention', placeholder: 'Select a mention' })]),
			actionRow([channelSelect({ customId: 'channel', placeholder: 'Select a channel' })]),
		],
	},
	{
		id: 'feedback',
		mode: 'modal',
		label: 'Feedback',
		appName: 'ZombieBot',
		modal: modal({
			title: 'Quick feedback',
			customId: 'feedback',
			components: [
				textDisplay('What should we improve?'),
				label({
					label: 'Areas',
					component: checkboxGroup({
						customId: 'areas',
						options: [
							{ label: 'Chat', value: 'chat' },
							{ label: 'Files', value: 'files' },
						],
						maxValues: 2,
					}),
				}),
				label({
					label: 'Details',
					component: textInput({
						customId: 'details',
						style: TextInputStyle.Paragraph,
						required: false,
					}),
				}),
			],
		}),
	},
];
