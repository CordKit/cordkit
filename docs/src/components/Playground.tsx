import {
	actionRow,
	ButtonStyle,
	button,
	ComponentType,
	checkbox,
	checkboxGroup,
	collapsible,
	collapsibleItem,
	colorPicker,
	componentsV2Message,
	container,
	createModal,
	file,
	fileUpload,
	label,
	MenuActionItemStyle,
	type MessageComponent,
	type ModalComponent,
	mediaGallery,
	menuActionItem,
	overflowMenu,
	overflowMenuGroup,
	radioGroup,
	section,
	separator,
	stringSelect,
	TextInputStyle,
	ThumbnailSize,
	textDisplay,
	textInput,
	thumbnail,
	validateMessageComponents,
	validateModalComponents,
} from '@cordkit/core';
import {
	DiscordComponents,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	type DiscordTheme,
} from '@cordkit/react';
import { useMemo, useState } from 'react';

const AVATAR_BOT = 'https://cordkit.github.io/cordkit/avatars/relay-bot.svg';
const IMG_1 = 'https://cordkit.github.io/cordkit/avatars/alex.svg';
const IMG_2 = 'https://cordkit.github.io/cordkit/avatars/taylor.svg';
const IMG_3 = 'https://cordkit.github.io/cordkit/avatars/media-card.svg';

type PresetId = 'moderation' | 'ticket' | 'gallery' | 'modal';

const MODERATION_PRESET: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0xed4245,
		components: [
			textDisplay(
				'## SafetyGuard Alert\n**User:** <@100000000000000042>\n**Channel:** <#100000000000000010> | **Action:** Removed + 1h timeout',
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
				button({ style: ButtonStyle.Secondary, customId: 'pg_undo', label: 'Undo Timeout' }),
				button({ style: ButtonStyle.Primary, customId: 'pg_fp', label: 'Report False Positive' }),
				overflowMenu({
					groups: [
						overflowMenuGroup({
							label: 'Escalation',
							components: [
								menuActionItem({ customId: 'pg_allow', label: 'Allowlist domain' }),
								menuActionItem({
									style: MenuActionItemStyle.Danger,
									customId: 'pg_ban',
									label: 'Ban user',
								}),
							],
						}),
					],
				}),
			]),
		],
	}),
];

const TICKET_PRESET: ReadonlyArray<MessageComponent> = [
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
					media: { url: AVATAR_BOT },
					description: 'Support icon',
					size: ThumbnailSize.Small,
				}),
			}),
			separator(),
			actionRow([
				stringSelect({
					customId: 'pg_ticket_category',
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
				button({ style: ButtonStyle.Success, customId: 'pg_claim', label: 'Claim Ticket' }),
				button({ style: ButtonStyle.Danger, customId: 'pg_close', label: 'Close' }),
			]),
		],
	}),
];

