<script setup lang="ts">
import { container, textDisplay } from '@cordkit/core';
import '@cordkit/web/element';
import type { PreviewInteractionDetail } from '@cordkit/web';

const payload = [
	container({
		accentColor: 0x22d3ee,
		components: [textDisplay('## Vue 3 + CordKit\nRendered inside Shadow DOM with zero React.')],
	}),
];

function handleInteraction(event: CustomEvent<PreviewInteractionDetail>) {
	console.log('Interaction:', event.detail);
}
</script>

<template>
	<cordkit-preview
		author="ZombieBot"
		:payload="payload"
		theme="darker"
		@cordkit-interaction="handleInteraction"
	/>
</template>
