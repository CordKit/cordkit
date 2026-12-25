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
	type MessageComponent,
	type ModalComponent,
	mediaGallery,
	mentionableSelect,
	menuActionItem,
	overflowMenu,
	overflowMenuGroup,
	radioGroup,
	roleSelect,
	SeparatorSpacing,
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
import {
	type ComponentInteractionEvent,
	DiscordCommand,
	DiscordComponents,
	DiscordDateDivider,
	DiscordEmbed,
	DiscordEmbedDescription,
	DiscordEmbedField,
	DiscordEmbedFields,
	DiscordEmbedFooter,
	DiscordForwardedMessage,
	type DiscordGuildTag,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	DiscordPoll,
	DiscordReaction,
	DiscordReactions,
	DiscordReply,
	DiscordSystemMessage,
	type DiscordTheme,
	DiscordThreadCard,
	type DiscordUserProfile,
	DiscordVoiceMessage,
	type MentionClickEvent,
	type MentionResolver,
} from '@cordkit/react';
import { useEffect, useState } from 'react';
import corePkg from '../../../packages/core/package.json';

const BOT_AVATAR = 'https://cordkit.github.io/cordkit/avatars/relay-bot.svg';
const USER_AVATAR = 'https://cordkit.github.io/cordkit/avatars/sam.svg';
const DEMO_IMG_A = 'https://cordkit.github.io/cordkit/avatars/alex.svg';
const DEMO_IMG_B = 'https://cordkit.github.io/cordkit/avatars/taylor.svg';
const DEMO_IMG_C = 'https://cordkit.github.io/cordkit/avatars/media-card.svg';

function createDemoVoiceWavUrl(): string {
	const sampleRate = 22050;
	const durationSec = 4;
	const numSamples = sampleRate * durationSec;
	const dataSize = numSamples * 2;
	const buffer = new ArrayBuffer(44 + dataSize);
	const view = new DataView(buffer);

	const writeString = (offset: number, value: string) => {
		for (let i = 0; i < value.length; i += 1) {
			view.setUint8(offset + i, value.charCodeAt(i));
		}
	};

	writeString(0, 'RIFF');
	view.setUint32(4, 36 + dataSize, true);
	writeString(8, 'WAVE');
	writeString(12, 'fmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	writeString(36, 'data');
	view.setUint32(40, dataSize, true);

	const notes = [261.63, 329.63, 392.0, 523.25];
	for (let i = 0; i < numSamples; i += 1) {
		const t = i / sampleRate;
		const noteIndex = Math.min(notes.length - 1, Math.floor(t));
		const localT = t - noteIndex;
		const freq = notes[noteIndex] ?? 329.63;
		const attack = Math.min(1, localT / 0.04);
		const decay = Math.exp(-localT * 3.2);
		const env = attack * decay;
		const sample =
			(Math.sin(2 * Math.PI * freq * t) * 0.65 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.2) *
			env *
			0.28;
		view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
	}

	return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

const FLAGGED_USER_PROFILE: DiscordUserProfile = {
	displayName: 'demo_user',
	username: 'demo_user',
	tag: 'demo_user • ID: 100000000000000042',
	avatar: DEMO_IMG_C,
	bannerColor: '#ed4245',
	bio: 'Sample test account used in the SafetyGuard moderation preview.',
	status: 'offline',
	memberSince: 'Dec 23, 2025',
	roles: [{ name: 'Timed Out (1h)', color: '#ed4245' }],
};

const NODE_GUILD_TAG: DiscordGuildTag = {
	icon: '🍃',
	label: 'NODE',
	serverName: 'Node.js',
	verified: true,
	onlineCount: 2244,
	memberCount: 25018,
	established: 'Est. Mar 2018',
	description:
		'A friendly and open community of node.js users. This is primarily a peer group for professional developers.',
	traits: [
		{ emoji: '🧑‍💼', label: 'Professional' },
		{ emoji: '👨‍💻', label: 'Developers' },
		{ label: 'Node.js' },
	],
	ctaLabel: 'Adopt Tag',
	ctaVariant: 'success',
};

const resolveDemoMention: MentionResolver = ({ type, id }) => {
	if (type === 'user' && id === '100000000000000042') {
		return { label: 'demo_user', profile: FLAGGED_USER_PROFILE };
	}
	if (type === 'user' && id === '100000000000000099') {
		return {
			label: 'Taylor',
			profile: {
				displayName: 'Taylor',
				username: 'taylor',
				tag: '@taylor',
				guildTag: NODE_GUILD_TAG,
				avatar: DEMO_IMG_B,
				bannerColor: '#57f287',
				bio: 'Community member opening a support ticket.',
				status: 'online',
				memberSince: 'Aug 18, 2024',
				roles: [{ name: 'Member', color: '#57f287' }],
			},
		};
	}
	if (type === 'channel' && id === '100000000000000010') {
		return { label: 'general', description: 'Main community discussion channel.' };
	}
	if (type === 'channel' && id === '100000000000000011') {
		return { label: 'giveaways', description: 'Community giveaway announcements.' };
	}
	return undefined;
};

const EPHEMERAL_GIVEAWAY_NOTICE: ReadonlyArray<MessageComponent> = [
	textDisplay(
		'✅ Successfully created and published giveaway **#4** (Starter Pack) in <#100000000000000011>!',
	),
];

const EXAMPLE_1_MODERATION_ALERT: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0xed4245,
		components: [
			textDisplay(
				'## [Example 1] SafetyGuard: Phishing Link Blocked\n**User:** <@100000000000000042> (ID: `100000000000000042`)\n**Channel:** <#100000000000000010> | **Action:** Message removed + 1h timeout',
			),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Technical analysis details',
						description: 'Matched domain, OCR scan, and metadata',
						expanded: true,
						components: [
							textDisplay(
								'- **Detected URL:** `free-gift-example[.]invalid/claim`\n- **Detection layer:** Domain filter + image analysis (OCR)\n- **Scan time:** `38 ms`\n- **Incident ID:** `SG-2026-0042`',
							),
						],
					}),
					collapsibleItem({
						label: 'Blocked message excerpt',
						description: 'Defanged message preview without active links',
						expanded: true,
						components: [
							textDisplay(
								'```\nClaim a free gift here: hxxps://free-gift-example[.]invalid/claim\n```',
							),
						],
					}),
				],
			}),
			actionRow([
				button({ style: ButtonStyle.Secondary, customId: 'undo_timeout', label: 'Remove Timeout' }),
				button({
					style: ButtonStyle.Primary,
					customId: 'report_fp',
					label: 'Report False Positive',
				}),
				overflowMenu({
					groups: [
						overflowMenuGroup({
							label: 'Moderation',
							components: [
								menuActionItem({
									customId: 'whitelist_domain',
									label: 'Allowlist domain',
									description: 'Permit this domain in this server',
								}),
								menuActionItem({
									customId: 'user_history',
									label: 'User history',
									description: 'View recent incidents for this account',
								}),
								menuActionItem({
									style: MenuActionItemStyle.Danger,
									customId: 'ban_user',
									label: 'Ban user',
									description: 'Permanent ban and purge messages from the last 24h',
								}),
							],
						}),
						overflowMenuGroup({
							label: 'Web Dashboard',
							components: [
								menuActionItem({
									style: MenuActionItemStyle.Link,
									url: 'https://example.com/dashboard',
									label: 'Open SafetyGuard Dashboard',
									description: 'Configure protection rules in the browser',
								}),
							],
						}),
					],
				}),
			]),
		],
	}),
];

