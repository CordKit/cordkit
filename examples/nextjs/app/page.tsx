import { ButtonStyle, MenuActionItemStyle, TextInputStyle, ThumbnailSize } from '@cordkit/core';
import {
	ActionRow,
	Button,
	Checkbox,
	Collapsible,
	CollapsibleItem,
	ColorPicker,
	Container,
	Label,
	MenuActionItem,
	OverflowMenu,
	OverflowMenuGroup,
	renderToComponents,
	renderToModalComponents,
	Section,
	Separator,
	TextDisplay,
	TextInput,
	Thumbnail,
} from '@cordkit/react';
import { ClientPreview } from './ClientPreview';

export default function Page() {
	// Serialized directly inside a Next.js Server Component (RSC)
	const authored = (
		<Container accentColor={0x57f287}>
			<Section
				accessory={
					<Thumbnail
						description="Medium thumbnail preview"
						media={{ url: 'https://cordkit.github.io/cordkit/avatars/media-card.svg' }}
						size={ThumbnailSize.Medium}
					/>
				}
			>
				<TextDisplay>## Ephemeral + SSR JSX Authoring</TextDisplay>
				<TextDisplay>
					This payload was serialized on the server using `renderToComponents()`.
				</TextDisplay>
			</Section>
			<Separator />
			<Collapsible>
				<CollapsibleItem description="Click to toggle" expanded label="RSC Diagnostics">
					<TextDisplay>
						JSX-to-JSON serialization works directly inside Next.js Server Components with zero `use
						client` boundary needed on the main entry point.
					</TextDisplay>
				</CollapsibleItem>
			</Collapsible>
			<ActionRow>
				<Button customId="rsc-confirm" style={ButtonStyle.Success}>
					Looks good
				</Button>
				<OverflowMenu triggerLabel="More options">
					<OverflowMenuGroup label="Diagnostics">
						<MenuActionItem customId="rsc-copy" label="Copy JSON" />
						<MenuActionItem customId="rsc-reset" label="Reset" style={MenuActionItemStyle.Danger} />
					</OverflowMenuGroup>
				</OverflowMenu>
			</ActionRow>
		</Container>
	);

	const modalTree = (
		<>
			<TextDisplay>Modal serialized on the server (`renderToModalComponents`).</TextDisplay>
			<Label description="Left accent stripe color" label="Accent color">
				<ColorPicker customId="rsc_modal_accent" default={0x57f287} required={false} />
			</Label>
			<Label label="Panel title">
				<TextInput
					customId="rsc_modal_title"
					placeholder="New panel"
					style={TextInputStyle.Short}
				/>
			</Label>
			<Label description="Keep this message pinned in the channel" label="Pin message">
				<Checkbox customId="rsc_modal_pin" default />
			</Label>
		</>
	);

	const serverSerializedMessage = renderToComponents(authored);
	const serverSerializedModal = renderToModalComponents(modalTree);

	return (
		<ClientPreview
			serverSerializedMessage={serverSerializedMessage}
			serverSerializedModal={serverSerializedModal}
		/>
	);
}
