<script lang="ts">
import { container, textDisplay } from '@cordkit/core';
import '@cordkit/web/element';
import type { PreviewInteractionDetail } from '@cordkit/web';

const payload = [
	container({
		accentColor: 0x22d3ee,
		components: [textDisplay('## Svelte 5 + CordKit\nRendered inside Shadow DOM with zero React.')],
	}),
];

function onInteraction(event: CustomEvent<PreviewInteractionDetail>) {
	console.log('Interaction:', event.detail);
}
</script>

<cordkit-preview
	author="ZombieBot"
	{payload}
	theme="darker"
	oncordkit-interaction={onInteraction}
/>
