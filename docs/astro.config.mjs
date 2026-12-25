import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

const site = process.env.SITE_URL || 'https://cordkit.github.io';
const rawBase = process.env.BASE_PATH || '/';
const base = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;

export default defineConfig({
	site,
	base,
	output: 'static',
	integrations: [
		starlight({
			title: 'CordKit',
			description:
				'Discord Components V2 toolkit for TypeScript & React. Type-safe builders, runtime validators, interactive previews, Modals V2, and RSC support.',
			logo: {
				src: './src/assets/logo.png',
				alt: 'CordKit logo',
			},
			favicon: '/favicon.png',
			head: [
				{
					tag: 'link',
					attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
				},
				{
					tag: 'link',
					attrs: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
				},
				{
					tag: 'link',
					attrs: {
						rel: 'stylesheet',
						href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap',
					},
				},
			],
			social: [
				{
					icon: 'github',
					label: 'GitHub',
					href: 'https://github.com/CordKit/cordkit',
				},
			],
			editLink: {
				baseUrl: 'https://github.com/CordKit/cordkit/edit/main/docs/',
			},
			customCss: ['@cordkit/react/styles.css', './src/styles/cordkit-theme.css'],
			sidebar: [
				{
					label: 'Getting Started',
					items: [
						{ label: 'Installation', slug: 'getting-started/installation' },
						{ label: 'Quick Start', slug: 'getting-started/quick-start' },
					],
				},
				{
					label: 'Core (@cordkit/core)',
					items: [
						{ label: 'Message Components V2', slug: 'core/components-v2' },
						{ label: 'Modals V2', slug: 'core/modals-v2' },
						{ label: 'Validation & Limits', slug: 'core/validation-limits' },
					],
				},
				{
					label: 'React (@cordkit/react)',
					items: [
						{ label: 'Overview & Themes', slug: 'react/overview' },
						{ label: 'Preview Shell & Interactions', slug: 'react/preview-shell' },
						{ label: 'SSR & Server Components', slug: 'react/ssr-rsc' },
					],
				},
				{
					label: 'Interactive',
					items: [
						{ label: 'Live Playground', slug: 'playground' },
						{ label: 'Component Showcase', slug: 'showcase' },
					],
				},
				{
					label: 'Reference',
					items: [{ label: 'Changelog', slug: 'reference/changelog' }],
				},
			],
		}),
		react(),
	],
});
