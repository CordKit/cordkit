import type { ReactNode } from 'react';
import {
	type DiscordUserProfile,
	MentionPopoverTrigger,
	UserPopoutTrigger,
} from './client-controls';
import { normalizeColor, normalizeLinkUrl } from './safety';

export type DiscordMentionType = 'user' | 'channel' | 'role' | 'everyone' | 'here';

export interface ResolvedMention {
	label?: string;
	color?: string;
	profile?: DiscordUserProfile;
	url?: string;
	description?: string;
}

export interface MentionClickEvent {
	type: DiscordMentionType;
	id: string | undefined;
	label: string;
}

export type MentionResolver = (mention: {
	type: DiscordMentionType;
	id: string;
}) => ResolvedMention | undefined;

export interface RenderMarkdownOptions {
	locale?: string;
	timeZone?: string;
	referenceTime?: Date;

	resolveMention?: MentionResolver;
	onMentionClick?: (event: MentionClickEvent) => void;
}

function formatDiscordUnixTimestamp(
	unixSeconds: number,
	style: string | undefined,
	options?: RenderMarkdownOptions,
) {
	const millis = unixSeconds * 1000;
	if (!Number.isFinite(new Date(millis).getTime())) return '';
	const locale = options?.locale ?? 'en-US';
	const timeZone = options?.timeZone ?? 'UTC';
	if (style === 'R' && options?.referenceTime) {
		const seconds = (millis - options.referenceTime.getTime()) / 1000;
		const units = [
			['year', 31536000],
			['month', 2592000],
			['day', 86400],
			['hour', 3600],
			['minute', 60],
			['second', 1],
		] as const;
		for (const [unit, size] of units) {
			if (Math.abs(seconds) >= size || unit === 'second')
				return new Intl.RelativeTimeFormat(locale).format(Math.round(seconds / size), unit);
		}
	}
	const formats: Record<string, Intl.DateTimeFormatOptions> = {
		t: { timeStyle: 'short' },
		T: { timeStyle: 'medium' },
		d: { dateStyle: 'short' },
		D: { dateStyle: 'long' },
		F: { dateStyle: 'full', timeStyle: 'short' },
		s: { dateStyle: 'short', timeStyle: 'short' },
		S: { dateStyle: 'short', timeStyle: 'medium' },
	};
	return new Intl.DateTimeFormat(locale, {
		timeZone,
		...(formats[style ?? 'f'] ?? { dateStyle: 'long', timeStyle: 'short' }),
	}).format(millis);
}

/**
 * Safe, Discord-flavoured Markdown renderer for Text Display components.
 * It returns React nodes and never injects HTML supplied by a message.
 */
