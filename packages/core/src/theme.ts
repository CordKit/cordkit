export type ThemeName = 'dark' | 'ash' | 'darker' | 'onyx' | 'light';
export interface CustomTheme {
	extends: ThemeName;
	colors?: Partial<Record<'background' | 'primary' | 'text' | 'muted' | 'card' | 'link', string>>;
	typography?: { fontFamily?: string; fontSize?: number };
	spacing?: { messageGap?: number; padding?: number };
	radius?: number;
}
export type ThemeInput = ThemeName | CustomTheme;
const bases = {
	dark: ['#1a1a1e', '#dcddde', '#949ba4'],
	ash: ['#323339', '#dcddde', '#a3aab4'],
	darker: ['#121216', '#dcddde', '#949ba4'],
	onyx: ['#070709', '#dcddde', '#949ba4'],
	light: ['#ffffff', '#313338', '#5c5e66'],
} as const;
const colors = {
	background: 'surface',
	primary: 'brand',
	text: 'text',
	muted: 'text-muted',
	card: 'card-bg',
	link: 'link',
};
export function themeName(theme?: ThemeInput) {
	return typeof theme === 'string' ? theme : theme?.extends;
}
export function themeVariables(theme?: ThemeInput) {
	const out: Record<`--zdc-${string}`, string> = {};
	if (!theme || typeof theme === 'string') return out;
	if (typeof theme.extends !== 'string' || !Object.hasOwn(bases, theme.extends))
		throw new TypeError('Unknown base theme');
	for (const section of [theme.typography, theme.spacing, theme.colors])
		if (
			section !== undefined &&
			(!section || typeof section !== 'object' || Array.isArray(section))
		)
			throw new TypeError('Invalid theme options');
	for (const key of Object.keys(colors) as (keyof typeof colors)[]) {
		const color = theme.colors?.[key];
		if (color === undefined) continue;
		if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color))
			throw new TypeError(`Expected #RRGGBB for ${key}`);
		out[`--zdc-${colors[key]}`] = color;
	}
	const font = theme.typography?.fontFamily;
	if (font !== undefined) {
		if (typeof font !== 'string' || !/^[-\p{L}\d ,_]{1,120}$/u.test(font))
			throw new TypeError('Invalid font family');
		out['--zdc-font'] = font;
	}
	function px(key: string, n: number | undefined, min = 0) {
		if (n === undefined) return;
		if (!Number.isFinite(n) || n < min || n > 64) throw new RangeError(`Invalid dimension ${key}`);
		out[`--zdc-${key}`] = `${n}px`;
	}
	px('font-size', theme.typography?.fontSize, 10);
	px('message-gap', theme.spacing?.messageGap);
	px('padding', theme.spacing?.padding);
	px('radius', theme.radius);
	px('custom-radius', theme.radius);
	return out;
}
export function defineTheme(theme: CustomTheme): CustomTheme {
	if (!theme || typeof theme !== 'object') throw new TypeError('Expected a theme');
	themeVariables(theme);
	return theme;
}
function luminance(hex: string) {
	return [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
		const v = Number.parseInt(hex.slice(i * 2 + 1, i * 2 + 3), 16) / 255;
		return sum + w * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
	}, 0);
}
export function themeContrast(theme: CustomTheme) {
	const { colors: c } = defineTheme(theme);
	const [bg, text, muted] = bases[theme.extends];
	const a = luminance(c?.background ?? bg);
	const ratio = (color: string) => {
		const b = luminance(color);
		return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
	};
	return { text: ratio(c?.text ?? text), muted: ratio(c?.muted ?? muted) };
}
