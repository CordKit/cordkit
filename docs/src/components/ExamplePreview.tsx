import type { MessageComponent } from '@cordkit/core';
import { DiscordComponents, DiscordMessage, DiscordMessages } from '@cordkit/react';
import {
	createZombieBotProfile,
	docsAsset,
	resolveDocsAttachmentUrl,
	ZOMBIEBOT_AVATAR,
} from './docsAssets';
import { useInteractionToast } from './useInteractionToast';

const BOT_PROFILE = createZombieBotProfile();

interface ExamplePreviewProps {
	components: ReadonlyArray<MessageComponent>;
	attachments?: Readonly<Record<string, string>>;
}

export function ExamplePreview({ components, attachments }: ExamplePreviewProps) {
	const { notify, toast } = useInteractionToast();

	return (
		<div className="ck-stage">
			<div className="ck-stage-body">
				<DiscordMessages theme="dark">
					<DiscordMessage
						author="ZombieBot"
						authorProfile={BOT_PROFILE}
						avatar={ZOMBIEBOT_AVATAR}
						bot
						verified
					>
						<DiscordComponents
							components={components}
							onInteraction={(event) => {
								if (event.customId) notify(`custom_id="${event.customId}"`);
							}}
							resolveAttachmentUrl={(url) => {
								const mapped = attachments?.[url];
								if (mapped) return mapped.startsWith('/') ? docsAsset(mapped) : mapped;
								return resolveDocsAttachmentUrl(url);
							}}
							theme="dark"
						/>
					</DiscordMessage>
				</DiscordMessages>
			</div>
			{toast}
		</div>
	);
}
