'use client';

import type { MessageComponent, ModalComponent } from '@cordkit/core';
import {
	type ComponentInteractionEvent,
	DiscordComponents,
	DiscordMessage,
	DiscordMessages,
	DiscordModal,
	DiscordModalComponents,
	type DiscordTheme,
} from '@cordkit/react';
import { useState } from 'react';

const THEMES: ReadonlyArray<{ id: DiscordTheme; label: string; bg: string; fg: string }> = [
	{ id: 'dark', label: 'Dark', bg: '#141418', fg: '#f2f3f5' },
	{ id: 'ash', label: 'Ash', bg: '#27282e', fg: '#f2f3f5' },
	{ id: 'darker', label: 'Darker', bg: '#0b0b0f', fg: '#f2f3f5' },
	{ id: 'onyx', label: 'Onyx', bg: '#030304', fg: '#f2f3f5' },
	{ id: 'light', label: 'Light', bg: '#eef0f4', fg: '#111214' },
];

export interface ClientPreviewProps {
	serverSerializedMessage: ReadonlyArray<MessageComponent>;
	serverSerializedModal: ReadonlyArray<ModalComponent>;
}

export function ClientPreview({
	serverSerializedMessage,
	serverSerializedModal,
}: ClientPreviewProps) {
	const [theme, setTheme] = useState<DiscordTheme>('dark');
	const [lastEvent, setLastEvent] = useState('Click any button, menu, or modal control below.');
	const activeTheme = THEMES.find((item) => item.id === theme) ?? THEMES[0];

	const handleInteraction = (event: ComponentInteractionEvent) => {
		setLastEvent(
			event.customId !== undefined
				? `Interaction: type=${event.component.type} custom_id="${event.customId}"`
				: `Interaction: type=${event.component.type}`,
		);
	};

	return (
		<div
			style={{
				background: activeTheme?.bg ?? '#141418',
				color: activeTheme?.fg ?? '#f2f3f5',
				minHeight: '100vh',
				padding: '32px 20px 64px',
			}}
		>
			<main style={{ display: 'grid', gap: 24, margin: '0 auto', maxWidth: 820 }}>
				<header
					style={{
						alignItems: 'center',
						display: 'flex',
						flexWrap: 'wrap',
						gap: 12,
						justifyContent: 'space-between',
					}}
				>
					<div>
						<h1 style={{ fontSize: 22, margin: 0 }}>CordKit - Next.js App Router RSC Starter</h1>
						<p style={{ margin: '4px 0 0', opacity: 0.72 }}>
							Payloads below were serialized in a Server Component (<code>app/page.tsx</code>) and
							rendered interactively on the client.
						</p>
					</div>
					<div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
						{THEMES.map((item) => (
							<button
								key={item.id}
								onClick={() => setTheme(item.id)}
								style={{
									background: theme === item.id ? '#5865f2' : 'rgba(151,151,159,0.16)',
									border: '1px solid rgba(151,151,159,0.28)',
									borderRadius: 8,
									color: theme === item.id ? '#fff' : 'inherit',
									cursor: 'pointer',
									fontWeight: 600,
									padding: '6px 12px',
								}}
								type="button"
							>
								{item.label}
							</button>
						))}
					</div>
				</header>

				<DiscordMessages theme={theme}>
					<DiscordMessage
						author="ZombieBot"
						avatar="/zombie-bot.webp"
						bot
						timestamp="Today at 12:00"
						verified
					>
						<DiscordComponents
							components={serverSerializedMessage}
							onInteraction={handleInteraction}
							resolveAttachmentUrl={(url) =>
								url === 'attachment://zombie-bot.webp' ? '/zombie-bot.webp' : undefined
							}
							theme={theme}
						/>
					</DiscordMessage>
				</DiscordMessages>

				<DiscordModal
					appIcon="/zombie-bot.webp"
					appName="ZombieBot"
					onCancel={() => setLastEvent('Modal cancelled')}
					onClose={() => setLastEvent('Modal closed')}
					onSubmit={() => setLastEvent('Modal submitted')}
					theme={theme}
					title="Server-Serialized Modal V2"
				>
					<DiscordModalComponents components={serverSerializedModal} theme={theme} />
				</DiscordModal>

				<div style={{ fontFamily: 'monospace', fontSize: 13, opacity: 0.8 }}>{lastEvent}</div>
			</main>
		</div>
	);
}
