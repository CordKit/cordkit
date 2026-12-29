import { describe, expect, it } from 'bun:test';
import {
	ButtonStyle,
	ComponentType,
	MenuActionItemStyle,
	type MessageComponent,
	TextInputStyle,
	ThumbnailSize,
} from '@cordkit/core';
import {
	ActionRow,
	Button,
	Checkbox,
	Collapsible,
	CollapsibleItem,
	ColorPicker,
	Container,
	DiscordCommand,
	DiscordComponents,
	DiscordDateDivider,
	DiscordEmbed,
	DiscordEmbedDescription,
	DiscordForwardedMessage,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	DiscordPoll,
	DiscordReply,
	DiscordSystemMessage,
	DiscordThreadCard,
	DiscordVoiceMessage,
	Label,
	MenuActionItem,
	normalizeAudioUrl,
	OverflowMenu,
	OverflowMenuGroup,
	RadioGroup,
	renderToComponents,
	renderToModalComponents,
	Section,
	Separator,
	TextDisplay,
	TextInput,
	Thumbnail,
} from '@cordkit/react';
import { DiscordStaticMarkupProvider } from '@cordkit/react/static';
import { renderToStaticMarkup } from 'react-dom/server';

describe('React V2 serialization and SSR rendering', () => {
	it('serializes Collapsible, OverflowMenu, and Thumbnail#size via renderToComponents', () => {
		const tree = (
			<Container accentColor={0x5865f2}>
				<Section
					accessory={
						<Thumbnail
							description="Server icon"
							media={{ url: 'https://cdn.discordapp.com/embed/avatars/0.png' }}
							size={ThumbnailSize.Small}
							spoiler
						/>
					}
				>
					<TextDisplay>## Welcome to ZombieBot</TextDisplay>
				</Section>
				<Separator />
				<Collapsible>
					<CollapsibleItem description="Click to expand" expanded label="Quick FAQ">
						<TextDisplay>Use `/help` to see all commands.</TextDisplay>
					</CollapsibleItem>
				</Collapsible>
				<ActionRow>
					<Button customId="confirm_btn" style={ButtonStyle.Primary}>
						Confirm
					</Button>
					<OverflowMenu defaultOpen>
						<OverflowMenuGroup label="More">
							<MenuActionItem customId="edit_item" label="Edit" />
							<MenuActionItem
								customId="delete_item"
								label="Delete"
								style={MenuActionItemStyle.Danger}
							/>
							<MenuActionItem
								label="Docs"
								style={MenuActionItemStyle.Link}
								url="discord://-/channels/1/2"
							/>
						</OverflowMenuGroup>
					</OverflowMenu>
				</ActionRow>
			</Container>
		);

		const components = renderToComponents(tree);
		expect(components).toHaveLength(1);
		const root = components[0];
		expect(root?.type).toBe(ComponentType.Container);

		const html = renderToStaticMarkup(
			<DiscordMessages theme="darker">
				<DiscordMessage author="ZombieBot" bot timestamp="Today at 12:00" verified>
					{tree}
					<DiscordComponents components={components} />
				</DiscordMessage>
			</DiscordMessages>,
		);

		expect(html).toContain('data-theme="darker"');
		expect(html).toContain('zdc-thumbnail-size-4');
		expect(html).toContain('zdc-collapsible-item');
		expect(html).toContain('Quick FAQ');
		expect(html).toContain('zdc-overflow-menu');
		expect(html).toContain('zdc-overflow-item-danger');
		expect(html).toContain('discord://-/channels/1/2');
		expect(html).toContain('SPOILER');
	});

	it('serializes and renders modal components including interactive ColorPicker', () => {
		const modalTree = (
			<>
				<TextDisplay>Configure your custom panel below.</TextDisplay>
				<Label description="Left accent stripe" label="Accent Color">
					<ColorPicker customId="accent_color" default={0x57f287} required={false} />
				</Label>
				<Label label="Panel Title">
					<TextInput customId="panel_title" placeholder="Rules" style={TextInputStyle.Short} />
				</Label>
				<Label label="Visibility">
					<RadioGroup
						customId="visibility"
						options={[
							{ label: 'Public', value: 'public', default: true },
							{ label: 'Staff only', value: 'staff' },
						]}
					/>
				</Label>
				<Label label="Pin message">
					<Checkbox customId="pin_msg" default />
				</Label>
			</>
		);

		const modalComponents = renderToModalComponents(modalTree);
		expect(modalComponents).toHaveLength(5);

		const html = renderToStaticMarkup(
			<DiscordModal theme="light" title="Create Panel">
				<DiscordModalComponents components={modalComponents} />
			</DiscordModal>,
		);

		expect(html).toContain('Create Panel');
		expect(html).toContain('zdc-color-picker');
		expect(html).toContain('#57F287');
		expect(html).toContain('zdc-color-picker-chevron');
		expect(html).toContain('Clear');
		expect(html).toContain('zdc-label-inline-checkbox');
	});

	it('renders fallback for malformed modal Label/ColorPicker payloads at runtime', () => {
		const invalidModalComponents = [
			{
				type: ComponentType.Label,
				label: 'Bad Color',
				component: {
					type: ComponentType.ColorPicker,
					custom_id: 'bad_picker',
					default: 0x1000000,
				},
			},
		] as unknown as Parameters<typeof DiscordModalComponents>[0]['components'];

		const html = renderToStaticMarkup(
			<DiscordModalComponents components={invalidModalComponents} />,
		);

		expect(html).toContain('zdc-unknown-component');
		expect(html).toContain('components[0].component.default');
	});

	it('renders preview shell extras (ephemeral, user popout trigger, poll, forwarded, system, thread, voice)', () => {
		const html = renderToStaticMarkup(
			<DiscordMessages theme="light">
				<DiscordDateDivider>23 grudnia 2026</DiscordDateDivider>
				<DiscordSystemMessage author="Alex" authorProfile={{ username: 'alex_dev' }} type="boost">
					boosted the server!
				</DiscordSystemMessage>
				<DiscordMessage
					author="ZombieBot"
					authorProfile={{
						username: 'zombiebot',
						guildTag: { icon: '⚡', label: 'DEV' },
						bio: 'Security bot',
						roles: [{ name: 'Bot', color: '#5865f2' }],
					}}
					bot
					botBadgeLabel="APP"
					ephemeral
					ephemeralDismissLabel="Dismiss"
					roleColor="#3498db"
					verified
				>
					<DiscordCommand
						author="Alex"
						command="giveaway start"
						commandDetails="/giveaway start prize: Starter Pack"
						guildTag={{ icon: '⚡', label: 'DEV' }}
						usedLabel="used"
					/>
					<DiscordForwardedMessage originChannel="#announcements">
						Forwarded content
					</DiscordForwardedMessage>
					<DiscordPoll
						answers={[
							{ text: 'Yes', votes: 3, selected: true },
							{ text: 'No', votes: 1 },
						]}
						question="Ship v0.4?"
					/>
					<DiscordThreadCard messageCount="5 messages" name="Release thread" />
					<DiscordVoiceMessage duration="0:12" />
					<DiscordEmbed
						authorName="ZombieBot Docs"
						authorUrl="https://example.com"
						embedTitle="Legacy Embed"
						url="https://example.com/docs"
					>
						<DiscordEmbedDescription>Embed body</DiscordEmbedDescription>
					</DiscordEmbed>
				</DiscordMessage>
			</DiscordMessages>,
		);

		expect(html).toContain('zdc-date-divider');
		expect(html).toContain('zdc-system-boost');
		expect(html).toContain('zdc-system-author');
		expect(html).toContain('zdc-avatar-trigger');
		expect(html).toContain('zdc-author-trigger');
		expect(html).toContain('zdc-guild-tag');
		expect(html).toContain('DEV');
		expect(html).toContain('zdc-command-tooltip');
		expect(html).toContain('/giveaway start prize: Starter Pack');
		expect(html).toContain('APP');
		expect(html).toContain('zdc-message-ephemeral');
		expect(html).toContain('zdc-forwarded');
		expect(html).toContain('zdc-poll');
		expect(html).toContain('zdc-thread-card');
		expect(html).toContain('zdc-voice-message');
		expect(html).toContain('href="https://example.com/"');
		expect(html).toContain('href="https://example.com/docs"');
	});

	it('renders extended Discord Markdown (timestamps, mentions, custom emoji, spoilers, >>>)', () => {
		const markdown = [
			'Hello <@123456> in <#999> with <:wave:424242> at <t:1700000000:R> ||secret||',
			'>>> Multi-line quote',
			'second quoted line',
		].join('\n');

		const html = renderToStaticMarkup(
			<TextDisplay
				content={markdown}
				resolveMention={({ type, id }) =>
					type === 'user' && id === '123456'
						? { label: 'demo_user' }
						: type === 'channel' && id === '999'
							? { label: 'general', description: 'Main channel' }
							: undefined
				}
			/>,
		);
		expect(html).toContain('zdc-mention-interactive');
		expect(html).toContain('@demo_user');
		expect(html).toContain('#general');
		expect(html).toContain('cdn.discordapp.com/emojis/424242.webp');
		expect(html).toContain('zdc-time');
		expect(html).toContain('zdc-inline-spoiler-box');
		expect(html).toContain('zdc-md-blockquote');
	});

	it('renders interactive server tags, playable voice messages, and jumpable replies with message IDs', () => {
		expect(normalizeAudioUrl('https://cdn.discordapp.com/voice.ogg')).toBe(
			'https://cdn.discordapp.com/voice.ogg',
		);
		expect(normalizeAudioUrl('blob:https://example.com/clip-1')).toBe(
			'blob:https://example.com/clip-1',
		);
		expect(normalizeAudioUrl('data:audio/wav;base64,UklGRg==')).toBe(
			'data:audio/wav;base64,UklGRg==',
		);
		expect(normalizeAudioUrl('javascript:alert(1)')).toBeUndefined();
		expect(normalizeAudioUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();

		const html = renderToStaticMarkup(
			<DiscordMessages theme="dark">
				<DiscordMessage
					author="Taylor"
					guildTag={{
						icon: '🍃',
						label: 'NODE',
						serverName: 'Node.js',
						verified: true,
						onlineCount: 2244,
						memberCount: 25018,
						established: 'Est. Mar 2018',
						traits: [{ emoji: '👨‍💻', label: 'Developers' }],
						ctaLabel: 'Adopt Tag',
					}}
					highlighted="mention"
					messageId="msg-source-1"
				>
					Hello from Node.js!
				</DiscordMessage>
				<DiscordMessage author="Alex" highlighted="jump" messageId="msg-reply-2">
					<DiscordReply author="Taylor" targetMessageId="msg-source-1">
						Hello from Node.js!
					</DiscordReply>
					<DiscordVoiceMessage
						duration="0:14"
						src="https://cdn.discordapp.com/attachments/1/2/voice.ogg"
					/>
				</DiscordMessage>
				<DiscordMessage author="Bot">
					<DiscordReply deleted />
					Follow-up after deleted message.
					<DiscordThreadCard defaultOpen messageCount="1 message" name="Follow-up Thread">
						<DiscordMessage author="Alex">Inside thread message!</DiscordMessage>
					</DiscordThreadCard>
				</DiscordMessage>
			</DiscordMessages>,
		);

		expect(html).toContain('zdc-guild-tag-interactive');
		expect(html).toContain('Node.js server tag');
		expect(html).toContain('data-zdc-message-id="msg-source-1"');
		expect(html).toContain('zdc-message-mentioned');
		expect(html).toContain('zdc-message-highlighted');
		expect(html).toContain('zdc-message-reply-slot');
		expect(html).toContain('zdc-reply-jump');
		expect(html).toContain('zdc-reply-deleted');
		expect(html).toContain('Original message was deleted');
		expect(html).toContain('zdc-thread-card-interactive');
		expect(html).toContain('zdc-thread-panel');
		expect(html).toContain('Inside thread message!');
		expect(html).toContain('zdc-voice-speed');
		expect(html).toContain('zdc-voice-mute');
		expect(html).toContain('role="slider"');
		expect(html).toContain('<audio');
	});
	it('keeps closed panels only inside DiscordStaticMarkupProvider', () => {
		const content = (
			<DiscordMessages>
				<DiscordMessage author="Maya">
					<DiscordThreadCard name="Follow-up">
						<DiscordMessage author="Alex">The issue is resolved.</DiscordMessage>
					</DiscordThreadCard>
					<OverflowMenu>
						<OverflowMenuGroup label="Actions">
							<MenuActionItem customId="edit" label="Edit item" />
						</OverflowMenuGroup>
					</OverflowMenu>
				</DiscordMessage>
			</DiscordMessages>
		);
		const standard = renderToStaticMarkup(content);
		const exported = renderToStaticMarkup(
			<DiscordStaticMarkupProvider>{content}</DiscordStaticMarkupProvider>,
		);
		expect(standard).not.toContain('The issue is resolved.');
		expect(standard).not.toContain('Edit item');
		expect(exported).toContain('The issue is resolved.');
		expect(exported).toMatch(/<section[^>]*class="zdc-thread-panel"[^>]*hidden/);
		expect(exported).toContain('data-archive-popover="menu-end"');
		expect(exported).toContain('Edit item');
		expect(exported).not.toContain('<script');
	});
});
it('renders CDN-backed file components inside collapsibles returned by Discord', () => {
	const data = [
		{
			type: ComponentType.Collapsible,
			items: [
				{
					label: 'History',
					description: null,
					components: [
						{
							type: ComponentType.File,
							file: { url: 'https://cdn.discordapp.com/attachments/1/2/report.txt' },
						},
					],
				},
			],
		},
	];
	const html = renderToStaticMarkup(
		<DiscordComponents components={data as unknown as readonly MessageComponent[]} />,
	);
	expect(html).toContain('class="zdc-collapsible-item"');
	expect(html).toContain('href="https://cdn.discordapp.com/attachments/1/2/report.txt"');
	expect(html).not.toContain('Unsupported component');
});
