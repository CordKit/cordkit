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
import { PreviewToolbar } from './PreviewToolbar';
import { useInteractionToast } from './useInteractionToast';

const VIEWS = [
	{ id: 'preview', label: 'Preview' },
	{ id: 'json', label: 'JSON' },
] as const;

const HERO_PAYLOAD = componentsV2Message([
	container({
		accentColor: 0x22d3ee,
		components: [
			section({
				components: [
					textDisplay(
						'## Phishing link blocked\n**User:** <@100000000000000042> in <#100000000000000010>\n**Action:** Removed message + 1h timeout (`38 ms`)',
					),
				],
				accessory: thumbnail({
					media: { url: 'https://cordkit.github.io/avatars/relay-bot.svg' },
					description: 'RelayBot avatar',
					size: ThumbnailSize.Small,
				}),
			}),
			collapsible({
				items: [
					collapsibleItem({
						label: 'Incident diagnostics',
						description: 'Domain, image scan and blocked link',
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
					label: 'Report mistake',
				}),
				button({
					style: ButtonStyle.Secondary,
					customId: 'hero_undo',
					label: 'Undo timeout',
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
	const { notify, toast } = useInteractionToast();
	const [tagAdopted, setTagAdopted] = useState(false);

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
			notify('Toggled CordKit Developers server tag (DEV)');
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

	const handleCopyInstall = async () => {
		try {
			await navigator.clipboard.writeText(INSTALL_CMD);
			notify('Install command copied');
		} catch {
			notify('Copy failed. Select the command to copy it manually.');
		}
	};

	const handleInteraction = (event: ComponentInteractionEvent) => {
		notify(
			event.customId !== undefined
				? `Interaction: type=${event.component.type} custom_id="${event.customId}"`
				: `Interaction: type=${event.component.type}`,
		);
	};

	return (
		<section className="ck-hero">
			<div className="ck-hero-copy">
				<a className="ck-version-pill" href={`${normalizedBase}reference/changelog/`}>
					<span aria-hidden="true" className="ck-version-dot" />
					<span>v{corePkg.version} · Changelog</span>
				</a>

				<h1 className="ck-hero-title">Discord Components V2 for TypeScript &amp; React</h1>

				<p className="ck-hero-lead">
					Build and validate messages and modals, then preview them in React before sending them to
					Discord.
				</p>

				<div className="ck-install-box">
					<code className="ck-install-code">
						<span aria-hidden="true" className="ck-install-prompt">
							$
						</span>
						{INSTALL_CMD}
					</code>
					<button className="ck-copy-btn" onClick={handleCopyInstall} type="button">
						Copy
					</button>
				</div>

				<div className="ck-hero-actions">
					<a className="ck-btn-primary" href={`${normalizedBase}getting-started/quick-start/`}>
						Quick start
					</a>
					<a className="ck-btn-secondary" href={`${normalizedBase}playground/`}>
						Playground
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
				<PreviewToolbar
					label="View"
					onChange={setViewMode}
					onThemeChange={(next) => {
						setTheme(next);
						setViewMode('preview');
					}}
					options={VIEWS}
					theme={theme}
					value={viewMode}
				/>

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
										notify(`Mention clicked: ${event.label} (${event.type})`)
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

				<a className="ck-all-examples" href={`${normalizedBase}showcase/`}>
					Explore all examples
				</a>
				{toast}
			</div>
		</section>
	);
}
