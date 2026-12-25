import type { ReactNode } from 'react';
import {
	type DiscordUserProfile,
	MentionPopoverTrigger,
	UserPopoutTrigger,
} from './client-controls';
import { formatTimestamp, normalizeColor, normalizeLinkUrl } from './safety';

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
	resolveMention?: MentionResolver;
	onMentionClick?: (event: MentionClickEvent) => void;
}

function formatDiscordUnixTimestamp(unixSeconds: number, style: string | undefined): string {
	const millis = unixSeconds * 1_000;
	switch (style) {
		case 't':
			return formatTimestamp(millis, { timeStyle: 'short', dateStyle: 'short' });
		case 'T':
			return formatTimestamp(millis, { timeStyle: 'medium', dateStyle: 'short' });
		case 'd':
			return formatTimestamp(millis, { dateStyle: 'short' });
		case 'D':
			return formatTimestamp(millis, { dateStyle: 'long' });
		case 'F':
			return formatTimestamp(millis, { dateStyle: 'full', timeStyle: 'short' });
		case 'R':
			return formatTimestamp(millis, { dateStyle: 'medium', timeStyle: 'short' });
		default:
			return formatTimestamp(millis, { dateStyle: 'medium', timeStyle: 'short' });
	}
}

/**
 * Safe, Discord-flavoured Markdown renderer for Text Display components.
 * It returns React nodes and never injects HTML supplied by a message.
 */
function renderInline(text: string, options?: RenderMarkdownOptions): ReactNode {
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

		const linkMatch = /^\[([^\]]+)]\(((?:https?|discord):\/\/[^\s)]+)\)/.exec(remaining);
		if (linkMatch) {
			const href = normalizeLinkUrl(linkMatch[2]);
			parts.push(
				href === undefined ? (
					<span key={key++}>{linkMatch[1]}</span>
				) : (
					<a href={href} key={key++} rel="noreferrer noopener" target="_blank">
						{renderInline(linkMatch[1] ?? '', options)}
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
					{formatDiscordUnixTimestamp(unix, timestampMatch[2])}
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
					<em>{renderInline(boldItalicMatch[1] ?? '', options)}</em>
				</strong>,
			);
			remaining = remaining.slice(boldItalicMatch[0].length);
			continue;
		}

		const boldMatch = /^\*\*(.+?)\*\*/.exec(remaining);
		if (boldMatch) {
			parts.push(<strong key={key++}>{renderInline(boldMatch[1] ?? '', options)}</strong>);
			remaining = remaining.slice(boldMatch[0].length);
			continue;
		}

		const italicMatch = /^\*(.+?)\*/.exec(remaining);
		if (italicMatch) {
			parts.push(<em key={key++}>{renderInline(italicMatch[1] ?? '', options)}</em>);
			remaining = remaining.slice(italicMatch[0].length);
			continue;
		}

		const strikeMatch = /^~~(.+?)~~/.exec(remaining);
		if (strikeMatch) {
			parts.push(<s key={key++}>{renderInline(strikeMatch[1] ?? '', options)}</s>);
			remaining = remaining.slice(strikeMatch[0].length);
			continue;
		}

		const spoilerMatch = /^\|\|(.+?)\|\|/.exec(remaining);
		if (spoilerMatch) {
			parts.push(
				<label className="zdc-inline-spoiler-box" key={key++}>
					<input aria-label="Reveal spoiler" className="zdc-spoiler-toggle" type="checkbox" />
					<span className="zdc-inline-spoiler">{renderInline(spoilerMatch[1] ?? '', options)}</span>
				</label>,
			);
			remaining = remaining.slice(spoilerMatch[0].length);
			continue;
		}

		const underlineMatch = /^__(.+?)__/.exec(remaining);
		if (underlineMatch) {
			parts.push(<u key={key++}>{renderInline(underlineMatch[1] ?? '', options)}</u>);
			remaining = remaining.slice(underlineMatch[0].length);
			continue;
		}

		const escapedMatch = /^\\(.)/s.exec(remaining);
		if (escapedMatch) {
			parts.push(escapedMatch[1] ?? '');
			remaining = remaining.slice(escapedMatch[0].length);
			continue;
		}

		const nextSpecial = remaining.slice(1).search(/[`[*~_|\\<@]/);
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

export function renderDiscordMarkdown(content: string, options?: RenderMarkdownOptions): ReactNode {
	const lines = content.split('\n');
	const elements: ReactNode[] = [];
	let key = 0;
	let index = 0;

	while (index < lines.length) {
		const line = lines[index] ?? '';

		if (line.startsWith('```')) {
			const codeLines: string[] = [];
			index += 1;
			while (index < lines.length && !(lines[index] ?? '').startsWith('```')) {
				codeLines.push(lines[index] ?? '');
				index += 1;
			}
			if (index < lines.length) index += 1;
			elements.push(
				<pre className="zdc-md-codeblock" key={key++}>
					<code>{codeLines.join('\n')}</code>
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
