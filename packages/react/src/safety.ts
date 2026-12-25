const ABSOLUTE_SCHEME = /^[a-z][a-z\d+.-]*:/iu;

function containsControlCharacter(value: string): boolean {
	for (const character of value) {
		const code = character.charCodeAt(0);
		if (code <= 0x1f || code === 0x7f) return true;
	}
	return false;
}

function normalizeUrl(
	value: string,
	options: { allowAttachment: boolean; allowDiscord: boolean },
): string | undefined {
	const candidate = value.trim();
	if (candidate.length === 0 || containsControlCharacter(candidate)) return undefined;
	if (options.allowAttachment && candidate.startsWith('attachment://')) return candidate;
	if (!ABSOLUTE_SCHEME.test(candidate)) return candidate;
	try {
		const url = new URL(candidate);
		if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
		if (options.allowDiscord && url.protocol === 'discord:') return url.href;
		return undefined;
	} catch {
		return undefined;
	}
}

export function normalizeLinkUrl(value: string | undefined): string | undefined {
	return value === undefined
		? undefined
		: normalizeUrl(value, { allowAttachment: false, allowDiscord: true });
}

export function normalizeMediaUrl(value: string | undefined): string | undefined {
	return value === undefined
		? undefined
		: normalizeUrl(value, { allowAttachment: true, allowDiscord: false });
}

export function normalizeAudioUrl(value: string | undefined): string | undefined {
	if (value === undefined) return undefined;
	const candidate = value.trim();
	if (candidate.length === 0 || containsControlCharacter(candidate)) return undefined;
	if (!ABSOLUTE_SCHEME.test(candidate)) return candidate;
	if (/^data:audio\//iu.test(candidate)) return candidate;
	try {
		const url = new URL(candidate);
		if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'blob:') {
			return url.href;
		}
		return undefined;
	} catch {
		return undefined;
	}
}

export function normalizeColor(value: number | string | undefined): string | undefined {
	if (typeof value === 'number') {
		if (!Number.isInteger(value) || value < 0 || value > 0xffffff) return undefined;
		return `#${value.toString(16).padStart(6, '0')}`;
	}
	if (typeof value !== 'string') return undefined;
	const candidate = value.trim();
	if (/^#[\da-f]{3}$/iu.test(candidate) || /^#[\da-f]{6}$/iu.test(candidate)) return candidate;
	return undefined;
}

export function formatHexColor(value: number): string {
	const clamped = Math.max(0, Math.min(0xffffff, Math.trunc(value)));
	return `#${clamped.toString(16).padStart(6, '0')}`;
}

export type TimestampValue = string | number | Date;

export interface TimestampFormatOptions {
	locale?: string;
	timeZone?: string;
	dateStyle?: 'full' | 'long' | 'medium' | 'short';
	timeStyle?: 'full' | 'long' | 'medium' | 'short';
}

export function formatTimestamp(
	value: TimestampValue,
	options: TimestampFormatOptions = {},
): string {
	if (typeof value === 'string') return value;
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	try {
		return new Intl.DateTimeFormat(options.locale ?? 'en-US', {
			timeZone: options.timeZone ?? 'UTC',
			dateStyle: options.dateStyle ?? 'short',
			timeStyle: options.timeStyle ?? 'short',
		}).format(date);
	} catch {
		try {
			return new Intl.DateTimeFormat('en-US', {
				timeZone: 'UTC',
				dateStyle: 'short',
				timeStyle: 'short',
			}).format(date);
		} catch {
			return date.toISOString();
		}
	}
}
