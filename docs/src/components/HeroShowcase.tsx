import {
	actionRow,
	ButtonStyle,
	button,
	collapsible,
	collapsibleItem,
	componentsV2Message,
	container,
	MenuActionItemStyle,
	menuActionItem,
	overflowMenu,
	overflowMenuGroup,
	section,
	ThumbnailSize,
	textDisplay,
	thumbnail,
} from '@cordkit/core';
import {
	type ComponentInteractionEvent,
	DiscordComponents,
	type DiscordGuildTag,
	DiscordMessage,
	DiscordMessages,
	type DiscordTheme,
	type DiscordUserProfile,
} from '@cordkit/react';
import { useState } from 'react';
import corePkg from '../../../packages/core/package.json';

const THEMES: ReadonlyArray<{ id: DiscordTheme; label: string }> = [
	{ id: 'dark', label: 'Dark' },
	{ id: 'ash', label: 'Ash' },
	{ id: 'darker', label: 'Darker' },
	{ id: 'onyx', label: 'Onyx' },
	{ id: 'light', label: 'Light' },
];

const HERO_PAYLOAD = componentsV2Message([
	container({
		accentColor: 0x22d3ee,
		components: [
			section({
				components: [
					textDisplay(
						'## SafetyGuard: Phishing Link Blocked\n**User:** <@100000000000000042> in <#100000000000000010>\n**Action:** Removed message + 1h timeout (`38 ms`)',
					),
				],
				accessory: thumbnail({
					media: { url: 'https://cordkit.github.io/cordkit/avatars/relay-bot.svg' },
					description: 'RelayBot avatar',
					size: ThumbnailSize.Small,
				}),
			}),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Incident diagnostics',
						description: 'Matched domain, OCR layer, and defanged excerpt',
						expanded: true,
						components: [
							textDisplay(
								'- **Domain:** `free-gift-example[.]invalid`\n- **Pipeline:** URL filter + OCR image scan\n```\nhxxps://free-gift-example[.]invalid/claim\n```',
							),
						],
					}),
					collapsibleItem({
						label: 'Audit trail',
						description: 'Moderator actions and escalation policy',
						components: [
							textDisplay(
								'Incident `SG-2026-0042` logged automatically. Expandable sections keep alerts compact until staff inspect details.',
							),
						],
					}),
				],
			}),
			actionRow([
				button({
					style: ButtonStyle.Primary,
					customId: 'hero_false_positive',
					label: 'Report False Positive',
				}),
				button({
					style: ButtonStyle.Secondary,
					customId: 'hero_undo',
					label: 'Undo Timeout',
				}),
				overflowMenu({
					groups: [
						overflowMenuGroup({
							label: 'Moderation',
							components: [
								menuActionItem({
									customId: 'hero_allowlist',
									label: 'Allowlist domain',
									description: 'Permit this domain in this server',
								}),
								menuActionItem({
									style: MenuActionItemStyle.Danger,
									customId: 'hero_ban',
									label: 'Ban user',
									description: 'Permanent ban and purge 24h messages',
								}),
							],
						}),
					],
				}),
			]),
		],
	}),
]);

const INSTALL_CMD = 'bun add @cordkit/core @cordkit/react';

export interface HeroShowcaseProps {
	baseUrl: string;
}

