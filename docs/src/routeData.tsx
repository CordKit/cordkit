import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import {
	Container,
	renderFirstPaint,
	Section,
	Separator,
	TextDisplay,
	Thumbnail,
} from '@dressed/react';

export const onRequest = defineRouteMiddleware((context) => {
	const { entry, head } = context.locals.starlightRoute;

	head.push({
		tag: 'script',
		attrs: {
			id: 'discord:component-embed',
			type: 'application/json',
		},
		content: JSON.stringify({
			component: renderFirstPaint<[typeof Container]>(
				<Container>
					<Section
						accessory={
							<Thumbnail media="https://raw.githubusercontent.com/CordKit/cordkit/refs/heads/main/assets/logo-256.png" />
						}
					>
						-# CordKit
						<TextDisplay>## {entry.data.title}</TextDisplay>
						{entry.data.description}
					</Section>
					<Separator />
					-# [Docs](https://cordkit.github.io) ・ [GitHub](https://github.com/CordKit/cordkit)
				</Container>,
			)[0],
		}),
	});
});
