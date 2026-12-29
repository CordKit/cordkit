import type { DiscordGuildTag, DiscordUserProfile } from '@cordkit/react';

export const DOCS_BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');

export function docsAsset(relativePath: string): string {
	return `${DOCS_BASE}${relativePath.replace(/^\/+/, '')}`;
}

export const ZOMBIEBOT_AVATAR = docsAsset('avatars/zombie-bot.webp');
export const ZOMBIEBOT_BANNER = docsAsset('avatars/zombie-bot-banner.webp');
export const ZOMBIEBOT_MEDIA = 'attachment://zombie-bot.webp';

export const ZOMBIEBOT_BIO = [
	'ZombieBot is a next-generation Discord bot combining AI-powered security, advanced moderation and server management.',
	'',
	'🛡️ Z-Shield AI & AntiScam',
	'⚙️ Automod & Anti-Raid',
	'📊 Web Dashboard',
	'🔍 OCR, QR & Image Analysis',
	'🍯 Honeypot Trap Network',
	'',
	'Website: https://www.zombiebot.pl/',
	'GitHub: https://github.com/THEzombiePL',
].join('\n');

export function createZombieBotProfile(options?: {
	guildTag?: DiscordGuildTag;
	onActionClick?: () => void;
	onMessageSubmit?: (message: string) => void;
}): DiscordUserProfile {
	return {
		displayName: 'ZombieBot',
		username: 'zombiebot',
		tag: 'ZombieBot#2266',
		avatar: ZOMBIEBOT_AVATAR,
		bannerImage: ZOMBIEBOT_BANNER,
		bannerColor: '#0c1829',
		bot: true,
		verified: true,
		botBadgeLabel: 'APP',
		supportsCommands: true,
		status: 'online',
		bio: ZOMBIEBOT_BIO,
		memberSince: 'Jul 11, 2020',
		activity: {
			header: 'Watching',
			text: '/help',
		},
		actionLabel: '+ Add App',
		onActionClick:
			options?.onActionClick ??
			(() => {
				if (typeof window !== 'undefined') {
					window.open('https://www.zombiebot.pl/', '_blank', 'noopener,noreferrer');
				}
			}),
		...(options?.guildTag !== undefined && { guildTag: options.guildTag }),
		...(options?.onMessageSubmit !== undefined && {
			onMessageSubmit: options.onMessageSubmit,
			messagePlaceholder: 'Message @ZombieBot',
		}),
		roles: [
			{ name: 'Z-Shield AI', color: '#22d3ee' },
			{ name: 'APP', color: '#5865f2' },
		],
	};
}

const DOCS_ATTACHMENT_FILES: Readonly<Record<string, string>> = {
	'attachment://zombie-bot.webp': 'avatars/zombie-bot.webp',
	'attachment://alex.svg': 'avatars/alex.svg',
	'attachment://taylor.svg': 'avatars/taylor.svg',
	'attachment://sam.svg': 'avatars/sam.svg',
	'attachment://media-card.svg': 'avatars/media-card.svg',
};

export function resolveDocsAttachmentUrl(url: string, fallback?: string): string | undefined {
	const relative = DOCS_ATTACHMENT_FILES[url];
	if (relative) return docsAsset(relative);
	return fallback;
}
