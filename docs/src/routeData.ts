import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import {
	assertValidComponentEmbed,
	componentEmbed,
	container,
	section,
	separator,
	textDisplay,
	thumbnail,
} from '@cordkit/core';

const SITE_URL = 'https://cordkit.github.io';
const LOGO_URL = `${SITE_URL}/logo.png`;
const REPO_URL = 'https://github.com/CordKit/cordkit';
const DEFAULT_DESCRIPTION =
	'Discord Components V2 toolkit for TypeScript & React. Type-safe builders, runtime validators, interactive previews, Modals V2, and RSC support.';

function truncate(text: string, maxLength: number): string {
	const clean = text.trim().replace(/\s+/g, ' ');
	if (clean.length <= maxLength) return clean;
	return `${clean.slice(0, maxLength - 3).trimEnd()}...`;
}

export const onRequest = defineRouteMiddleware((context) => {
	const { entry, head } = context.locals.starlightRoute;
	const title = truncate(entry.data.title || 'CordKit', 120);
	const description = truncate(entry.data.description || DEFAULT_DESCRIPTION, 320);

	const embed = componentEmbed(
		container({
			accentColor: 0x22d3ee,
			components: [
				section({
					components: [textDisplay(`-# CordKit\n## ${title}\n${description}`)],
					accessory: thumbnail({
						media: { url: LOGO_URL },
						description: 'CordKit logo',
					}),
				}),
				separator(),
				textDisplay(
					`-# [Docs](${SITE_URL}/) · [Studio](${SITE_URL}/studio/) · [Playground](${SITE_URL}/playground/) · [GitHub](${REPO_URL})`,
				),
			],
		}),
	);

	assertValidComponentEmbed(embed);

	const safeJson = JSON.stringify(embed).replaceAll('<', '\\u003c');

	head.push({
		tag: 'script',
		attrs: {
			id: 'discord:component-embed',
			type: 'application/json',
		},
		content: safeJson,
	});
});
