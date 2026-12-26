import type { MessageComponent } from '@cordkit/core';
import { DiscordComponents, DiscordMessage, DiscordMessages } from '@cordkit/react';
import { useInteractionToast } from './useInteractionToast';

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
						author="RelayBot"
						avatar="https://cordkit.github.io/avatars/relay-bot.svg"
						bot
					>
						<DiscordComponents
							components={components}
							onInteraction={(event) => {
								if (event.customId) notify(`custom_id="${event.customId}"`);
							}}
							resolveAttachmentUrl={(url) => attachments?.[url]}
							theme="dark"
						/>
					</DiscordMessage>
				</DiscordMessages>
			</div>
			{toast}
		</div>
	);
}
