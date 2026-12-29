// Starlight resolves these imports through Vite. Use the same component
// contracts in astro check as the default components in astro.config.mjs.
declare module 'virtual:starlight/user-config' {
	import type { StarlightConfig } from '@astrojs/starlight/types';

	const config: StarlightConfig;
	export default config;
}

declare module 'virtual:starlight/components/LanguageSelect' {
	export { default } from '@astrojs/starlight/components/LanguageSelect.astro';
}

declare module 'virtual:starlight/components/Search' {
	export { default } from '@astrojs/starlight/components/Search.astro';
}

declare module 'virtual:starlight/components/SiteTitle' {
	export { default } from '@astrojs/starlight/components/SiteTitle.astro';
}

declare module 'virtual:starlight/components/SocialIcons' {
	export { default } from '@astrojs/starlight/components/SocialIcons.astro';
}

declare module 'virtual:starlight/components/ThemeSelect' {
	export { default } from '@astrojs/starlight/components/ThemeSelect.astro';
}