const EXAMPLE_2_HELP_CENTER: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0x00b0f4,
		components: [
			textDisplay(
				'## [Example 2] RelayBot Help Center\nClick any header below to expand instructions. Each user keeps an independent expanded state.',
			),
			collapsible({
				items: [
					collapsibleItem({
						label: 'How do I enable SafetyGuard?',
						description: 'Quick-start setup guide (expanded by default)',
						expanded: true,
						components: [
							textDisplay(
								'1. Open the web dashboard and select your server.\n2. Navigate to the **SafetyGuard** tab.\n3. Enable link scanning, image scanning, and honeypot protection.\n4. Select a moderation log channel.',
							),
							actionRow([
								button({
									style: ButtonStyle.Link,
									url: 'https://example.com/dashboard',
									label: 'Open Web Dashboard',
								}),
							]),
						],
					}),
					collapsibleItem({
						label: 'How do Auto-Role panels work?',
						description: 'Buttons and role select menus without slash commands',
						components: [
							textDisplay(
								'Create a panel in the **Auto-Role** tab with buttons or select menus. Members click options to assign or remove roles immediately.',
							),
						],
					}),
					collapsibleItem({
						label: 'How do I report a false positive?',
						description: 'Help improve detection accuracy',
						components: [
							textDisplay(
								'If SafetyGuard removed a safe message, click **Report False Positive** under the alert in your log channel.',
							),
							separator(),
							textDisplay('-# Reports go straight to the moderation review queue.'),
						],
					}),
				],
			}),
		],
	}),
];

const EXAMPLE_3_TICKET: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0x5865f2,
		components: [
			section({
				components: [
					textDisplay(
						'## [Example 3] Ticket #0142 - Configuration Help\n**Author:** <@100000000000000099> | **Status:** Open | **Assignee:** Unassigned',
					),
				],
				accessory: overflowMenu({
					groups: [
						overflowMenuGroup({
							label: 'Ticket Management',
							components: [
								menuActionItem({
									customId: 'ticket_claim_menu',
									label: 'Claim ticket',
									description: 'Assign yourself as the ticket owner',
								}),
								menuActionItem({
									customId: 'ticket_transcript',
									label: 'Export transcript',
									description: 'Generate an archive of this conversation',
								}),
							],
						}),
						overflowMenuGroup({
							label: 'Danger Zone',
							components: [
								menuActionItem({
									style: MenuActionItemStyle.Danger,
									customId: 'ticket_delete_channel',
									label: 'Close and delete channel',
									description: 'Permanently removes this ticket channel',
								}),
							],
						}),
					],
				}),
			}),
			separator(),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Submitted form answers',
						description: 'Details collected when the ticket was opened',
						expanded: true,
						components: [
							textDisplay(
								'**Category:** Technical support\n**Module:** Custom Commands V2\n**Description:** I want to add a collapsible FAQ section to our welcome message.',
							),
						],
					}),
				],
			}),
			actionRow([
				button({ style: ButtonStyle.Success, customId: 'ticket_claim', label: 'Claim' }),
				button({ style: ButtonStyle.Danger, customId: 'ticket_close', label: 'Close Ticket' }),
			]),
		],
	}),
];

