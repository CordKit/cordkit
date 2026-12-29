import { readFile } from 'node:fs/promises';
import type { MessageComponent } from '@cordkit/core';
import { type ThemeInput, themeName, themeVariables } from '@cordkit/core';
import {
	DiscordComponents,
	DiscordDateDivider,
	type DiscordGuildTag,
	DiscordMessage,
	DiscordMessages,
	DiscordSystemMessage,
	type DiscordSystemMessageType,
	normalizeColor,
	normalizeLinkUrl,
	normalizeMediaUrl,
	renderDiscordMarkdown,
} from '@cordkit/react';
import { DiscordStaticMarkupProvider } from '@cordkit/react/static';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { type ArchiveAssetOptions, embedTranscriptAssets } from './assets';
import { type AnonymizeOptions, AnonymousArchive } from './privacy';

export type { AnonymizeOptions } from './privacy';

import {
	type DiscordMessageSource,
	type ExportOptions,
	prepareTicket,
	type TranscriptChannel,
} from './discord';
import { highlightArchiveCode } from './highlight';
import { compareIds, inRange, type MessageManager, validateRange } from './history';
import { documentStyles } from './styles';
import { archiveScript, mediaScript, profileScript, searchScript, viewerScript } from './viewer';

export {
	type ArchiveAssetOptions,
	type ArchiveImages,
	type ArchiveMedia,
	type AssetData,
	embedTranscriptAssets,
	type MediaTransform,
} from './assets';
export {
	createTranscript,
	type DiscordMessageSource,
	type ExportOptions,
	generateFromApiMessages,
	generateFromMessages,
	type TranscriptChannel,
} from './discord';
export {
	type ExportMode,
	type ExportReport,
	type PackageOptions,
	packageTranscript,
} from './package';
export type { StorageFile, StoredFile, TranscriptStorage } from './storage';

export interface TranscriptOptions extends ArchiveAssetOptions {
	anonymize?: boolean | AnonymizeOptions;
	theme?: ThemeInput;
	favicon?: string | false;
	search?: boolean;
	timeline?: boolean;
	rememberPosition?: boolean;
}

export interface TranscriptProfile {
	username: string;
	id?: string;
	bio?: string;
	memberSince?: string;
	roles?: readonly { name: string; color?: string }[];
	bannerColor?: string;
	bannerImage?: string;
}

export interface TranscriptMessage {
	readonly kind: 'message';
	readonly id: string;
	readonly author: string;
	readonly profile?: TranscriptProfile;
	readonly username?: string;
	readonly authorId?: string;
	readonly grouped?: boolean;
	readonly pinned?: boolean;
	readonly excerpt?: string;
	readonly threadName?: string;
	readonly threadCount?: number;

	readonly timestamp: string;
	readonly timestampTitle?: string;
	readonly day?: string;
	readonly hour?: string;
	readonly content?: string;
	readonly body?: ReactNode;
	readonly reply?: ReactNode;
	readonly isReply?: boolean;
	readonly guildTag?: DiscordGuildTag | string;
	readonly ephemeral?: boolean;
	readonly avatar?: string;
	readonly edited?: boolean;
	readonly silent?: boolean;
	readonly components?: ReadonlyArray<MessageComponent>;
	readonly roleColor?: string;
	readonly bot?: boolean;
	readonly verified?: boolean;
}

export type TranscriptEntry =
	| TranscriptMessage
	| { readonly kind: 'date'; readonly id: string; readonly label: string }
	| {
			readonly kind: 'system';
			readonly bot?: boolean;
			readonly type?: DiscordSystemMessageType;
			readonly guildTag?: DiscordGuildTag | string;
			readonly id: string;
			readonly author: string;
			readonly username?: string;
			readonly authorId?: string;
			readonly timestamp: string;
			readonly timestampTitle?: string;
			readonly day?: string;
			readonly hour?: string;
			readonly content: ReactNode;
	  };

export interface TicketTranscript {
	readonly id: string;
	readonly subject: string;
	readonly topic?: string;
	readonly channel: string;
	readonly status?: string;
	readonly language?: string;
	readonly historyLabel?: string;
	readonly footer?: string;
	readonly participants?: readonly {
		name: string;
		count: number;
		bot?: boolean;
		avatar?: string;
		id?: string;
	}[];
	readonly entries: ReadonlyArray<TranscriptEntry>;
}

