import {
	actionRow,
	ButtonStyle,
	button,
	checkbox,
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
	menuActionItem,
	overflowMenu,
	overflowMenuGroup,
	radioGroup,
	section,
	separator,
	TextInputStyle,
	ThumbnailSize,
	textDisplay,
	textInput,
	thumbnail,
} from '@cordkit/core';
import {
	DiscordCommand,
	DiscordComponents,
	type DiscordGuildTag,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	DiscordPoll,
	DiscordReply,
	type DiscordTheme,
	DiscordThreadCard,
	type DiscordUserProfile,
	DiscordVoiceMessage,
} from '@cordkit/react';
import { useEffect, useState } from 'react';
import corePkg from '../../../packages/core/package.json';
import {
	createZombieBotProfile,
	docsAsset,
	resolveDocsAttachmentUrl,
	ZOMBIEBOT_AVATAR,
	ZOMBIEBOT_MEDIA,
} from './docsAssets';

const AVATAR_A = ZOMBIEBOT_AVATAR;
const AVATAR_B = docsAsset('avatars/alex.svg');
const AVATAR_D = docsAsset('avatars/sam.svg');
const MEDIA_A = ZOMBIEBOT_MEDIA;
const BOT_PROFILE = createZombieBotProfile();
const MEDIA_B = 'attachment://alex.svg';
const MEDIA_C = 'attachment://taylor.svg';

const V2_COMPONENTS_SAMPLE: ReadonlyArray<MessageComponent> = [
	container({
		accentColor: 0x5865f2,
		components: [
			section({
				components: [
					textDisplay(
						`## Release v${corePkg.version} Preview\nBuilt with \`Container\`, \`Section\`, \`Thumbnail\`, \`Collapsible\`, \`MediaGallery\`, \`File\`, and \`OverflowMenu\`.`,
					),
				],
				accessory: thumbnail({
					media: { url: MEDIA_A },
					description: 'CordKit preview thumbnail',
					size: ThumbnailSize.Medium,
				}),
			}),
			separator(),
			collapsible({
				items: [
					collapsibleItem({
						label: '3-item MediaGallery (1+2 mosaic)',
						description: 'Flush 3:2 aspect ratio matching live Discord Canary',
						expanded: true,
						components: [
							mediaGallery({
								items: [
									{ media: { url: MEDIA_A }, description: 'Primary view' },
									{ media: { url: MEDIA_B }, description: 'Secondary view' },
									{ media: { url: MEDIA_C }, description: 'Spoiler view', spoiler: true },
								],
							}),
						],
					}),
					collapsibleItem({
						label: 'Attached JSON artifact',
						description: 'File component with human-readable byte formatting',
						components: [
							file({
								file: { url: 'attachment://cordkit-payload.json' },
								name: 'cordkit-payload.json',
								size: 4_280,
							}),
						],
					}),
				],
			}),
			actionRow([
				button({ style: ButtonStyle.Success, customId: 'docs_approve', label: 'Approve' }),
				button({
					style: ButtonStyle.Link,
					url: 'https://github.com/CordKit/cordkit',
					label: 'GitHub',
				}),
				overflowMenu({
					groups: [
						overflowMenuGroup({
							label: 'Actions',
							components: [
								menuActionItem({ customId: 'docs_copy', label: 'Copy JSON' }),
								menuActionItem({
									style: MenuActionItemStyle.Danger,
									customId: 'docs_archive',
									label: 'Archive panel',
								}),
							],
						}),
					],
				}),
			]),
		],
	}),
];

const MODAL_V2_SAMPLE: ReadonlyArray<ModalComponent> = [
	label({
		label: 'Accent color',
		description: 'Use the color swatch, enter HEX, or expand quick color presets',
		component: colorPicker({
			customId: 'docs_color',
			default: 0x22d3ee,
			required: false,
		}),
	}),
	label({
		label: 'Panel title',
		component: textInput({
			customId: 'docs_title',
			style: TextInputStyle.Short,
			placeholder: 'Server Rules',
			required: true,
		}),
	}),
	label({
		label: 'Visibility',
		component: radioGroup({
			customId: 'docs_visibility',
			required: true,
			options: [
				{ label: 'Public', value: 'public', description: 'Visible to everyone', default: true },
				{ label: 'Ephemeral', value: 'ephemeral', description: 'Only visible to the invoker' },
			],
		}),
	}),
	label({
		label: 'Image attachment',
		description: 'Drop or pick an image to test instant thumbnail preview and click-to-zoom',
		component: fileUpload({
			customId: 'docs_upload',
			fileTypes: ['image', '.png', '.webp'],
			maxValues: 2,
			required: false,
		}),
	}),
	label({
		label: 'I confirm compliance with server rules',
		description: 'Inline single Checkbox component',
		component: checkbox({ customId: 'docs_confirm', default: true }),
	}),
];