const EXAMPLE_4_THUMBNAIL_SIZES: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0x00d166,
		components: [
			textDisplay('## [Example 4] All 5 Thumbnail Sizes (`ThumbnailSize`)'),
			section({
				components: [
					textDisplay(
						'**Size:** `Small (size: 4)`\nCompact 40x40 thumbnail ideal for compact status rows and module lists.',
					),
				],
				accessory: thumbnail({
					media: { url: BOT_AVATAR },
					description: 'Small thumbnail',
					size: ThumbnailSize.Small,
				}),
			}),
			separator(),
			section({
				components: [
					textDisplay(
						'**Size:** `MediumResponsive (size: 2)`\nResponsive medium thumbnail (60px -> 40px on narrow viewports) with spoiler overlay.',
					),
				],
				accessory: thumbnail({
					media: { url: DEMO_IMG_A },
					description: 'MediumResponsive thumbnail',
					size: ThumbnailSize.MediumResponsive,
					spoiler: true,
				}),
			}),
			separator(),
			section({
				components: [
					textDisplay(
						'**Size:** `Medium (size: 3)`\nBalanced 60x60 thumbnail for info cards and command previews.',
					),
				],
				accessory: thumbnail({
					media: { url: BOT_AVATAR },
					description: 'Medium thumbnail',
					size: ThumbnailSize.Medium,
				}),
			}),
			separator(),
			section({
				components: [
					textDisplay(
						'**Size:** `LargeResponsive (size: 0)`\nDefault responsive thumbnail (85px -> 60px on narrow viewports).',
					),
				],
				accessory: thumbnail({
					media: { url: DEMO_IMG_B },
					description: 'LargeResponsive thumbnail',
					size: ThumbnailSize.LargeResponsive,
				}),
			}),
			separator(),
			section({
				components: [
					textDisplay(
						'**Size:** `Large (size: 1)`\nFull 85x85 thumbnail suited for headers and announcements.',
					),
				],
				accessory: thumbnail({
					media: { url: BOT_AVATAR },
					description: 'Large thumbnail',
					size: ThumbnailSize.Large,
				}),
			}),
		],
	}),
];

const EXAMPLE_5_STANDALONE_COLLAPSIBLE: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0x00b0f4,
		components: [
			textDisplay('## [Example 5] Flush Container vs Standalone Collapsible'),
			section({
				components: [
					textDisplay(
						'**Highlights**\n- Collapsible sections inside containers render flush with subtle top dividers\n- Standalone Collapsibles outside containers render as framed cards',
					),
				],
				accessory: button({
					style: ButtonStyle.Link,
					url: 'https://example.com/changelog',
					label: 'Full Changelog',
				}),
			}),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Inside Container (flush variant)',
						description: 'Expanded by default',
						expanded: true,
						components: [
							textDisplay(
								'- Faster validation of the 40-component V2 limit\n- Danger and Link styles inside OverflowMenu\n- Full theme parity across all 5 themes',
							),
						],
					}),
				],
			}),
		],
	}),
	collapsible({
		items: [
			collapsibleItem({
				label: 'Top-level Collapsible (outside Container)',
				description: 'Standalone card appearance without a wrapping Container',
				expanded: true,
				components: [
					textDisplay(
						'This `Collapsible` sits at the message root outside any `Container`. Compare its standalone card frame with the flush variant above.',
					),
				],
			}),
		],
	}),
];

const EXAMPLE_6_FULL_SHOWCASE: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0x00bcd4,
		components: [
			section({
				components: [
					textDisplay(
						'## [Example 6] Complete Components V2 Showcase\nEvery key block in one card: `Container`, `Section`, `Thumbnail`, `MediaGallery` (with spoiler), `Collapsible`, `File`, `OverflowMenu` (with emoji & `disabled`), and custom Discord `SelectMenu`.',
					),
				],
				accessory: thumbnail({
					media: { url: BOT_AVATAR },
					description: 'RelayBot',
					size: ThumbnailSize.Small,
				}),
			}),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Evidence gallery (MediaGallery + Spoiler)',
						description: '2 side-by-side images inside Collapsible - right item is a spoiler',
						expanded: true,
						components: [
							mediaGallery({
								items: [
									{ media: { url: DEMO_IMG_A }, description: 'Server dashboard preview' },
									{ media: { url: DEMO_IMG_B }, description: 'Spoiler screenshot', spoiler: true },
								],
							}),
						],
					}),
					collapsibleItem({
						label: 'JSON Report (File) + OverflowMenu inside Collapsible',
						description: 'File attachment + overflow menu with emojis and disabled item',
						expanded: true,
						components: [
							section({
								components: [
									textDisplay(
										'**Attached incident report** `SG-2026-0042`\nClick the three-dot button on the right to open an `OverflowMenu` inside `Collapsible`.',
									),
								],
								accessory: overflowMenu({
									groups: [
										overflowMenuGroup({
											label: 'Report Actions',
											components: [
												menuActionItem({
													customId: 'copy_incident_id',
													label: 'Copy incident ID',
													description: 'Display the ID ready for copying',
													emoji: { name: '📋' },
												}),
												menuActionItem({
													customId: 'archive_locked',
													label: 'Archive (locked)',
													description: 'Example item with disabled: true',
													emoji: { name: '🔒' },
													disabled: true,
												}),
												menuActionItem({
													style: MenuActionItemStyle.Danger,
													customId: 'delete_incident',
													label: 'Delete incident entry',
													emoji: { name: '🗑️' },
												}),
											],
										}),
									],
								}),
							}),
							file({
								file: { url: 'attachment://incident-report-0042.json' },
								name: 'incident-report-0042.json',
								size: 289,
							}),
						],
					}),
					collapsibleItem({
						label: 'Custom Discord Select Menus inside Collapsible',
						description: 'Interactive StringSelect and RoleSelect',
						expanded: true,
						components: [
							actionRow([
								stringSelect({
									customId: 'guard_mode',
									placeholder: 'Choose protection mode...',
									options: [
										{
											label: 'Strict (Block all)',
											value: 'strict',
											description: 'Block suspicious links and QR codes immediately',
											emoji: { name: '🛡️' },
										},
										{
											label: 'Balanced (Recommended)',
											value: 'balanced',
											description: 'Block confirmed threats and flag edge cases',
											emoji: { name: '⚡' },
										},
										{
											label: 'Log Only (Alerts only)',
											value: 'log',
											description: 'Send alerts to staff without deleting messages',
											emoji: { name: '📝' },
										},
									],
								}),
							]),
							actionRow([
								roleSelect({
									customId: 'guard_exempt_roles',
									placeholder: 'Select exempt roles...',
									maxValues: 3,
								}),
							]),
						],
					}),
				],
			}),
			actionRow([
				button({
					style: ButtonStyle.Primary,
					customId: 'showcase_confirm',
					label: 'Confirm',
					emoji: { name: '✅' },
				}),
				button({
					style: ButtonStyle.Secondary,
					customId: 'showcase_refresh',
					label: 'Refresh',
					emoji: { name: '🔄' },
				}),
				button({
					style: ButtonStyle.Link,
					url: 'https://example.com',
					label: 'Web Dashboard',
				}),
			]),
		],
	}),
];