export function HeroShowcase({ baseUrl }: HeroShowcaseProps) {
	const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
	const [theme, setTheme] = useState<DiscordTheme>('dark');
	const [viewMode, setViewMode] = useState<'preview' | 'json'>('preview');
	const [copied, setCopied] = useState(false);
	const [tagAdopted, setTagAdopted] = useState(false);
	const [lastEvent, setLastEvent] = useState<string>(
		'Click any button, OverflowMenu, Collapsible, or the DEV tag.',
	);

	const cordkitTag: DiscordGuildTag = {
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
			{ emoji: '🧑‍💼', label: 'TypeScript' },
			{ emoji: '⚛️', label: 'React 19' },
			{ label: 'Components V2' },
		],
		ctaLabel: tagAdopted ? 'Tag Adopted' : 'Adopt Tag',
		ctaVariant: tagAdopted ? 'secondary' : 'success',
		onCtaClick: () => {
			setTagAdopted((prev) => !prev);
			setLastEvent('Toggled CordKit Developers server tag (DEV)');
		},
	};

	const botProfile: DiscordUserProfile = {
		displayName: 'RelayBot',
		username: 'relaybot',
		avatar: `${normalizedBase}logo.png`,
		bannerColor: '#1e3a8a',
		bot: true,
		verified: true,
		botBadgeLabel: 'APP',
		supportsCommands: true,
		guildTag: cordkitTag,
		status: 'online',
		bio: 'Example Discord app preview rendered live with @cordkit/react.',
		activity: {
			header: 'Watching',
			emoji: '🛡️',
			text: 'Components V2 payloads',
		},
		roles: [
			{ name: 'CordKit Demo', color: '#22d3ee' },
			{ name: 'APP', color: '#6366f1' },
		],
	};

	const handleCopyInstall = () => {
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(INSTALL_CMD);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1800);
		}
	};

	const handleInteraction = (event: ComponentInteractionEvent) => {
		setLastEvent(
			event.customId !== undefined
				? `Interaction: type=${event.component.type} custom_id="${event.customId}"`
				: `Interaction: type=${event.component.type}`,
		);
	};

	return (
		<section className="ck-hero">
			<div className="ck-hero-copy">
				<span className="ck-version-pill">
					<span aria-hidden="true" className="ck-version-dot" />
					<span>v{corePkg.version} - Discord Components V2 &amp; Modals V2</span>
				</span>

				<h1 className="ck-hero-title">Build Discord Components V2 in TypeScript &amp; React</h1>

				<p className="ck-hero-lead">
					CordKit pairs zero-dependency Discord Components V2 builders and runtime validators with
					an interactive React preview shell, Modals V2, and Next.js Server Component support.
				</p>

				<div className="ck-install-box">
					<code className="ck-install-code">
						<span aria-hidden="true" className="ck-install-prompt">
							$
						</span>
						{INSTALL_CMD}
					</code>
					<button className="ck-copy-btn" onClick={handleCopyInstall} type="button">
						{copied ? 'Copied' : 'Copy'}
					</button>
				</div>

				<div className="ck-hero-actions">
					<a className="ck-btn-primary" href={`${normalizedBase}getting-started/quick-start/`}>
						Read the Docs
					</a>
					<a className="ck-btn-secondary" href={`${normalizedBase}playground/`}>
						Open Playground
					</a>
				</div>

				<div className="ck-hero-meta">
					<div className="ck-meta-item">
						<strong>0 deps</strong>
						<span>@cordkit/core runtime</span>
					</div>
					<div className="ck-meta-item">
						<strong>5 themes</strong>
						<span>Discord-inspired themes</span>
					</div>
					<div className="ck-meta-item">
						<strong>RSC native</strong>
						<span>Unbundled client islands</span>
					</div>
				</div>
			</div>

			<div className="ck-stage">
				<div className="ck-stage-bar">
					<span className="ck-stage-title">Simulated @cordkit/react Preview</span>
					<div className="ck-stage-controls">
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
						<button
							className={viewMode === 'json' ? 'ck-pill-btn ck-pill-btn-active' : 'ck-pill-btn'}
							onClick={() => setViewMode((prev) => (prev === 'preview' ? 'json' : 'preview'))}
							type="button"
						>
							{viewMode === 'json' ? 'Preview' : 'JSON'}
						</button>
					</div>
				</div>

				{viewMode === 'preview' ? (
					<div className="ck-stage-body">
						<DiscordMessages theme={theme}>
							<DiscordMessage
								author="RelayBot"
								authorProfile={botProfile}
								avatar={`${normalizedBase}logo.png`}
								bot
								botBadgeLabel="APP"
								guildTag={cordkitTag}
								roleColor="#22d3ee"
								timestamp="Today at 14:30"
								verified
							>
								<DiscordComponents
									components={HERO_PAYLOAD.components}
									onInteraction={handleInteraction}
									onMentionClick={(event) =>
										setLastEvent(`Mention clicked: ${event.label} (${event.type})`)
									}
									resolveMention={({ type, id }) => {
										if (type === 'user' && id === '100000000000000042') {
											return {
												label: 'demo_user',
												profile: {
													displayName: 'demo_user',
													username: 'demo_user',
													status: 'offline',
													bio: 'Flagged sample account in the SafetyGuard preview.',
													roles: [{ name: 'Timed Out (1h)', color: '#ed4245' }],
												},
											};
										}
										if (type === 'channel' && id === '100000000000000010') {
											return { label: 'general', description: 'Main community channel' };
										}
										return undefined;
									}}
									theme={theme}
								/>
							</DiscordMessage>
						</DiscordMessages>
					</div>
				) : (
					<pre className="ck-stage-json">{JSON.stringify(HERO_PAYLOAD, null, 2)}</pre>
				)}

				<div className="ck-stage-log">
					<strong>Event</strong>
					<span>{lastEvent}</span>
				</div>
			</div>
		</section>
	);
}