function renderEntry(entry: TranscriptEntry, theme: ThemeInput, polish: boolean, search: boolean) {
	switch (entry.kind) {
		case 'date':
			return (
				<DiscordDateDivider id={`day-${entry.id}`} key={entry.id}>
					{entry.label}
				</DiscordDateDivider>
			);
		case 'system':
			return (
				<DiscordSystemMessage
					type={entry.type ?? 'join'}
					{...(entry.guildTag && { guildTag: entry.guildTag })}
					data-author={entry.author}
					data-day={entry.day}
					data-hour={entry.hour}
					data-bot={entry.bot || undefined}
					{...(entry.timestampTitle && { timestampTitle: entry.timestampTitle })}
					data-username={entry.username}
					data-author-id={entry.authorId}
					id={`msg-${entry.id}`}
					author={entry.author}
					key={entry.id}
					timestamp={entry.timestamp}
				>
					{entry.content}
				</DiscordSystemMessage>
			);
		case 'message':
			return (
				<DiscordMessage
					reply={entry.reply}
					data-reply={(entry.isReply ?? Boolean(entry.reply)) || undefined}
					data-thread={entry.threadName ? true : undefined}
					data-pinned={entry.pinned || undefined}
					className={entry.grouped ? 'archive-message-grouped' : undefined}
					{...(entry.guildTag && { guildTag: entry.guildTag })}
					data-author={entry.author}
					data-day={entry.day}
					data-hour={entry.hour}
					data-bot={entry.bot || undefined}
					{...(entry.timestampTitle && { timestampTitle: entry.timestampTitle })}
					data-username={entry.username ?? entry.profile?.username}
					data-author-id={entry.authorId ?? entry.profile?.id}
					id={`msg-${entry.id}`}
					edited={entry.edited ?? false}
					editedLabel={polish ? '(edytowano)' : '(edited)'}
					{...(entry.avatar && { avatar: entry.avatar })}
					author={entry.author}
					{...(entry.profile &&
						!entry.grouped && { authorProfile: { username: entry.profile.username } })}
					bot={entry.bot ?? false}
					botBadgeLabel={polish ? 'APL.' : 'APP'}
					{...(entry.silent && { silentLabel: polish ? 'Cicha wiadomość' : 'Silent message' })}
					key={entry.id}
					messageId={entry.id}
					{...(entry.roleColor !== undefined && { roleColor: entry.roleColor })}
					timestamp={entry.timestamp}
					verified={entry.verified ?? false}
				>
					{entry.content && <div className="archive-text">{entry.content}</div>}
					{entry.body}
					{entry.profile && (
						<aside
							popover="auto"
							data-user-id={entry.profile.id}
							className="profile-card zdc-user-popout"
							aria-label={entry.author}
							id={`profile-${entry.id}`}
						>
							<div
								className="zdc-user-popout-banner"
								style={{
									backgroundColor:
										normalizeColor(entry.profile.bannerColor ?? entry.roleColor) ??
										'var(--zdc-brand)',
									...(normalizeMediaUrl(entry.profile.bannerImage) &&
										!entry.profile.bannerImage?.startsWith('attachment://') && {
											backgroundImage: `url(${normalizeMediaUrl(entry.profile.bannerImage)})`,
											backgroundPosition: 'center',
											backgroundSize: 'cover',
										}),
								}}
							>
								<button
									type="button"
									className="zdc-user-popout-more"
									aria-label={polish ? 'Zamknij' : 'Close'}
									popoverTarget={`profile-${entry.id}`}
									popoverTargetAction="hide"
								>
									×
								</button>
							</div>
							<div className="zdc-user-popout-body">
								<div className="zdc-user-popout-avatar-wrap">
									<div className="zdc-user-popout-avatar">
										{normalizeMediaUrl(entry.avatar) ? (
											<img alt="" src={normalizeMediaUrl(entry.avatar)} />
										) : (
											entry.author.slice(0, 1)
										)}
									</div>
								</div>
								<div className="zdc-user-popout-identity">
									<div className="zdc-user-popout-name-row">
										<strong className="zdc-user-popout-displayname">{entry.author}</strong>
										{entry.bot && (
											<span className="zdc-app-badge">
												{entry.verified && (
													<span aria-hidden="true" className="zdc-app-check">
														✓
													</span>
												)}
												{polish ? 'APL.' : 'APP'}
											</span>
										)}
									</div>
									<div className="zdc-user-popout-handle-row">
										<span className="zdc-user-popout-username">@{entry.profile.username}</span>
									</div>
								</div>
								{entry.profile.bio && (
									<div className="zdc-user-popout-section">
										<p className="zdc-user-popout-bio">
											{(() => {
												let offset = 0;
												return entry.profile.bio.split(/(https?:\/\/[^\s]+)/g).map((part) => {
													const start = offset;
													offset += part.length;
													const safeUrl = /^https?:\/\//i.test(part)
														? normalizeLinkUrl(part)
														: undefined;
													return safeUrl !== undefined ? (
														<a
															className="zdc-link"
															href={safeUrl}
															key={`${start}:${safeUrl}`}
															rel="noopener noreferrer"
															target="_blank"
														>
															{part}
														</a>
													) : (
														part
													);
												});
											})()}
										</p>
									</div>
								)}
								{entry.profile.memberSince && (
									<div className="zdc-user-popout-section">
										<span className="zdc-user-popout-heading">
											{polish ? 'Na serwerze od' : 'Member Since'}
										</span>
										<span className="zdc-user-popout-meta">{entry.profile.memberSince}</span>
									</div>
								)}
								{entry.profile.roles?.length ? (
									<div className="zdc-user-popout-section">
										<span className="zdc-user-popout-heading">{polish ? 'Role' : 'Roles'}</span>
										<div className="zdc-user-popout-roles">
											{entry.profile.roles.map((role) => (
												<span className="zdc-role-pill" key={role.name}>
													<span
														className="zdc-role-dot"
														style={{
															backgroundColor:
																normalizeColor(role.color) ?? 'var(--zdc-text-muted)',
														}}
													/>
													{role.name}
												</span>
											))}
										</div>
									</div>
								) : null}
								{entry.profile.id && (
									<small className="profile-card-id">ID · {entry.profile.id}</small>
								)}
								{search && (
									<button
										type="button"
										className="zdc-user-popout-cta"
										data-filter-author={entry.profile.id ?? entry.profile.username}
									>
										{polish ? 'Pokaż wiadomości' : 'Show messages'}
									</button>
								)}
							</div>
						</aside>
					)}
					{entry.components && <DiscordComponents components={entry.components} theme={theme} />}
				</DiscordMessage>
			);
	}
}

