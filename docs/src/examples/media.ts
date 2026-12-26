import {
	assertValidMessageComponents,
	componentsV2Message,
	file,
	mediaGallery,
	textDisplay,
} from '@cordkit/core';

export const artwork = componentsV2Message([
	textDisplay('## Avatar pack\nReveal the guest artist’s design.'),
	mediaGallery({
		items: [
			{
				media: { url: 'https://cordkit.github.io/avatars/alex.svg' },
				description: 'Alex’s avatar',
			},
			{
				media: { url: 'https://cordkit.github.io/avatars/taylor.svg' },
				description: 'Taylor’s guest design',
				spoiler: true,
			},
		],
	}),
	file({
		file: { url: 'attachment://alex.svg' },
		name: 'alex.svg',
	}),
]);

assertValidMessageComponents(artwork.components);
