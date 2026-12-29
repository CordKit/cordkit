import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import svelte from '@astrojs/svelte';
import vue from '@astrojs/vue';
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
					tag: 'script',
					content:
						"if(location.pathname==='/cordkit'||location.pathname.startsWith('/cordkit/')){location.replace((location.pathname.replace(/^\\/cordkit(?=\\/|$)/,'')||'/')+location.search+location.hash);}",
				},
			],
			components: {
				Header: './src/components/Header.astro',
				Footer: './src/components/Footer.astro',
			},
			routeMiddleware: './src/routeData.ts',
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
			customCss: [
				'@fontsource/plus-jakarta-sans/400.css',
				'@fontsource/plus-jakarta-sans/500.css',
				'@fontsource/plus-jakarta-sans/600.css',
				'@fontsource/plus-jakarta-sans/700.css',
				'@fontsource/space-grotesk/500.css',
				'@fontsource/space-grotesk/600.css',
				'@fontsource/space-grotesk/700.css',
				'@fontsource/jetbrains-mono/400.css',
				'@fontsource/jetbrains-mono/500.css',
				'@fontsource/jetbrains-mono/600.css',
				'@cordkit/react/styles.css',
				'./src/styles/cordkit-theme.css',
			],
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
						{ label: 'Buttons & Menus', slug: 'core/controls' },
						{ label: 'Media & Files', slug: 'core/media' },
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
					label: 'Web',
					items: [{ label: 'Web Component and editor', slug: 'web' }],
				},
				{
					label: 'Transcripts',
					items: [{ label: 'HTML archives and demo', slug: 'transcripts' }],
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
		svelte(),
		vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'cordkit-preview' } } }),
	],
});