const GALLERY_PRESET: ReadonlyArray<MessageComponent> = [
	textDisplay(
		'## Root MediaGallery & Spoiler Container\nCompare a 3-item mosaic with a full spoiler-wrapped container card.',
	),
	mediaGallery({
		items: [
			{ media: { url: IMG_1 }, description: 'Hero preview' },
			{ media: { url: IMG_2 }, description: 'Detail shot' },
			{ media: { url: IMG_3 }, description: 'Spoiler preview', spoiler: true },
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
];

const MODAL_PRESET = createModal({
	customId: 'pg_modal',
	title: 'Announcement Configurator',
	components: [
		textDisplay('Configure a Components V2 announcement panel.'),
		label({
			label: 'Accent color',
			description: 'Pick a swatch, type HEX, or open presets',
			component: colorPicker({ customId: 'pg_color', default: 0x22d3ee, required: false }),
		}),
		label({
			label: 'Headline',
			component: textInput({
				customId: 'pg_headline',
				style: TextInputStyle.Short,
				placeholder: 'Release Notes v0.1.0',
				required: true,
			}),
		}),
		label({
			label: 'Visibility',
			component: radioGroup({
				customId: 'pg_vis',
				required: true,
				options: [
					{ label: 'Public', value: 'public', default: true },
					{ label: 'Ephemeral', value: 'ephemeral' },
				],
			}),
		}),
		label({
			label: 'Options',
			component: checkboxGroup({
				customId: 'pg_opts',
				options: [
					{ label: 'Pin message', value: 'pin', default: true },
					{ label: 'Create discussion thread', value: 'thread' },
				],
			}),
		}),
		label({
			label: 'Banner image',
			component: fileUpload({
				customId: 'pg_banner',
				fileTypes: ['image', '.png', '.webp'],
				maxValues: 2,
				required: false,
			}),
		}),
		label({
			label: 'Publish immediately',
			component: checkbox({ customId: 'pg_now', default: true }),
		}),
	],
});

function countMessageMetrics(components: ReadonlyArray<MessageComponent>): {
	count: number;
	chars: number;
} {
	let count = 0;
	let chars = 0;
	const walk = (item: unknown) => {
		if (typeof item !== 'object' || item === null) return;
		const record = item as Record<string, unknown>;
		if (typeof record.type === 'number') {
			count += 1;
			if (record.type === ComponentType.TextDisplay && typeof record.content === 'string') {
				chars += record.content.length;
			}
		}
		if (Array.isArray(record.components)) {
			for (const child of record.components) walk(child);
		}
		if (Array.isArray(record.items)) {
			for (const child of record.items) walk(child);
		}
		if (Array.isArray(record.groups)) {
			for (const child of record.groups) walk(child);
		}
		if (record.accessory !== undefined) walk(record.accessory);
	};
	for (const root of components) walk(root);
	return { count, chars };
}

const PRESETS: ReadonlyArray<{ id: PresetId; label: string }> = [
	{ id: 'moderation', label: 'Moderation Alert' },
	{ id: 'ticket', label: 'Ticket Panel' },
	{ id: 'gallery', label: 'Gallery & Spoiler' },
	{ id: 'modal', label: 'Modal V2 Form' },
];

const THEMES: ReadonlyArray<DiscordTheme> = ['dark', 'ash', 'darker', 'onyx', 'light'];

export function Playground() {
	const [preset, setPreset] = useState<PresetId>('moderation');
	const [theme, setTheme] = useState<DiscordTheme>('dark');
	const [copied, setCopied] = useState(false);
	const [log, setLog] = useState<string>('Ready. Interact with components on the left.');

	const activeMessage = useMemo<ReadonlyArray<MessageComponent> | null>(() => {
		if (preset === 'moderation') return MODERATION_PRESET;
		if (preset === 'ticket') return TICKET_PRESET;
		if (preset === 'gallery') return GALLERY_PRESET;
		return null;
	}, [preset]);

	const activeModal = useMemo<ReadonlyArray<ModalComponent> | null>(
		() => (preset === 'modal' ? MODAL_PRESET.components : null),
		[preset],
	);

	const jsonPayload = useMemo(() => {
		if (activeMessage !== null) {
			return JSON.stringify(componentsV2Message(activeMessage), null, 2);
		}
		return JSON.stringify(MODAL_PRESET, null, 2);
	}, [activeMessage]);

	const validationSummary = useMemo(() => {
		if (activeMessage !== null) {
			const result = validateMessageComponents(activeMessage);
			const metrics = countMessageMetrics(activeMessage);
			return {
				valid: result.success,
				countLabel: `${metrics.count} / 40 components`,
				charsLabel: `${metrics.chars} / 4,000 TextDisplay chars`,
			};
		}
		const modalResult = validateModalComponents(MODAL_PRESET.components);
		return {
			valid: modalResult.success,
			countLabel: `${MODAL_PRESET.components.length} top-level modal items`,
			charsLabel: 'Validated via validateModalComponents()',
		};
	}, [activeMessage]);

	const handleCopyJson = () => {
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(jsonPayload);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1800);
		}
	};

	return (
		<div className="ck-playground">
			<div className="ck-playground-toolbar">
				<div className="ck-playground-group">
					<span className="ck-playground-label">Preset</span>
					{PRESETS.map((item) => (
						<button
							className={preset === item.id ? 'ck-pill-btn ck-pill-btn-active' : 'ck-pill-btn'}
							key={item.id}
							onClick={() => setPreset(item.id)}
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
							className={theme === item ? 'ck-pill-btn ck-pill-btn-active' : 'ck-pill-btn'}
							key={item}
							onClick={() => setTheme(item)}
							type="button"
						>
							{item}
						</button>
					))}
				</div>
			</div>

			<div className="ck-playground-split">
				<div className="ck-stage" style={{ margin: 0 }}>
					<div className="ck-stage-bar">
						<span className="ck-stage-title">Live Preview ({theme})</span>
					</div>
					<div className="ck-stage-body">
						{activeMessage !== null ? (
							<DiscordMessages theme={theme}>
								<DiscordMessage
									author="CordKit Bot"
									avatar={AVATAR_BOT}
									bot
									timestamp="Today at 14:30"
									verified
								>
									<DiscordComponents
										components={activeMessage}
										onInteraction={(event) =>
											setLog(
												event.customId
													? `Interaction: type=${event.component.type} custom_id="${event.customId}"`
													: `Interaction: type=${event.component.type}`,
											)
										}
										resolveAttachmentUrl={() => '#'}
										resolveMention={({ type, id }) => {
											if (type === 'user' && id === '100000000000000042') {
												return { label: 'demo_user' };
											}
											if (type === 'channel' && id === '100000000000000010') {
												return { label: 'general', description: 'Main channel' };
											}
											return undefined;
										}}
										theme={theme}
									/>
								</DiscordMessage>
							</DiscordMessages>
						) : activeModal !== null ? (
							<div style={{ display: 'flex', justifyContent: 'center' }}>
								<DiscordModal
									appIcon={AVATAR_BOT}
									appName="CordKit Bot"
									cancelLabel="Cancel"
									onCancel={() => setLog('Modal cancelled')}
									onClose={() => setLog('Modal closed')}
									onSubmit={() => setLog('Modal submitted')}
									submitLabel="Submit"
									theme={theme}
									title={MODAL_PRESET.title}
								>
									<DiscordModalComponents components={activeModal} theme={theme} />
								</DiscordModal>
							</div>
						) : null}
					</div>
					<div className="ck-stage-log">
						<strong>Event</strong>
						<span>{log}</span>
					</div>
				</div>

				<div className="ck-stage" style={{ margin: 0 }}>
					<div className="ck-stage-bar">
						<span className="ck-stage-title">Validated Discord API Payload</span>
						<button className="ck-copy-btn" onClick={handleCopyJson} type="button">
							{copied ? 'Copied JSON' : 'Copy JSON'}
						</button>
					</div>
					<pre className="ck-stage-json">{jsonPayload}</pre>
					<div className="ck-budget-strip">
						<span className="ck-budget-pill">
							<span className="ck-budget-ok">{validationSummary.valid ? 'Valid' : 'Invalid'}</span>
						</span>
						<span className="ck-budget-pill">
							<strong>{validationSummary.countLabel}</strong>
						</span>
						<span className="ck-budget-pill">{validationSummary.charsLabel}</span>
					</div>
				</div>
			</div>
		</div>
	);
}