// The Markdown renderer processes individual lines. Carry emphasis across
// paragraph breaks in channel topics while leaving inline and fenced code intact.
function renderChannelTopic(topic: string) {
	const formatted = topic
		.replace(/\r\n?/g, '\n')
		.replace(
			/```[\s\S]*?```|`[^`\n]*`|(?<![\\*])\*(?![\s*])([^*`\n]+(?:\n[^*`\n]*)+?)\*(?!\*)/gu,
			(match: string, lines: string | undefined) => {
				if (!lines) return match;
				return lines
					.split('\n')
					.map((line) => (line.trim() ? `*${line}*` : line))
					.join('\n');
			},
		);
	return renderDiscordMarkdown(formatted);
}

const iconPaths = {
	calendar: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 15h2 M14 15h2',
	topic: 'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
	threads: 'M4 5h16v11h-8l-5 4v-4H4z M8 9h8 M8 12h5',
	pins: 'M14 3l7 7-3 1-4 5-1 4-9-9 4-1 5-4z M9 15l-6 6',
	participants:
		'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4a3.5 3.5 0 0 1 0 7 M17 14a5 5 0 0 1 5 5v1',
	search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
	files: 'M20 11l-9 9a5.7 5.7 0 0 1-8-8L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9',
};
function ToolIcon({ name }: { name: keyof typeof iconPaths }) {
	return (
		<svg
			aria-hidden="true"
			width="18"
			height="18"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d={iconPaths[name]} />
		</svg>
	);
}
function ArchivePanel({
	icon,
	title,
	count,
	children,
}: {
	icon: keyof typeof iconPaths;
	title: string;
	count?: number;
	children: ReactNode;
}) {
	const label = count === undefined ? title : `${title} (${count})`;
	return (
		<details className={`archive-panel archive-${icon}`}>
			<summary title={label} aria-label={count === undefined ? title : [title, count].join(' ')}>
				<ToolIcon name={icon} />
				<span className="tool-label">{title}</span>{' '}
				{count !== undefined && <span className="archive-count">{count}</span>}
			</summary>
			<section className="archive-popover">
				<h2>
					<ToolIcon name={icon} />
					{title}
					{count !== undefined && <span className="archive-count">{count}</span>}
				</h2>
				{children}
			</section>
		</details>
	);
}
function ArchiveAvatar({ name, avatar }: { name: string; avatar?: string | undefined }) {
	const url = normalizeMediaUrl(avatar);
	return (
		<span className="participant-avatar" aria-hidden="true">
			{url && !url.startsWith('attachment://') ? (
				<img src={url} alt="" width={34} height={34} />
			) : (
				name.slice(0, 1)
			)}
		</span>
	);
}

function scoped(script: string) {
	return `(()=>{\n${script}\n})();`;
}

// The installed renderer stylesheet is shared by all exports in this process.
let stylesheet: Promise<string> | undefined;
function archiveStyles() {
	stylesheet ??= readFile(new URL(import.meta.resolve('@cordkit/react/styles.css')), 'utf8')
		.then((css) => {
			// Static exports fit their content in embedded viewers.
			return css.replace(/^\s*max-height:[^;\r\n]*\dvh[^;\r\n]*;\s*$/gmu, '') + documentStyles;
		})
		.catch((error: unknown) => {
			stylesheet = undefined;
			throw error;
		});
	return stylesheet;
}

/** Render entries in the supplied order as a standalone HTML document. */
export async function renderTicketTranscript(
	ticket: TicketTranscript,
	options: TranscriptOptions = {},
): Promise<string> {
	options.signal?.throwIfAborted();
	if (options.anonymize) {
		ticket = new AnonymousArchive(options.anonymize, ticket.language).fromTicket(ticket);
		options = { ...options, favicon: false, rememberPosition: false };
	}
	return renderDocument(ticket, options, false);
}
const restorePosition =
	"const key='cordkit:'+location.pathname+':'+document.querySelector('.transcript').dataset.remember;try{const y=Number(localStorage.getItem(key));if(y && !location.hash)requestAnimationFrame(()=>scrollTo(0,y));window.addEventListener('pagehide',()=>{try{localStorage.setItem(key,String(scrollY))}catch{}})}catch{}";
async function renderDocument(
	ticket: TicketTranscript,
	options: TranscriptOptions,
	streaming: boolean,
) {
	if (options.timeline) options = { ...options, search: true };
	const theme = options.theme ?? 'dark';
	const polish = ticket.language?.startsWith('pl') ?? false;
	const entries = ticket.entries.filter((entry) => entry.kind !== 'message' || !entry.ephemeral);
	const messages = entries.filter((entry) => entry.kind === 'message');
	const dates = entries.filter((entry) => entry.kind === 'date');
	const threads = messages.filter((entry) => entry.threadName);
	const pinned = messages.filter((entry) => entry.pinned);
	const styles = await archiveStyles();
	options.signal?.throwIfAborted();

	const markup = renderToStaticMarkup(
		<html lang={ticket.language ?? 'en'}>
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<title>{`#${ticket.channel.replace(/^#/, '')} | ${ticket.subject}`}</title>
				{options.favicon && /^https?:\/\//i.test(options.favicon) && (
					<link rel="icon" href={options.favicon} />
				)}
				<style>{styles}</style>
			</head>
			<body
				className="zdc-root"
				data-theme={themeName(theme)}
				style={{
					...themeVariables(theme),
					background: 'var(--zdc-surface)',
					color: 'var(--zdc-text)',
				}}
			>
				<main
					className="transcript"
					data-remember={options.rememberPosition && !options.anonymize ? ticket.id : undefined}
				>
					<header className="ticket-header">
						<div className="ticket-meta">
							<svg
								className="channel-mark"
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
							>
								<path d="M10 3 6 21M18 3l-4 18M4 8h17M3 16h17" />
							</svg>
							<div className="ticket-identity">
								<div className="channel-line">
									<span className="channel">
										<span className="visually-hidden">#</span>
										{ticket.channel.replace(/^#/, '')}
									</span>{' '}
									{ticket.status && <span className="status">{ticket.status}</span>}
								</div>
								<h1>{ticket.subject}</h1>
							</div>
						</div>
						<div className="archive-tool-panels">
							{ticket.topic && (
								<ArchivePanel icon="topic" title={polish ? 'Temat kanału' : 'Channel topic'}>
									<div className="channel-topic zdc-text-display">
										{renderChannelTopic(ticket.topic)}
									</div>
								</ArchivePanel>
							)}
							{threads.length > 0 && (
								<ArchivePanel
									icon="threads"
									title={polish ? 'Wątki' : 'Threads'}
									count={threads.length}
								>
									<ul>
										{threads.map((entry) => (
											<li key={entry.id}>
												<a
													className="archive-item archive-jump"
													data-open-thread
													href={`#msg-${entry.id}`}
												>
													<ArchiveAvatar name={entry.author} avatar={entry.avatar} />
													<span className="archive-copy">
														<strong>{entry.threadName}</strong>
														<small>{entry.author}</small>
														{entry.threadCount !== undefined && (
															<small>
																{polish ? 'Odpowiedzi' : 'Replies'} · {entry.threadCount}
															</small>
														)}
													</span>
													<time>{entry.timestamp}</time>
												</a>
											</li>
										))}
									</ul>
								</ArchivePanel>
							)}
							{pinned.length > 0 && (
								<ArchivePanel
									icon="pins"
									title={polish ? 'Przypięte' : 'Pinned'}
									count={pinned.length}
								>
									<ul>
										{pinned.map((entry) => (
											<li key={entry.id}>
												<a className="archive-item archive-jump" href={`#msg-${entry.id}`}>
													<ArchiveAvatar name={entry.author} avatar={entry.avatar} />
													<span className="archive-copy">
														<strong>{entry.author}</strong>
														<small>{entry.excerpt ?? entry.content}</small>
													</span>
													<time>{entry.timestamp}</time>
												</a>
											</li>
										))}
									</ul>
								</ArchivePanel>
							)}
							{ticket.participants && (
								<ArchivePanel
									icon="participants"
									title={polish ? 'Uczestnicy' : 'Participants'}
									count={ticket.participants.length}
								>
									<ul>
										{ticket.participants.map((person) => {
											const content = (
												<>
													<ArchiveAvatar name={person.name} avatar={person.avatar} />
													<span className="archive-copy">
														<strong>
															{person.name} {person.bot && <span className="archive-bot">BOT</span>}
														</strong>
													</span>
													<span className="participant-count">{person.count}</span>
												</>
											);
											return (
												<li key={person.id ?? person.name}>
													{options.search ? (
														<button
															className="archive-item"
															type="button"
															data-filter-author={person.id ?? person.name}
														>
															{content}
														</button>
													) : (
														<div className="archive-item">{content}</div>
													)}
												</li>
											);
										})}
									</ul>
								</ArchivePanel>
							)}
						</div>
						{options.search && (
							<div className="archive-search">
								<div className="search-wrap">
									<div className="search-field">
										<ToolIcon name="search" />
										<input
											type="search"
											autoComplete="off"
											title={
												polish
													? 'od:"Jan Kowalski" has:image is:pinned on:2026-12-27'
													: 'from:"Alex Smith" has:image is:pinned on:2026-12-27'
											}
											aria-label={polish ? 'Szukaj w historii' : 'Search history'}
											placeholder={
												polish ? 'Szukaj lub wpisz od:nazwa' : 'Search or type from:name'
											}
										/>
										<output aria-live="polite" />
										<div className="match-nav" hidden>
											<button
												type="button"
												aria-label={polish ? 'Poprzedni wynik' : 'Previous match'}
											>
												↑
											</button>
											<button type="button" aria-label={polish ? 'Następny wynik' : 'Next match'}>
												↓
											</button>
										</div>
									</div>
									<div className="search-suggest" hidden />
								</div>
								{options.timeline ? (
									<ArchivePanel icon="calendar" title={polish ? 'Oś czasu' : 'Timeline'}>
										<div className="timeline">
											<div className="timeline-range">
												<label>
													{polish ? 'Od' : 'From'}
													<input type="date" />
												</label>
												<label>
													{polish ? 'Do' : 'Through'}
													<input type="date" />
												</label>
											</div>
											<div className="timeline-actions">
												<button type="button">{polish ? 'Początek' : 'First'}</button>
												<button type="button">{polish ? 'Koniec' : 'Last'}</button>
												<button type="button">
													{polish ? 'Zapisz wyniki TXT' : 'Save results TXT'}
												</button>
											</div>
											<ul />
										</div>
									</ArchivePanel>
								) : (
									dates.length > 1 && (
										<ArchivePanel
											icon="calendar"
											title={polish ? 'Przejdź do dnia' : 'Jump to date'}
										>
											<ul>
												{dates.map((day) => (
													<li key={day.id}>
														<a className="archive-item archive-jump" href={`#day-${day.id}`}>
															{day.label}
														</a>
													</li>
												))}
											</ul>
										</ArchivePanel>
									)
								)}
								<ArchivePanel
									icon="files"
									title={polish ? 'Załączniki i multimedia' : 'Attachments and media'}
								>
									<div
										className="media-scope"
										role="radiogroup"
										aria-label={polish ? 'Pokaż wiadomości' : 'Show messages'}
									>
										<label>
											<input
												className="archive-all"
												type="radio"
												name="archive-scope"
												defaultChecked
											/>
											{polish ? 'Wszystkie' : 'All messages'}
										</label>
										<label>
											<input className="archive-filter" type="radio" name="archive-scope" />
											{polish ? 'Tylko załączniki' : 'Attachments only'}
										</label>
									</div>
									<ul className="archive-media-list" />
								</ArchivePanel>
							</div>
						)}
					</header>
					<DiscordStaticMarkupProvider>
						<DiscordMessages
							aria-label={ticket.historyLabel ?? (polish ? 'Historia kanału' : 'Channel history')}
							theme={theme}
						>
							{streaming ? (
								<template data-archive-rows="slot" />
							) : (
								entries.map((entry) => renderEntry(entry, theme, polish, options.search ?? false))
							)}
						</DiscordMessages>
					</DiscordStaticMarkupProvider>
					{ticket.footer && <footer>{ticket.footer}</footer>}
				</main>
				{entries.some((entry) => entry.kind === 'message' && entry.profile) && (
					<script>{scoped(profileScript)}</script>
				)}
				{options.search && <script>{scoped(searchScript)}</script>}
				{options.rememberPosition && !options.anonymize && (
					<script>{scoped(restorePosition)}</script>
				)}
			</body>
		</html>,
	);
	options.signal?.throwIfAborted();
	const html = await highlightArchiveCode(markup);
	options.signal?.throwIfAborted();
	const hasMedia =
		html.includes('class="zdc-voice-message') || html.includes('class="zdc-spoiler-overlay');
	const hasControls =
		/data-archive-popover=|class="(?:zdc-thread-card|zdc-button|zdc-reaction|zdc-poll-answer|archive-panel)/u.test(
			html,
		);
	const hasImages = /class="zdc-(?:gallery|embed)-image"/u.test(html);
	const scripts = [
		(streaming || hasControls) && archiveScript,
		(streaming || hasMedia) && mediaScript,
		(streaming || hasImages) && viewerScript,
	]
		.filter(Boolean)
		.join('\n');
	const result = `<!doctype html>\n${scripts ? html.replace('</body>', () => `<script>${scoped(scripts)}</script></body>`) : html}\n`;

	return streaming || options.anonymize ? result : embedTranscriptAssets(result, options);
}