const EXAMPLE_8_SELECTS_AND_SPOILER_FILE: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0xfee75c,
		components: [
			section({
				components: [
					textDisplay(
						'## [Example 7] All Native Select Menus & Spoiler File\n`UserSelect`, `ChannelSelect`, `MentionableSelect` + `Button` accessory + spoiler `File` + spacing-only `Separator` (`divider: false`).',
					),
				],
				accessory: button({
					style: ButtonStyle.Secondary,
					customId: 'config_help',
					label: 'Help',
					emoji: { name: '❓' },
				}),
			}),
			separator(),
			actionRow([
				userSelect({ customId: 'cfg_user', placeholder: 'Select a user (UserSelect)...' }),
			]),
			actionRow([
				channelSelect({
					customId: 'cfg_channel',
					placeholder: 'Select a log channel (ChannelSelect)...',
				}),
			]),
			actionRow([
				mentionableSelect({
					customId: 'cfg_mentionable',
					placeholder: 'Select roles or members (MentionableSelect)...',
					maxValues: 3,
				}),
			]),
			separator({ divider: false, spacing: SeparatorSpacing.Large }),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Conversation transcript (Spoiler File)',
						description: 'File component with spoiler: true',
						expanded: true,
						components: [
							file({
								file: { url: 'attachment://ticket-0142-transcript.html' },
								name: 'ticket-0142-transcript.html',
								size: 48_320,
								spoiler: true,
							}),
						],
					}),
				],
			}),
		],
	}),
];

const EXAMPLE_9_CONTAINER_VARIANTS: ReadonlyArray<MessageComponent> = [
	textDisplay(
		'## [Example 8] Container Variants & Root MediaGallery\n1. Root-level 3-item `MediaGallery` (flush 3:2 mosaic).\n2. Full `Container` wrapped in a spoiler (inner controls stay clickable once revealed).\n3. Neutral `Container` without an accent stripe.',
	),
	mediaGallery({
		items: [
			{ media: { url: DEMO_IMG_A }, description: 'Hero preview' },
			{ media: { url: DEMO_IMG_B }, description: 'Secondary preview' },
			{ media: { url: DEMO_IMG_C }, description: 'Tertiary preview' },
		],
	}),
	container({
		accentColor: 0xed4245,
		spoiler: true,
		components: [
			section({
				components: [
					textDisplay(
						'**Spoiler Container (`spoiler: true`)**\nThis entire card stays blurred until clicked once, then inner collapsibles work freely.',
					),
				],
				accessory: thumbnail({
					media: { url: BOT_AVATAR },
					description: 'Hidden thumbnail',
					size: ThumbnailSize.Medium,
				}),
			}),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Details inside the spoiler container',
						components: [textDisplay('Revealed safely without re-blurring on click.')],
					}),
				],
			}),
		],
	}),
	container({
		components: [
			section({
				components: [
					textDisplay(
						'**Neutral `Container` (no `accent_color`)**\nA clean container card paired with an `OverflowMenu` accessory including a `discord://` deep link.',
					),
				],
				accessory: overflowMenu({
					groups: [
						overflowMenuGroup({
							components: [
								menuActionItem({ customId: 'neutral_copy', label: 'Copy text' }),
								menuActionItem({
									style: MenuActionItemStyle.Link,
									url: 'discord://-/channels/100000000000000001/100000000000000010',
									label: 'Open in Discord (discord://)',
								}),
							],
						}),
					],
				}),
			}),
		],
	}),
];

