import {
	actionRow,
	assertValidMessageComponents,
	ButtonStyle,
	button,
	componentsV2Message,
	stringSelect,
	textDisplay,
} from '@cordkit/core';

export const notifications = componentsV2Message([
	textDisplay('## Notifications\nWhich updates do you want to receive?'),
	actionRow([
		stringSelect({
			customId: 'topics',
			placeholder: 'Choose topics',
			minValues: 0,
			maxValues: 3,
			options: [
				{ label: 'Releases', value: 'release', default: true },
				{ label: 'Events', value: 'event' },
				{ label: 'Maintenance', value: 'maintenance' },
			],
		}),
	]),
	actionRow([
		button({ style: ButtonStyle.Primary, customId: 'save', label: 'Save' }),
		button({ style: ButtonStyle.Secondary, customId: 'reset', label: 'Reset' }),
	]),
]);

assertValidMessageComponents(notifications.components);