export type StreamOptions<M extends DiscordMessageSource = DiscordMessageSource> = Pick<
	ExportOptions<M>,
	| 'theme'
	| 'search'
	| 'timeline'
	| 'rememberPosition'
	| 'anonymize'
	| 'language'
	| 'timeZone'
	| 'title'
	| 'status'
	| 'archivedAt'
	| 'showTopic'
	| 'showSeconds'
	| 'hour12'
	| 'from'
	| 'until'
	| 'before'
	| 'after'
	| 'filter'
	| 'includeBots'
	| 'includeSystemMessages'
	| 'showReactions'
	| 'showEmbeds'
	| 'groupWindowMs'
	| 'signal'
	| 'onProgress'
	| 'callbacks'
	| 'threadLimit'
	| 'strictThreads'
	| 'onThreadIssue'
> & { batchSize?: number };

/** Consume an ordered source with backpressure. No asset downloads or global indexes. */
export async function* streamTranscript<M extends DiscordMessageSource>(
	source: AsyncIterable<M> | Iterable<M>,
	channel: TranscriptChannel,
	options: StreamOptions<M> = {},
): AsyncGenerator<string> {
	const size = options.batchSize ?? 100;
	if (!Number.isSafeInteger(size) || size < 1 || size > 1000)
		throw new RangeError('batchSize must be between 1 and 1000.');
	validateRange(options);
	const { signal } = options;
	signal?.throwIfAborted();
	const config = {
		...options,
		archivedAt: options.archivedAt ?? new Date(),
		profiles: false,
		showParticipants: false,
		threadLimit: options.threadLimit ?? 0,
	};
	const privacy = options.anonymize
		? new AnonymousArchive(options.anonymize, options.language)
		: undefined;
	const prepare = (rows: M[]) =>
		privacy ? privacy.fromMessages(rows) : prepareTicket(rows, channel, config);
	const header = await prepare([]);
	const shell = await renderDocument(
		{ ...header, footer: '' },
		{
			theme: options.theme ?? 'dark',
			search: options.search ?? false,
			timeline: options.timeline ?? false,
			rememberPosition: !privacy && (options.rememberPosition ?? false),
			...(signal && { signal }),
		},
		true,
	);
	const [start, end] = shell.split('<template data-archive-rows="slot"></template>');
	if (!start || !end) throw new Error('Missing transcript body slot.');
	yield start;
	let previousDay = '';
	let previousId: string | undefined;
	let previousTime = Number.NEGATIVE_INFINITY;
	let count = 0;
	const batch: M[] = [];
	async function flush() {
		const { entries } = await prepare(batch);
		signal?.throwIfAborted();
		const visible = entries.filter((entry) => {
			if (entry.kind !== 'date') return true;
			if (previousDay === entry.label) return false;
			previousDay = entry.label;
			return true;
		});
		const rows = renderToStaticMarkup(
			<DiscordStaticMarkupProvider>
				{visible.map((entry) =>
					renderEntry(
						entry,
						options.theme ?? 'dark',
						header.language?.startsWith('pl') ?? false,
						options.search ?? false,
					),
				)}
			</DiscordStaticMarkupProvider>,
			{ identifierPrefix: `batch-${count}-` },
		);
		const html = await highlightArchiveCode(rows.replace(/^(?:<link rel="preload"[^>]*>)+/u, ''));
		signal?.throwIfAborted();
		count += batch.length;
		batch.length = 0;
		options.onProgress?.(count);
		return html;
	}
	signal?.throwIfAborted();
	for await (const row of source) {
		signal?.throwIfAborted();
		if (
			!Number.isFinite(row.createdTimestamp) ||
			row.createdTimestamp < previousTime ||
			(previousId !== undefined &&
				(row.id === previousId ||
					(row.createdTimestamp === previousTime && compareIds(row.id, previousId) < 0)))
		)
			throw new RangeError('Expected unique messages in chronological order.');
		previousId = row.id;
		previousTime = row.createdTimestamp;
		if (!inRange(row, options) || (options.filter && !(await options.filter(row)))) continue;
		batch.push(row);
		if (batch.length === size) {
			yield await flush();
			signal?.throwIfAborted();
		}
	}
	signal?.throwIfAborted();
	if (batch.length) yield await flush();
	signal?.throwIfAborted();
	yield end;
}

/** Page a discord.js channel forward without populating its message cache. */
export function streamChannelTranscript<M extends DiscordMessageSource>(
	channel: TranscriptChannel & { messages: MessageManager<M> },
	options: StreamOptions<M> = {},
) {
	async function* history() {
		let after = options.after ?? '0';
		while (true) {
			options.signal?.throwIfAborted();
			const page = await channel.messages.fetch({ after, limit: 100, cache: false });
			options.signal?.throwIfAborted();
			const rows = [...page.values()].sort((a, b) => compareIds(a.id, b.id));
			for (const row of rows) {
				if (compareIds(row.id, after) <= 0) throw new Error('Discord pagination stalled.');
				if (
					(options.before && compareIds(row.id, options.before) >= 0) ||
					(options.until && row.createdTimestamp >= options.until.getTime())
				)
					return;
				after = row.id;
				yield row;
			}
			if (rows.length < 100) return;
		}
	}
	return streamTranscript(history(), channel, options);
}