const FULL_MODAL_COMPONENTS: ReadonlyArray<ModalComponent> = [
	textDisplay('All V2 modal components in one form (including interactive **ColorPicker**).'),
	label({
		label: 'Panel accent color (ColorPicker)',
		description: 'Pick a color from the swatch, enter a HEX code, or expand quick presets.',
		component: colorPicker({
			customId: 'modal_accent_color',
			default: 0x5865f2,
			required: false,
		}),
	}),
	label({
		label: 'Message title',
		component: textInput({
			customId: 'modal_title',
			style: TextInputStyle.Short,
			placeholder: 'e.g. Server Rules',
			required: true,
		}),
	}),
	label({
		label: 'Announcement visibility',
		component: radioGroup({
			customId: 'modal_visibility',
			required: true,
			options: [
				{
					label: 'Public',
					value: 'public',
					description: 'Visible to everyone in the channel',
					default: true,
				},
				{ label: 'Ephemeral', value: 'ephemeral', description: 'Only visible to the invoker' },
			],
		}),
	}),
	label({
		label: 'Additional options',
		component: checkboxGroup({
			customId: 'modal_flags',
			options: [
				{ label: 'Pin message', value: 'pin', default: true },
				{ label: 'Suppress @everyone mentions', value: 'no_ping' },
			],
		}),
	}),
	label({
		label: 'Image attachment',
		component: fileUpload({
			customId: 'modal_banner',
			fileTypes: ['image', '.png', '.webp'],
			required: false,
			minValues: 0,
			maxValues: 2,
		}),
	}),
	label({
		label: 'I confirm compliance with server rules',
		description: 'Single checkbox (ComponentType.Checkbox)',
		component: checkbox({ customId: 'modal_confirm', default: true }),
	}),
];

const COMPACT_MODAL_COMPONENTS: ReadonlyArray<ModalComponent> = [
	textDisplay('Contrast preview in the opposite theme.'),
	label({
		label: 'Accent color',
		description: 'Left accent stripe color',
		component: colorPicker({ customId: 'contrast_accent', default: 0x57f287, required: false }),
	}),
	label({
		label: 'Panel title',
		component: textInput({
			customId: 'contrast_title',
			style: TextInputStyle.Short,
			placeholder: 'New panel',
		}),
	}),
	label({
		label: 'Pin message',
		description: 'Keep this message pinned in the channel',
		component: checkbox({ customId: 'contrast_pin', default: true }),
	}),
];

type ShowcaseSection = 'all' | 'v2' | 'shell' | 'modals';

const SECTIONS: ReadonlyArray<{ id: ShowcaseSection; label: string }> = [
	{ id: 'all', label: 'All Sections' },
	{ id: 'v2', label: 'Components V2 (1-8)' },
	{ id: 'shell', label: 'Preview Shell' },
	{ id: 'modals', label: 'Modals V2' },
];

const THEMES: ReadonlyArray<{ id: DiscordTheme; label: string }> = [
	{ id: 'dark', label: 'Dark' },
	{ id: 'ash', label: 'Ash' },
	{ id: 'darker', label: 'Darker' },
	{ id: 'onyx', label: 'Onyx' },
	{ id: 'light', label: 'Light' },
];

export interface ShowcaseGalleryProps {
	baseUrl: string;
}