function renderInline(
	text: string,
	options?: RenderMarkdownOptions,
	insideLink = false,
): ReactNode {
	const parts: ReactNode[] = [];
	let remaining = text;
	let key = 0;

	while (remaining.length > 0) {
		const codeMatch = /^`([^`]+)`/.exec(remaining);
		if (codeMatch) {
			parts.push(
				<code className="zdc-md-code" key={key++}>
					{codeMatch[1]}
				</code>,
			);
			remaining = remaining.slice(codeMatch[0].length);
			continue;
		}

		const bareLink = !insideLink && /^<?https?:\/\/[^\s<>]+>?/i.exec(remaining);
		if (bareLink) {
			const raw = bareLink[0];
			const wrapped = raw.startsWith('<') && raw.endsWith('>');
			let label = wrapped ? raw.slice(1, -1) : raw.replace(/[.,!?;:>]+$/u, '');
			if (label.endsWith(')') && !label.includes('(')) label = label.slice(0, -1);
			const href = /^https?:\/\//i.test(label) ? normalizeLinkUrl(label) : undefined;
			if (href) {
				parts.push(
					<a href={href} key={key++} rel="noreferrer noopener" target="_blank">
						{label}
					</a>,
				);
				remaining = remaining.slice(wrapped ? raw.length : label.length);
				continue;
			}
		}
		const linkMatch =
			!insideLink && /^\[([^\]]+)]\(((?:https?|discord):\/\/[^\s)]+)\)/.exec(remaining);
		if (linkMatch) {
			const href = normalizeLinkUrl(linkMatch[2]);
			parts.push(
				href === undefined ? (
					<span key={key++}>{linkMatch[1]}</span>
				) : (
					<a href={href} key={key++} rel="noreferrer noopener" target="_blank">
						{renderInline(linkMatch[1] ?? '', options, true)}
					</a>
				),
			);
			remaining = remaining.slice(linkMatch[0].length);
			continue;
		}

		const emojiMatch = /^<(a?):([a-zA-Z0-9_]{1,32}):(\d{1,20})>/.exec(remaining);
		if (emojiMatch) {
			const animated = emojiMatch[1] === 'a';
			const name = emojiMatch[2] ?? 'emoji';
			const id = emojiMatch[3] ?? '';
			const ext = animated ? 'gif' : 'webp';
			parts.push(
				<img
					alt={`:${name}:`}
					className={animated ? 'zdc-custom-emoji zdc-custom-emoji-animated' : 'zdc-custom-emoji'}
					key={key++}
					src={`https://cdn.discordapp.com/emojis/${id}.${ext}?size=48&quality=lossless`}
				/>,
			);
			remaining = remaining.slice(emojiMatch[0].length);
			continue;
		}

		const timestampMatch = /^<t:(-?\d{1,13})(?::([tTdDfFsSR]))?>/.exec(remaining);
		if (timestampMatch) {
			const unix = Number(timestampMatch[1]);
			parts.push(
				<time className="zdc-time" key={key++}>
					{formatDiscordUnixTimestamp(unix, timestampMatch[2], options)}
				</time>,
			);
			remaining = remaining.slice(timestampMatch[0].length);
			continue;
		}

		const mentionMatch = /^<(@!?|@&|#)(\d{1,20})>/.exec(remaining);
		if (mentionMatch) {
			const sigil = mentionMatch[1] ?? '@';
			const id = mentionMatch[2] ?? '';
			const mentionType: 'user' | 'channel' | 'role' =
				sigil === '#' ? 'channel' : sigil === '@&' ? 'role' : 'user';
			const prefix = mentionType === 'channel' ? '#' : '@';
			const resolved = options?.resolveMention?.({ type: mentionType, id });
			const label =
				resolved?.label !== undefined
					? resolved.label.startsWith(prefix)
						? resolved.label
						: `${prefix}${resolved.label}`
					: `${prefix}${id}`;

			if (mentionType === 'user') {
				const cleanName = label.startsWith('@') ? label.slice(1) : label;
				const profile: DiscordUserProfile = resolved?.profile ?? {
					displayName: cleanName,
					username: cleanName,
					tag: `ID: ${id}`,
					status: 'offline',
				};
				parts.push(
					<UserPopoutTrigger
						userId={id}
						key={key++}
						{...(options?.onMentionClick !== undefined && {
							onTriggerClick: () => options.onMentionClick?.({ type: 'user', id, label }),
						})}
						profile={profile}
						trigger={label}
						triggerClassName="zdc-mention zdc-mention-interactive zdc-mention-user"
					/>,
				);
			} else {
				const safeUrl = normalizeLinkUrl(resolved?.url);
				const safeColor = normalizeColor(resolved?.color);
				parts.push(
					<MentionPopoverTrigger
						{...(safeColor !== undefined && { color: safeColor })}
						{...(resolved?.description !== undefined && { description: resolved.description })}
						{...(safeUrl !== undefined && { href: safeUrl })}
						id={id}
						key={key++}
						kind={mentionType}
						label={label}
						{...(options?.onMentionClick !== undefined && {
							onTriggerClick: () => options.onMentionClick?.({ type: mentionType, id, label }),
						})}
					/>,
				);
			}
			remaining = remaining.slice(mentionMatch[0].length);
			continue;
		}

		const broadcastMatch = /^@(everyone|here)\b/.exec(remaining);
		if (broadcastMatch) {
			const kind = broadcastMatch[1] === 'here' ? 'here' : 'everyone';
			const label = broadcastMatch[0];
			parts.push(
				<MentionPopoverTrigger
					key={key++}
					kind={kind}
					label={label}
					{...(options?.onMentionClick !== undefined && {
						onTriggerClick: () => options.onMentionClick?.({ type: kind, id: undefined, label }),
					})}
				/>,
			);
			remaining = remaining.slice(broadcastMatch[0].length);
			continue;
		}

		const boldItalicMatch = /^\*\*\*(.+?)\*\*\*/.exec(remaining);
		if (boldItalicMatch) {
			parts.push(
				<strong key={key++}>
					<em>{renderInline(boldItalicMatch[1] ?? '', options, insideLink)}</em>
				</strong>,
			);
			remaining = remaining.slice(boldItalicMatch[0].length);
			continue;
		}

		const boldMatch = /^\*\*(.+?)\*\*/.exec(remaining);
		if (boldMatch) {
			parts.push(
				<strong key={key++}>{renderInline(boldMatch[1] ?? '', options, insideLink)}</strong>,
			);
			remaining = remaining.slice(boldMatch[0].length);
			continue;
		}

		const italicMatch =
			/^\*(.+?)\*/.exec(remaining) ??
			(remaining[1] !== '_' && !/[\p{L}\p{N}]/u.test(text[text.length - remaining.length - 1] ?? '')
				? /^_(?!\s)(.+?)(?<!\s)_(?![\p{L}\p{N}_])/u.exec(remaining)
				: null);
		if (italicMatch) {
			parts.push(<em key={key++}>{renderInline(italicMatch[1] ?? '', options, insideLink)}</em>);
			remaining = remaining.slice(italicMatch[0].length);
			continue;
		}

		const strikeMatch = /^~~(.+?)~~/.exec(remaining);
		if (strikeMatch) {
			parts.push(<s key={key++}>{renderInline(strikeMatch[1] ?? '', options, insideLink)}</s>);
			remaining = remaining.slice(strikeMatch[0].length);
			continue;
		}

		const spoilerMatch = /^\|\|(.+?)\|\|/.exec(remaining);
		if (spoilerMatch) {
			parts.push(
				<label className="zdc-inline-spoiler-box" key={key++}>
					<input aria-label="Reveal spoiler" className="zdc-spoiler-toggle" type="checkbox" />
					<span className="zdc-inline-spoiler">
						{renderInline(spoilerMatch[1] ?? '', options, insideLink)}
					</span>
				</label>,
			);
			remaining = remaining.slice(spoilerMatch[0].length);
			continue;
		}

		const underlineMatch = /^__(.+?)__/.exec(remaining);
		if (underlineMatch) {
			parts.push(<u key={key++}>{renderInline(underlineMatch[1] ?? '', options, insideLink)}</u>);
			remaining = remaining.slice(underlineMatch[0].length);
			continue;
		}

		const escapedMatch = /^\\(.)/s.exec(remaining);
		if (escapedMatch) {
			parts.push(escapedMatch[1] ?? '');
			remaining = remaining.slice(escapedMatch[0].length);
			continue;
		}

		const nextSpecial = remaining.slice(1).search(/[`[*~_|\\<@]|\bhttps?:\/\//i);
		if (nextSpecial === -1) {
			parts.push(remaining);
			break;
		}
		parts.push(remaining.slice(0, nextSpecial + 1));
		remaining = remaining.slice(nextSpecial + 1);
	}

	return parts.length === 1 ? parts[0] : parts;
}

function isUnorderedListItem(line: string): boolean {
	return /^[-*+]\s+/.test(line);
}

function isOrderedListItem(line: string): boolean {
	return /^\d+\.\s+/.test(line);
}

// Keep code as escaped React text, including unrecognised tokens and whitespace.
function renderFencedCode(code: string, language?: string): ReactNode {
	if (!language || !/^(?:js|javascript|ts|typescript|json|jsonc)$/i.test(language)) return code;
	const tokens =
		/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60|\b(?:0x[\da-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|[a-z_$][\w$]*|[=+*/!?<>%-]+/gi;
	const parts: ReactNode[] = [];
	let start = 0;
	for (const match of code.matchAll(tokens)) {
		const token = match[0];
		const index = match.index;
		const end = index + token.length;
		let kind: string | undefined;
		if (token.startsWith('//') || token.startsWith('/*')) kind = 'comment';
		else if (/^["'\x60]/.test(token)) kind = /^\s*:/.test(code.slice(end)) ? 'property' : 'string';
		else if (/^\d/.test(token)) kind = 'number';
		else if (
			/^(?:const|let|var|function|return|if|else|switch|case|break|continue|for|while|of|in|import|from|export|default|new|class|extends|async|await|throw|try|catch|finally|type|interface|enum|as|typeof|instanceof)$/.test(
				token,
			)
		)
			kind = 'keyword';
		else if (/^[=+*/!?<>%-]/.test(token)) kind = 'operator';
		else if (token === 'console') kind = 'builtin';
		else if (code[index - 1] === '.' || /^\s*[:(]/.test(code.slice(end))) kind = 'property';
		if (!kind) continue;
		parts.push(
			code.slice(start, index),
			<span className={`zdc-code-${kind}`} key={index}>
				{token}
			</span>,
		);
		start = end;
	}
	parts.push(code.slice(start));
	return parts;
}

export function renderDiscordMarkdown(content: string, options?: RenderMarkdownOptions): ReactNode {
	const lines = content.split('\n');
	const elements: ReactNode[] = [];
	let key = 0;
	let index = 0;

	while (index < lines.length) {
		const line = lines[index] ?? '';

		if (line.startsWith('```')) {
			const language = line
				.slice(3)
				.trim()
				.match(/^[a-z0-9_+#-]{1,32}$/i)?.[0];
			const codeLines: string[] = [];
			index += 1;
			while (index < lines.length && !(lines[index] ?? '').startsWith('```')) {
				codeLines.push(lines[index] ?? '');
				index += 1;
			}
			if (index < lines.length) index += 1;
			elements.push(
				<pre className="zdc-md-codeblock" key={key++}>
					<code data-language={language}>{renderFencedCode(codeLines.join('\n'), language)}</code>
				</pre>,
			);
			continue;
		}

		const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
		if (headingMatch) {
			const level = headingMatch[1]?.length ?? 1;
			const Tag = `h${level}` as 'h1' | 'h2' | 'h3';
			elements.push(
				<Tag className={`zdc-md-h${level}`} key={key++}>
					{renderInline(headingMatch[2] ?? '', options)}
				</Tag>,
			);
			index += 1;
			continue;
		}

		if (line.startsWith('>>> ')) {
			const quoteEntries: Array<{ lineNo: number; text: string }> = [
				{ lineNo: index, text: line.slice(4) },
			];
			for (let offset = index + 1; offset < lines.length; offset += 1) {
				quoteEntries.push({ lineNo: offset, text: lines[offset] ?? '' });
			}
			elements.push(
				<blockquote className="zdc-md-blockquote" key={key++}>
					{quoteEntries.map((entry) => (
						<span className="zdc-md-line" key={`${entry.lineNo}:${entry.text}`}>
							{renderInline(entry.text, options)}
						</span>
					))}
				</blockquote>,
			);
			break;
		}

		if (line.startsWith('> ')) {
			const quoteLines: Array<{ lineIndex: number; text: string }> = [];
			while (index < lines.length && (lines[index] ?? '').startsWith('> ')) {
				quoteLines.push({ lineIndex: index, text: (lines[index] ?? '').slice(2) });
				index += 1;
			}
			elements.push(
				<blockquote className="zdc-md-blockquote" key={key++}>
					{quoteLines.map((entry) => (
						<span className="zdc-md-line" key={`${entry.lineIndex}:${entry.text}`}>
							{renderInline(entry.text, options)}
						</span>
					))}
				</blockquote>,
			);
			continue;
		}

		if (isUnorderedListItem(line) || isOrderedListItem(line)) {
			const ordered = isOrderedListItem(line);
			const items: Array<{ lineIndex: number; text: string }> = [];
			while (
				index < lines.length &&
				(ordered ? isOrderedListItem(lines[index] ?? '') : isUnorderedListItem(lines[index] ?? ''))
			) {
				items.push({
					lineIndex: index,
					text: (lines[index] ?? '').replace(ordered ? /^\d+\.\s+/ : /^[-*+]\s+/, ''),
				});
				index += 1;
			}
			const List = ordered ? 'ol' : 'ul';
			elements.push(
				<List className="zdc-md-list" key={key++}>
					{items.map((item) => (
						<li key={`${item.lineIndex}:${item.text}`}>{renderInline(item.text, options)}</li>
					))}
				</List>,
			);
			continue;
		}

		if (line.startsWith('-# ')) {
			elements.push(
				<span className="zdc-md-subtext" key={key++}>
					{renderInline(line.slice(3), options)}
				</span>,
			);
			index += 1;
			continue;
		}

		if (line.trim() === '') {
			elements.push(<span aria-hidden="true" className="zdc-md-break" key={key++} />);
			index += 1;
			continue;
		}

		elements.push(
			<span className="zdc-md-line" key={key++}>
				{renderInline(line, options)}
			</span>,
		);
		index += 1;
	}

	return elements;
}