const INSTALL_COMMANDS: ReadonlyArray<{ id: string; label: string; command: string }> = [
	{ id: 'bun', label: 'bun', command: 'bun add @cordkit/core @cordkit/react' },
	{ id: 'npm', label: 'npm', command: 'npm install @cordkit/core @cordkit/react' },
	{ id: 'pnpm', label: 'pnpm', command: 'pnpm add @cordkit/core @cordkit/react' },
	{ id: 'yarn', label: 'yarn', command: 'yarn add @cordkit/core @cordkit/react' },
];

export function InstallTabs() {
	const [active, setActive] = useState('bun');
	const [copied, setCopied] = useState(false);
	const current = INSTALL_COMMANDS.find((item) => item.id === active) ?? INSTALL_COMMANDS[0];

	const handleCopy = () => {
		if (!current || typeof navigator === 'undefined' || !navigator.clipboard) return;
		void navigator.clipboard.writeText(current.command);
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1800);
	};

	return (
		<div className="ck-stage">
			<div className="ck-stage-bar">
				<div className="ck-stage-controls">
					{INSTALL_COMMANDS.map((item) => (
						<button
							className={active === item.id ? 'ck-pill-btn ck-pill-btn-active' : 'ck-pill-btn'}
							key={item.id}
							onClick={() => {
								setActive(item.id);
								setCopied(false);
							}}
							type="button"
						>
							{item.label}
						</button>
					))}
				</div>
				<button className="ck-copy-btn" onClick={handleCopy} type="button">
					{copied ? 'Copied' : 'Copy'}
				</button>
			</div>
			<pre className="ck-stage-json" style={{ padding: '0.9rem 1rem' }}>
				{current?.command}
			</pre>
		</div>
	);
}

export function ComponentsV2LiveDemo() {
	const [eventText, setEventText] = useState('Click buttons, OverflowMenu, or spoiler images.');

	return (
		<div className="ck-stage">
			<div className="ck-stage-bar">
				<span className="ck-stage-title">Interactive Message Components V2</span>
			</div>
			<div className="ck-stage-body">
				<DiscordMessages theme="dark">
					<DiscordMessage
						author="ZombieBot"
						authorProfile={BOT_PROFILE}
						avatar={AVATAR_A}
						bot
						timestamp="Today at 14:30"
						verified
					>
						<DiscordComponents
							components={V2_COMPONENTS_SAMPLE}
							onInteraction={(event) =>
								setEventText(
									event.customId
										? `Clicked custom_id="${event.customId}" (type ${event.component.type})`
										: `Triggered link/action (type ${event.component.type})`,
								)
							}
							resolveAttachmentUrl={(url) => resolveDocsAttachmentUrl(url, '#')}
							theme="dark"
						/>
					</DiscordMessage>
				</DiscordMessages>
			</div>
			<div className="ck-stage-log">
				<strong>Interaction</strong>
				<span>{eventText}</span>
			</div>
		</div>
	);
}