export function ShowcaseGallery({ baseUrl }: ShowcaseGalleryProps) {
	const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
	const [theme, setTheme] = useState<DiscordTheme>('dark');
	const [sectionFilter, setSectionFilter] = useState<ShowcaseSection>('all');
	const [events, setEvents] = useState<ReadonlyArray<string>>([]);
	const [giveawayDismissed, setGiveawayDismissed] = useState(false);
	const [primaryModalClosed, setPrimaryModalClosed] = useState(false);
	const [contrastModalClosed, setContrastModalClosed] = useState(false);
	const [adoptedTag, setAdoptedTag] = useState<string | null>(null);
	const [demoVoiceSrc, setDemoVoiceSrc] = useState<string | undefined>(undefined);
	const [pollAnswers, setPollAnswers] = useState([
		{ emoji: '🎨', text: 'ColorPicker in modals', votes: 24, selected: true },
		{ emoji: '📂', text: 'Collapsible FAQ cards', votes: 19, selected: false },
		{ emoji: '⋯', text: 'OverflowMenu in tickets', votes: 15, selected: false },
	]);
	const [reactions, setReactions] = useState([
		{ emoji: '🔥', count: 12, active: true },
		{ emoji: '🚀', count: 7, active: false },
		{ emoji: '👀', count: 4, active: false },
	]);

	useEffect(() => {
		const url = createDemoVoiceWavUrl();
		setDemoVoiceSrc(url);
		return () => URL.revokeObjectURL(url);
	}, []);

	const logEvent = (entry: string) => {
		const timestamp = new Date().toLocaleTimeString('en-US');
		setEvents((prev) => [`[${timestamp}] ${entry}`, ...prev].slice(0, 5));
	};

	const devTag: DiscordGuildTag = {
		icon: '⚡',
		label: 'DEV',
		serverName: 'CordKit Developers',
		serverIcon: `${normalizedBase}logo.png`,
		verified: true,
		onlineCount: 1284,
		memberCount: 14520,
		established: 'Est. Mar 2024',
		description:
			'Community building Discord Components V2 tools, TypeScript builders, and React previews.',
		traits: [
			{ emoji: '🧑‍💼', label: 'Professional' },
			{ emoji: '👨‍💻', label: 'Developers' },
			{ label: 'TypeScript' },
		],
		ctaLabel: adoptedTag === 'DEV' ? 'Tag Adopted' : 'Adopt Tag',
		ctaVariant: adoptedTag === 'DEV' ? 'secondary' : 'success',
		onCtaClick: () => {
			setAdoptedTag((prev) => (prev === 'DEV' ? null : 'DEV'));
			logEvent('guildTag CTA clicked: DEV (CordKit Developers)');
		},
	};

	const nodeTag: DiscordGuildTag = {
		...NODE_GUILD_TAG,
		ctaLabel: adoptedTag === 'NODE' ? 'Tag Adopted' : 'Adopt Tag',
		ctaVariant: adoptedTag === 'NODE' ? 'secondary' : 'success',
		onCtaClick: () => {
			setAdoptedTag((prev) => (prev === 'NODE' ? null : 'NODE'));
			logEvent('guildTag CTA clicked: NODE (Node.js)');
		},
	};

	const botProfile: DiscordUserProfile = {
		displayName: 'RelayBot',
		username: 'relaybot',
		tag: 'RelayBot#0420',
		avatar: BOT_AVATAR,
		bannerColor: '#583d72',
		bot: true,
		verified: true,
		botBadgeLabel: 'APP',
		supportsCommands: true,
		mutualServers: '6 Mutual Servers',
		actionLabel: '+ Add App',
		onActionClick: () => logEvent('userPopout CTA clicked: + Add App (RelayBot)'),
		onMessageSubmit: (msg) => logEvent(`DM sent to @RelayBot: "${msg}"`),
		activity: { header: 'Watching', emoji: '🤖', text: '1 shard • uptime 14m' },
		messagePlaceholder: 'Message @RelayBot',
		status: 'online',
		roles: [
			{ name: 'Support Bot', color: '#3498db' },
			{ name: 'BOT', color: '#9b59b6' },
		],
	};

	const maintainerProfile: DiscordUserProfile = {
		displayName: 'Alex',
		username: 'alex_dev',
		guildTag: devTag,
		avatar: USER_AVATAR,
		bannerColor: '#5865f2',
		bio: 'Building clean Components V2 previews and moderation dashboards.',
		status: 'dnd',
		memberSince: 'May 4, 2021',
		onMessageSubmit: (msg) => logEvent(`DM sent to @alex_dev: "${msg}"`),
		roles: [
			{ name: 'Maintainer', color: '#ed4245' },
			{ name: 'Core Team', color: '#3498db' },
		],
	};

	const memberProfile: DiscordUserProfile = {
		displayName: 'Taylor',
		username: 'taylor',
		tag: '@taylor',
		guildTag: nodeTag,
		avatar: DEMO_IMG_B,
		bannerColor: '#57f287',
		bio: 'Community member opening a support ticket.',
		status: 'online',
		memberSince: 'Aug 18, 2024',
		onMessageSubmit: (msg) => logEvent(`DM sent to @taylor: "${msg}"`),
		roles: [{ name: 'Member', color: '#57f287' }],
	};

	const handleInteraction = (event: ComponentInteractionEvent) => {
		logEvent(
			event.customId !== undefined
				? `type=${event.component.type} custom_id="${event.customId}"`
				: `type=${event.component.type} (link/action)`,
		);
	};

	const handleMentionClick = (event: MentionClickEvent) => {
		logEvent(`mention(${event.type}) label="${event.label}"`);
	};

	const showV2 = sectionFilter === 'all' || sectionFilter === 'v2';
	const showShell = sectionFilter === 'all' || sectionFilter === 'shell';
	const showModals = sectionFilter === 'all' || sectionFilter === 'modals';

	return (
		<div className="ck-showcase">
			<div className="ck-playground-toolbar">
				<div className="ck-playground-group">
					<span className="ck-playground-label">Section</span>
					{SECTIONS.map((item) => (
						<button
							className={
								sectionFilter === item.id ? 'ck-pill-btn ck-pill-btn-active' : 'ck-pill-btn'
							}
							key={item.id}
							onClick={() => setSectionFilter(item.id)}
							type="button"
						>
							{item.label}
						</button>
					))}
				</div>
				<div className="ck-playground-group">
					<span className="ck-playground-label">Theme</span>
					{THEMES.map((item) => (
						<button
							className={theme === item.id ? 'ck-pill-btn ck-pill-btn-active' : 'ck-pill-btn'}
							key={item.id}
							onClick={() => setTheme(item.id)}
							type="button"
						>
							{item.label}
						</button>
					))}
				</div>
			</div>

			{events.length > 0 && (
				<div className="ck-showcase-log">
					<strong>Recent interactions</strong>
					<pre>{events.join('\n')}</pre>
				</div>
			)}

			{showV2 && (
				<div className="ck-stage" style={{ margin: 0 }}>
					<div className="ck-stage-bar">
						<span className="ck-stage-title">Components V2 - Full Catalog (Examples 1 - 8)</span>
					</div>
					<div className="ck-stage-body">
						<DiscordMessages theme={theme}>
							<DiscordDateDivider>December 23, 2026</DiscordDateDivider>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								messageId="showcase-example-1"
								roleColor="#3498db"
								timestamp="12/23/2026 8:18 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_1_MODERATION_ALERT}
									onInteraction={handleInteraction}
									onMentionClick={handleMentionClick}
									resolveMention={resolveDemoMention}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:19 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_2_HELP_CENTER}
									onInteraction={handleInteraction}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:20 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_3_TICKET}
									onInteraction={handleInteraction}
									onMentionClick={handleMentionClick}
									resolveMention={resolveDemoMention}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:21 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_4_THUMBNAIL_SIZES}
									onInteraction={handleInteraction}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:22 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_5_STANDALONE_COLLAPSIBLE}
									onInteraction={handleInteraction}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:24 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_6_FULL_SHOWCASE}
									onInteraction={handleInteraction}
									resolveAttachmentUrl={() => 'https://example.com/incident-report-0042.json'}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:29 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_8_SELECTS_AND_SPOILER_FILE}
									onInteraction={handleInteraction}
									resolveAttachmentUrl={() => 'https://example.com/transcript.html'}
									theme={theme}
								/>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="12/23/2026 8:30 PM"
								verified
							>
								<DiscordComponents
									components={EXAMPLE_9_CONTAINER_VARIANTS}
									onInteraction={handleInteraction}
									theme={theme}
								/>
							</DiscordMessage>
						</DiscordMessages>
					</div>
				</div>
			)}

			{showShell && (
				<div className="ck-stage" style={{ margin: 0 }}>
					<div className="ck-stage-bar">
						<span className="ck-stage-title">
							Extended Preview Shell - Ephemeral, Server Tags, Voice, Replies, Threads, Polls &amp;
							Embeds
						</span>
					</div>
					<div className="ck-stage-body">
						<DiscordMessages theme={theme}>
							<DiscordSystemMessage
								author="Alex"
								authorProfile={maintainerProfile}
								roleColor="#ed4245"
								timestamp="8:31 PM"
								type="join"
							>
								joined the server. Say hello!
							</DiscordSystemMessage>
							<DiscordSystemMessage
								author="Taylor"
								authorProfile={memberProfile}
								roleColor="#57f287"
								timestamp="8:32 PM"
								type="boost"
							>
								just boosted the server!
							</DiscordSystemMessage>

							{giveawayDismissed ? (
								<div style={{ padding: '8px 16px' }}>
									<button
										className="zdc-button zdc-button-2"
										onClick={() => setGiveawayDismissed(false)}
										type="button"
									>
										Restore dismissed giveaway notice
									</button>
								</div>
							) : (
								<DiscordMessage
									author="RelayBot"
									authorProfile={botProfile}
									avatar={BOT_AVATAR}
									bot
									botBadgeLabel="APP"
									ephemeral
									ephemeralDismissLabel="Dismiss message"
									ephemeralNotice="Only you can see this"
									onDismiss={() => {
										setGiveawayDismissed(true);
										logEvent('dismissed ephemeral message: /giveaway start');
									}}
									roleColor="#3498db"
									timestamp="8:33 PM"
									verified
								>
									<DiscordCommand
										author="Alex"
										authorProfile={maintainerProfile}
										avatar={USER_AVATAR}
										command="giveaway start"
										commandDetails="/giveaway start prize: Starter Pack duration: 30m"
										guildTag={devTag}
										roleColor="#ed4245"
										usedLabel="used"
									/>
									<DiscordComponents
										components={EPHEMERAL_GIVEAWAY_NOTICE}
										onInteraction={handleInteraction}
										onMentionClick={handleMentionClick}
										resolveMention={resolveDemoMention}
										theme={theme}
									/>
								</DiscordMessage>
							)}

							<DiscordMessage
								author="Alex"
								authorProfile={maintainerProfile}
								avatar={USER_AVATAR}
								edited
								messageId="showcase-alex-msg"
								roleColor="#ed4245"
								timestamp="8:35 PM"
							>
								{showV2 && (
									<DiscordReply
										author="RelayBot"
										authorProfile={botProfile}
										avatar={BOT_AVATAR}
										onJumpToMessage={(id) => logEvent(`reply jumped to "${id}"`)}
										roleColor="#3498db"
										targetMessageId="showcase-example-1"
									>
										[Example 1] SafetyGuard: Phishing Link Blocked (click to jump &amp; highlight)
									</DiscordReply>
								)}
								<DiscordForwardedMessage
									originChannel="#announcements"
									timestamp="Yesterday at 6:10 PM"
								>
									The new dashboard preview is now available for all beta servers!
								</DiscordForwardedMessage>
								<DiscordVoiceMessage
									duration="0:04"
									onPlayStateChange={(playing) =>
										logEvent(`voice message ${playing ? 'playing' : 'paused'}`)
									}
									{...(demoVoiceSrc !== undefined && { src: demoVoiceSrc })}
									title="Showcase chime voice message"
								/>
								<DiscordPoll
									answers={pollAnswers}
									footer="12h left"
									multiSelect
									onVote={(index) =>
										setPollAnswers((prev) =>
											prev.map((answer, i) =>
												i === index
													? {
															...answer,
															selected: !answer.selected,
															votes: answer.selected
																? Math.max(0, answer.votes - 1)
																: answer.votes + 1,
														}
													: answer,
											),
										)
									}
									question="Which V2 component should we adopt first?"
								/>
								<DiscordThreadCard
									lastAuthor="RelayBot"
									lastAuthorAvatar={BOT_AVATAR}
									lastMessagePreview="Added support for all 5 thumbnail sizes."
									messageCount="3 messages"
									name="Components V2 Discussion"
									onOpenChange={(open) =>
										logEvent(`thread "Components V2 Discussion" ${open ? 'opened' : 'closed'}`)
									}
									timestamp="2m ago"
								>
									<DiscordMessage
										author="Alex"
										authorProfile={maintainerProfile}
										avatar={USER_AVATAR}
										roleColor="#ed4245"
										timestamp="8:30 PM"
									>
										Started this thread to collect feedback on Components V2 previews and modals.
									</DiscordMessage>
									<DiscordMessage
										author="Taylor"
										authorProfile={memberProfile}
										avatar={DEMO_IMG_B}
										roleColor="#57f287"
										timestamp="8:32 PM"
									>
										The clickable server tags and jump-to-message replies feel super snappy!
									</DiscordMessage>
									<DiscordMessage
										author="RelayBot"
										authorProfile={botProfile}
										avatar={BOT_AVATAR}
										bot
										botBadgeLabel="APP"
										roleColor="#3498db"
										timestamp="8:34 PM"
										verified
									>
										Added custom portaled Select Menus and instant FileUpload image previews.
									</DiscordMessage>
								</DiscordThreadCard>
								<DiscordReactions>
									{reactions.map((item) => (
										<DiscordReaction
											active={item.active}
											count={item.count}
											emoji={item.emoji}
											key={item.emoji}
											onClick={() =>
												setReactions((prev) =>
													prev.map((r) =>
														r.emoji === item.emoji
															? {
																	...r,
																	active: !r.active,
																	count: r.active ? Math.max(0, r.count - 1) : r.count + 1,
																}
															: r,
													),
												)
											}
										/>
									))}
								</DiscordReactions>
							</DiscordMessage>

							<DiscordMessage
								author="Taylor"
								authorProfile={memberProfile}
								avatar={DEMO_IMG_B}
								highlighted="mention"
								roleColor="#57f287"
								timestamp="8:36 PM"
							>
								<DiscordReply
									author="Alex"
									authorProfile={maintainerProfile}
									avatar={USER_AVATAR}
									guildTag={devTag}
									onJumpToMessage={(id) => logEvent(`reply jumped to "${id}"`)}
									roleColor="#ed4245"
									targetMessageId="showcase-alex-msg"
								>
									Click this reply to scroll and highlight Alex&apos;s message above!
								</DiscordReply>
								<div>
									Click the <strong>NODE</strong> or <strong>DEV</strong> server tags next to our
									names to open the Server Tag preview popout.
								</div>
							</DiscordMessage>

							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={BOT_AVATAR}
								bot
								botBadgeLabel="APP"
								roleColor="#3498db"
								timestamp="8:37 PM"
								verified
							>
								<DiscordEmbed
									authorImage={BOT_AVATAR}
									authorName="Legacy Rich Embed"
									authorUrl="https://example.com"
									color="#5865f2"
									embedTitle="Backwards compatibility for classic embeds"
									thumbnail={DEMO_IMG_A}
									url="https://example.com/docs"
								>
									<DiscordEmbedDescription>
										The preview shell continues to support traditional rich embeds alongside
										Components V2.
									</DiscordEmbedDescription>
									<DiscordEmbedFields>
										<DiscordEmbedField fieldTitle="Version" inline>
											{corePkg.version} / V2
										</DiscordEmbedField>
										<DiscordEmbedField fieldTitle="Themes" inline>
											Dark / Ash / Darker / Onyx / Light
										</DiscordEmbedField>
										<DiscordEmbedField fieldTitle="SSR / RSC" inline>
											100% compatible
										</DiscordEmbedField>
									</DiscordEmbedFields>
									<DiscordEmbedFooter timestamp="12/23/2026 8:37 PM">
										Components V2 Preview Shell
									</DiscordEmbedFooter>
								</DiscordEmbed>
							</DiscordMessage>
						</DiscordMessages>
					</div>
				</div>
			)}

			{showModals && (
				<div className="ck-stage" style={{ margin: 0 }}>
					<div className="ck-stage-bar">
						<span className="ck-stage-title">
							Modals V2 - Side-by-Side Theme Comparison (ColorPicker, RadioGroup, FileUpload,
							Checkbox)
						</span>
					</div>
					<div className="ck-stage-body ck-showcase-modals">
						{primaryModalClosed ? (
							<button
								className="zdc-button zdc-button-1"
								onClick={() => setPrimaryModalClosed(false)}
								type="button"
							>
								Reopen Panel Configurator Modal
							</button>
						) : (
							<DiscordModal
								appIcon={BOT_AVATAR}
								appName="RelayBot"
								cancelLabel="Cancel"
								onCancel={() => {
									setPrimaryModalClosed(true);
									logEvent('modal cancelled: Panel Configurator');
								}}
								onClose={() => {
									setPrimaryModalClosed(true);
									logEvent('modal closed: Panel Configurator');
								}}
								onSubmit={() => logEvent('modal submitted: Panel Configurator')}
								submitLabel="Submit"
								theme={theme}
								title="Panel Configurator (active theme)"
							>
								<DiscordModalComponents components={FULL_MODAL_COMPONENTS} theme={theme} />
							</DiscordModal>
						)}
						{contrastModalClosed ? (
							<button
								className="zdc-button zdc-button-2"
								onClick={() => setContrastModalClosed(false)}
								type="button"
							>
								Reopen Contrast Preview Modal
							</button>
						) : (
							<DiscordModal
								appIcon={BOT_AVATAR}
								appName="RelayBot"
								cancelLabel="Cancel"
								onCancel={() => {
									setContrastModalClosed(true);
									logEvent('modal cancelled: Contrast Preview');
								}}
								onClose={() => {
									setContrastModalClosed(true);
									logEvent('modal closed: Contrast Preview');
								}}
								onSubmit={() => logEvent('modal submitted: Contrast Preview')}
								submitLabel="Submit"
								theme={theme === 'light' ? 'dark' : 'light'}
								title={theme === 'light' ? 'Contrast Preview: Dark' : 'Contrast Preview: Light'}
							>
								<DiscordModalComponents
									components={COMPACT_MODAL_COMPONENTS}
									theme={theme === 'light' ? 'dark' : 'light'}
								/>
							</DiscordModal>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