export function ModalV2LiveDemo({ lazyIcon = false }: { lazyIcon?: boolean }) {
	const [theme, setTheme] = useState<DiscordTheme>('dark');
	const [status, setStatus] = useState('Interact with ColorPicker, FileUpload, or click Submit.');

	return (
		<div className="ck-stage">
			<div className="ck-stage-bar">
				<span className="ck-stage-title">Live Modals V2 Preview</span>
				<div className="ck-stage-controls">
					{(['dark', 'darker', 'light'] as const).map((item) => (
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
			<div className="ck-stage-body" style={{ display: 'flex', justifyContent: 'center' }}>
				<DiscordModal
					appIcon={AVATAR_A}
					appIconLoading={lazyIcon ? 'lazy' : 'eager'}
					appName="ZombieBot"
					cancelLabel="Cancel"
					onCancel={() => setStatus('Modal cancelled')}
					onClose={() => setStatus('Modal close button clicked')}
					onSubmit={() => setStatus('Modal submitted!')}
					submitLabel="Submit"
					theme={theme}
					title="Configure Panel"
				>
					<DiscordModalComponents components={MODAL_V2_SAMPLE} theme={theme} />
				</DiscordModal>
			</div>
			<div className="ck-stage-log">
				<strong>Modal</strong>
				<span>{status}</span>
			</div>
		</div>
	);
}

export function ThemesLiveDemo() {
	const [theme, setTheme] = useState<DiscordTheme>('dark');
	const themes: ReadonlyArray<DiscordTheme> = ['dark', 'ash', 'darker', 'onyx', 'light'];

	return (
		<div className="ck-stage">
			<div className="ck-stage-bar">
				<span className="ck-stage-title">Simulated Preview Themes</span>
				<div className="ck-stage-controls">
					{themes.map((item) => (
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
			<div className="ck-stage-body">
				<DiscordMessages theme={theme}>
					<DiscordMessage
						author="ZombieBot"
						authorProfile={BOT_PROFILE}
						avatar={AVATAR_A}
						bot
						timestamp="Today at 12:00"
						verified
					>
						<DiscordComponents
							components={[
								container({
									accentColor: 0x5865f2,
									components: [
										textDisplay(
											'### Active theme: `' +
												theme +
												'`\nAll tokens (`--zdc-*`), code blocks, containers, and portaled overlays adapt automatically.\n```ts\n<DiscordMessages theme="' +
												theme +
												'" />\n```',
										),
									],
								}),
							]}
							theme={theme}
						/>
					</DiscordMessage>
				</DiscordMessages>
			</div>
		</div>
	);
}

function createChimeWavUrl(): string {
	const sampleRate = 22050;
	const durationSec = 3;
	const numSamples = sampleRate * durationSec;
	const dataSize = numSamples * 2;
	const buffer = new ArrayBuffer(44 + dataSize);
	const view = new DataView(buffer);
	const write = (offset: number, text: string) => {
		for (let i = 0; i < text.length; i += 1) {
			view.setUint8(offset + i, text.charCodeAt(i));
		}
	};
	write(0, 'RIFF');
	view.setUint32(4, 36 + dataSize, true);
	write(8, 'WAVE');
	write(12, 'fmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	write(36, 'data');
	view.setUint32(40, dataSize, true);
	const notes = [293.66, 369.99, 440.0];
	for (let i = 0; i < numSamples; i += 1) {
		const t = i / sampleRate;
		const idx = Math.min(notes.length - 1, Math.floor(t));
		const local = t - idx;
		const freq = notes[idx] ?? 369.99;
		const env = Math.min(1, local / 0.04) * Math.exp(-local * 3.4);
		const sample = Math.sin(2 * Math.PI * freq * t) * env * 0.25;
		view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
	}
	return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

export function PreviewShellLiveDemo() {
	const [audioUrl, setAudioUrl] = useState<string | undefined>(undefined);
	const [poll, setPoll] = useState([
		{ emoji: '🏷️', text: 'Clickable Server Tags', votes: 18, selected: true },
		{ emoji: '🎙️', text: 'Playable Voice Messages', votes: 14, selected: false },
		{ emoji: '🧵', text: 'Expandable Thread Cards', votes: 11, selected: false },
	]);
	const [eventText, setEventText] = useState(
		'Click NODE tag, reply line to jump & highlight, voice Play, or thread card.',
	);

	useEffect(() => {
		const url = createChimeWavUrl();
		setAudioUrl(url);
		return () => URL.revokeObjectURL(url);
	}, []);

	const nodeTag: DiscordGuildTag = {
		icon: '🍃',
		label: 'NODE',
		serverName: 'Node.js',
		verified: true,
		onlineCount: 2244,
		memberCount: 25018,
		established: 'Est. Mar 2018',
		description:
			'A friendly and open community of Node.js developers building modern TypeScript apps.',
		traits: [
			{ emoji: '🧑‍💼', label: 'Professional' },
			{ emoji: '👨‍💻', label: 'Developers' },
			{ label: 'Node.js' },
		],
		ctaLabel: 'Adopt Tag',
		onCtaClick: () => setEventText('Clicked Adopt Tag inside Node.js server tag popout'),
	};

	const taylorProfile: DiscordUserProfile = {
		displayName: 'Taylor',
		username: 'taylor_dev',
		avatar: AVATAR_B,
		bannerColor: '#23a55a',
		guildTag: nodeTag,
		status: 'online',
		bio: 'Click my NODE server tag right inside this popout too.',
		roles: [{ name: 'Contributor', color: '#57f287' }],
	};

	return (
		<div className="ck-stage">
			<div className="ck-stage-bar">
				<span className="ck-stage-title">Interactive Preview Shell</span>
			</div>
			<div className="ck-stage-body">
				<DiscordMessages theme="dark">
					<DiscordMessage
						author="Taylor"
						authorProfile={taylorProfile}
						avatar={AVATAR_B}
						guildTag={nodeTag}
						messageId="docs-shell-msg-1"
						roleColor="#57f287"
						timestamp="Today at 20:10"
					>
						<div>
							Click the <strong>NODE</strong> server tag next to my name, or click the reply below
							to jump back here and highlight this message.
						</div>
						<DiscordVoiceMessage
							duration="0:03"
							onPlayStateChange={(playing) =>
								setEventText(playing ? 'Voice message playing' : 'Voice message paused')
							}
							{...(audioUrl !== undefined && { src: audioUrl })}
							title="Preview chime voice message"
						/>
						<DiscordThreadCard
							lastAuthor="ZombieBot"
							lastAuthorAvatar={AVATAR_A}
							lastMessagePreview="Click to open the inline thread panel."
							messageCount="2 messages"
							name="Preview Shell Feedback"
							onOpenChange={(open) =>
								setEventText(open ? 'Thread panel expanded' : 'Thread panel closed')
							}
							timestamp="1m ago"
						>
							<DiscordMessage author="Taylor" avatar={AVATAR_B} timestamp="20:11">
								Threads now expand inline right beneath the thread preview card.
							</DiscordMessage>
							<DiscordMessage
								author="ZombieBot"
								authorProfile={BOT_PROFILE}
								avatar={AVATAR_A}
								bot
								timestamp="20:12"
								verified
							>
								And nested User Popouts + Server Tag Popouts keep working cleanly!
							</DiscordMessage>
						</DiscordThreadCard>
					</DiscordMessage>

					<DiscordMessage
						author="ZombieBot"
						authorProfile={BOT_PROFILE}
						avatar={AVATAR_A}
						bot
						ephemeral
						ephemeralDismissLabel="Dismiss message"
						ephemeralNotice="Only you can see this"
						messageId="docs-shell-msg-2"
						roleColor="#22d3ee"
						timestamp="Today at 20:13"
						verified
					>
						<DiscordCommand
							author="Taylor"
							authorProfile={taylorProfile}
							avatar={AVATAR_B}
							command="poll create"
							commandDetails="/poll create question: Favorite CordKit feature?"
							guildTag={nodeTag}
							usedLabel="used"
						/>
						<DiscordPoll
							answers={poll}
							footer="24h left"
							multiSelect
							onVote={(index) => {
								setPoll((prev) =>
									prev.map((item, idx) =>
										idx === index
											? {
													...item,
													selected: !item.selected,
													votes: item.selected ? Math.max(0, item.votes - 1) : item.votes + 1,
												}
											: item,
									),
								);
								setEventText(`Toggled poll vote #${index + 1}`);
							}}
							question="Favorite CordKit feature?"
						/>
					</DiscordMessage>

					<DiscordMessage
						author="Alex"
						avatar={AVATAR_D}
						highlighted="mention"
						roleColor="#f0b232"
						timestamp="Today at 20:14"
					>
						<DiscordReply
							author="Taylor"
							authorProfile={taylorProfile}
							avatar={AVATAR_B}
							guildTag={nodeTag}
							onJumpToMessage={(id) => setEventText(`Jumped & highlighted message "${id}"`)}
							roleColor="#57f287"
							targetMessageId="docs-shell-msg-1"
						>
							Click the NODE server tag next to my name... (click to jump &amp; highlight)
						</DiscordReply>
						<div>This message also demonstrates the warm amber mention highlight.</div>
					</DiscordMessage>
				</DiscordMessages>
			</div>
			<div className="ck-stage-log">
				<strong>Shell event</strong>
				<span>{eventText}</span>
			</div>
		</div>
	);
}
