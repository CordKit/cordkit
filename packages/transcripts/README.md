# @cordkit/transcripts

[![npm version](https://img.shields.io/npm/v/@cordkit/transcripts?color=f59e0b)](https://www.npmjs.com/package/@cordkit/transcripts)
[![Docs](https://img.shields.io/badge/docs-cordkit.github.io-0f172a?logo=astro)](https://cordkit.github.io/transcripts/)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e)](./LICENSE)

Archive Discord channels, threads and support tickets from Node.js or Bun. React renders
the HTML on the server. The document includes its own CSS. Search is opt-in and
uses a small inline script. Profiles include a positioning script. Reading the
conversation requires no client runtime.

The exporter wraps the conversation in `DiscordStaticMarkupProvider` from
`@cordkit/react/static`. Closed threads and supported menus are included in the HTML.
The viewer scripts open them locally. No provider setup is required in your bot.

> **Disclaimer:** CordKit is not affiliated with, endorsed, or sponsored by Discord Inc. Discord is a trademark of Discord Inc.

## Installation

Install with Node.js 22+ or Bun:

```bash
bun add @cordkit/transcripts
# or
npm install @cordkit/transcripts
```

Use an ESM project. For TypeScript on Node.js, install the matching `@types/node` and include `node` in `compilerOptions.types`. For a local checkout, run `bun install --frozen-lockfile` and `bun run build` at the repository root.
The archive renderer requires @cordkit/core and @cordkit/react 0.2.0 or later.
The ESM entry point has no browser build. Pass discord.js objects or saved Discord API v10 channel messages.
The generated HTML uses local font fallbacks and no client React bundle.

## Syntax highlighting

Label fenced code blocks with a language such as `py`, `cpp`, `csharp`, `sql`, `bash` or `diff`.
The exporter preserves CordKit's JS, TS and JSON styling and uses Highlight.js for
other supported languages in messages, embeds and Components V2. The colors work
offline. Unlabelled or unknown languages remain plain text. The extra highlighter
skips blocks larger than 65,536 escaped characters.

## Export from discord.js

```ts
import { createTranscript, generateFromMessages } from '@cordkit/transcripts';

const file = await createTranscript(channel, {
	filename: 'ticket.html',
	title: 'Technical support',
	status: 'Resolved',
	footerText: '{number} messages',
	showParticipants: true,
	threadLimit: 50,
	profiles: true,
	search: true,
	saveImages: { maxBytes: 4_194_304, totalBytes: 16_777_216 },
	filter: (message) => !message.content.startsWith('!internal'),
});
await archiveChannel.send({ files: [file] });

const messages = await channel.messages.fetch({ limit: 50 });
const html = await generateFromMessages(messages, channel, { returnType: 'string' });
```

Use a readable text channel or thread. The bot needs access to message history
and message content. Export before deleting the channel. The second function
also accepts an array of messages. Both sort chronologically and deduplicate by ID.
Channel exports page backwards in batches of up to 100. The complete result is
assembled in memory. A failed main-channel fetch rejects the export. Confirm delivery
to an authorized recipient before closing or deleting a ticket. Never expose the
file through a public URL unless all of its contents are intended for public access.

## Import saved Discord API messages

```ts
import { generateFromApiMessages } from '@cordkit/transcripts';
import type { APIMessage } from 'discord-api-types/v10';

export function archive(messages: readonly APIMessage[], channelId: string) {
	return generateFromApiMessages(
		messages,
		{ id: channelId, name: 'support' },
		{
			returnType: 'string',
			search: true,
			showSeconds: true,
			includeSystemMessages: true,
		},
	);
}
```

Pass a validated array from one channel. A mismatched channel ID or invalid
message timestamp rejects the export. Only included messages supply reply text.
The importer ignores nested `referenced_message` bodies. It uses the supplied
poll results and reaction counts. The viewer distinguishes deleted replies from
originals outside the archive. For member names and role colors, provide resolvers.

To include saved replies, add `threadMessages: new Map([[starterId, replies]])`
to `generateFromApiMessages`. The starter must have thread metadata or the
`HasThread` flag. Each reply's channel ID must match the starter ID. Supplied
replies work without a bot connection and follow the same export filters.

## Options

| Option                                     | Behavior                                                                                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `returnType`                               | `attachment` (default, a discord.js file payload), `buffer` or `string`                                                                 |
| `filename`                                 | Defaults to `transcript-{channel ID}.html` for file payloads                                                                            |
| `limit`                                    | Most recent messages before applying the filter. Defaults to all (`-1`). Zero exports an empty history.                                 |
| `before`, `after`                          | Exclusive Discord message ID boundaries                                                                                                 |
| `from`, `until`                            | Date objects, inclusive start and exclusive end                                                                                         |
| `threadLimit`                              | Opt into fetching up to this many messages per attached thread. Zero or omitted uses supplied data only.                                |
| `includeBots`, `includeSystemMessages`     | Both default to true. Exclusions apply before the limit, including in threads.                                                          |
| `strictThreads`, `onThreadIssue`           | Reject failed thread reads or report incomplete reads with `messageId`, `status` and `exported`. Intentional truncation stays nonfatal. |
| `showTopic`, `showEmbeds`, `showReactions` | Default to true. Embeds suppressed on Discord stay hidden.                                                                              |
| `groupWindowMs`                            | Group messages within seven minutes by default. Use zero to show every header.                                                          |
| `hour12`, `showSeconds`                    | Override the locale clock or show seconds in message timestamps.                                                                        |
| `filter`                                   | Synchronous or async predicate on channel messages and thread replies after range and limit checks                                      |
| `onProgress`, `signal`                     | Channel page progress and cooperative cancellation with an AbortSignal                                                                  |
| `theme`                                    | `dark` (default), `ash`, `darker`, `onyx` or `light`                                                                                    |
| `title`, `status`, `language`, `timeZone`  | Heading, status, date locale (default en) and zone (default UTC)                                                                        |
| `poweredBy`, `footerText`                  | CordKit credit (default true) and text with `{number}` and `{s}` substitutions                                                          |
| `favicon`                                  | `guild` (default), an HTTP(S) URL or false                                                                                              |
| `search`, `showParticipants`               | Local search and an expandable participant list with counts, both off by default                                                        |
| `callbacks`                                | Async or synchronous `resolveUser`, `resolveRole` and `resolveChannel` by ID, plus `resolveImageSrc(attachment, message)`               |

Name callbacks return a label or a Discord entity. `resolveImageSrc` returns
an HTTP(S) URL, undefined to keep the original URL, or null to omit the attachment.
This decision also applies to matching upload IDs, proxy URLs, embeds, galleries
and link buttons in that message. A removed upload leaves its button inactive.
Text entered by a user, including pasted URLs and custom labels, is preserved.
Filter the whole message when that text is sensitive.

Component link previews and inline audio use the archive renderer. Search for
`has:embed has:audio` to find messages containing both an embed and audio.
For an offline thumbnail, `callbacks.resolveVideoPoster(attachment, message)` can
return a JPEG as a `Uint8Array` up to 512 KiB. It is called for non-spoiler videos.
Without a poster, the media list requests a frame from the video as it scrolls into
view. The play icon remains visible if the source is unavailable.
Replies link to included messages. A standalone thread can be passed directly
to `createTranscript`. With a positive `threadLimit`, both Discord entry points
can fetch replies. The exporter checks the parent ID before reading an uncached
thread. Inaccessible or partial histories are labelled in the file. A missing
thread does not stop the rest of the export. Provide `thread.messages` as an
array or collection when working offline. An unfiltered metadata-only thread
may use `thread.preview`. Ephemeral messages are excluded. Date and ID bounds
apply to replies too. Forwarded snapshots lack source identities and are omitted
when filtering by predicate, ID, bot or system status. Date filters use the snapshot timestamp.

Set `callbacks.resolveMember(id)` for names and role colors. It runs once per author
per export. For example, return `guild.members.cache.get(id)` or fetch missing
members in your own callback, handling unavailable users. Role and channel
resolvers can read `guild.roles.cache` and `guild.channels.cache`.
Use `callbacks.resolveTextPreview(attachment, message)` for text files up to
32 KiB. Only supply trusted callbacks. Bound remote downloads and timeouts in
your application. The preview is escaped before it is included in the file.

Replies, command headers, forwarded snapshots, polls, voice messages, files and
galleries use the same React components as Showcase. Audio playback and media
spoilers use a small inline script. Menus open so readers can inspect the options captured in the export. Voting, select values and bot actions retain their archived state.
Set `profiles: true` to open an author's display name, username and available ID
with a native HTML popover. The server renders these cards directly into the
document. Supply optional bio, membership date, roles and banner color via
`callbacks.resolveProfile(message)`. With search enabled, use `from:olek` or
`od:olek` to match a full display name, username or ID. For names with spaces, use `od:ZombieBot Test`. To combine an author with message text, quote the name, as in `od:"ZombieBot Test" whitelist`. The content filter shows messages with archived media or attachments. The header links to threads and pinned messages present in the export.

Combine search terms with spaces. All conditions must match the same channel entry.
For example, `from:"ZombieBot Test" has:embed is:pinned after:2026-03-01`.
Use `before:`, `after:` (exclusive) and `on:` with YYYY-MM-DD in the export time zone.
Supported `has:` values are `image`, `audio`, `video`, `file`, `embed`, `poll`, `reaction`,
`link`, `code` and `thread`. Use `is:` with `bot`, `user`, `pinned`, `edited`, `reply` or
`system`. Thread panels are excluded from the parent message's search text.

## Archive images and offline playback

Set `saveImages: true` to inline raster images from the Discord CDN and Discord
media proxies, including avatars, posters and the favicon. The default limits are
8 MiB per download, 32 MiB of embedded image bytes before base64 encoding and
10 seconds per request. Repeated URLs are fetched once per export.

Pass an options record to set `maxBytes`, `totalBytes`, `timeoutMs`,
`onError(url, error)` or `fallback` (`link` by default, `omit` or `throw`).
Optional `compression: { width: 1280, quality: 80 }` uses the sharp peer package
to create WebP images. Animated originals are preserved by default.

Set `saveMedia: true` to include audio and video players and their posters in the
HTML. Both options are off by default. For a strict export, fail when a requested
resource cannot be embedded. Ordinary file links and external links remain URLs.

```ts
import { createTranscript, embedTranscriptAssets } from '@cordkit/transcripts';

const offline = {
	saveImages: { fallback: 'throw' },
	saveMedia: { maxBytes: 32 * 1024 * 1024, totalBytes: 96 * 1024 * 1024, fallback: 'throw' },
} as const;
const file = await createTranscript(channel, offline);
const updatedHtml = await embedTranscriptAssets(previouslyExportedHtml, offline);
```

`embedTranscriptAssets` accepts trusted CordKit HTML and skips already embedded
data. It preserves scripts and does not sanitize untrusted documents. Run it
before signed media links expire. Downloads require HTTPS on cdn.discordapp.com,
media.discordapp.net or the /external/ path on images-ext-1.discordapp.net and
images-ext-2.discordapp.net. Redirects are rejected. The source must have a supported
media content type. Playback depends on browser codec support.

Audio and video share a separate budget of 32 MiB per file, 96 MiB overall and
30 seconds per download by default. Set `audio: false` or `video: false` inside
`saveMedia` to skip one kind. The same fallback policies as images apply.
Base64 adds about a third to the embedded bytes. Anyone with the file can keep the
recordings even after Discord links expire.

## Choosing a delivery format

Use `mode` with `createTranscript`, `generateFromMessages` or `generateFromApiMessages`.
Omit it to preserve the original `saveImages` and `saveMedia` behavior.
To convert a trusted HTML export, call `packageTranscript(html, options)`.
This helper defaults to offline HTML and returns `{ buffer, format, report }`.

| Mode      | Output                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------- |
| `online`  | HTML with existing image and player URLs. No asset downloads.                                      |
| `offline` | Single HTML with supported images, video, posters and audio embedded.                              |
| `archive` | ZIP with `index.html` and one copy of each unique media file in `assets/`. Extract before opening. |
| `hosted`  | HTML referencing assets uploaded through the configured adapter.                                   |
| `hybrid`  | HTML with assets larger than `storage.uploadAbove` uploaded. Default threshold is 2 MiB.           |
| `auto`    | Try offline HTML, then ZIP, then upload largest assets first only if storage is configured.        |

```ts
import { createTranscript } from '@cordkit/transcripts';
import { ffmpegCompression } from '@cordkit/transcripts/compression/ffmpeg';

const file = await createTranscript(channel, {
	mode: 'auto',
	maxOutputBytes: 8 * 1024 * 1024,
	saveImages: { compression: 'auto' },
	saveMedia: {
		transform: ffmpegCompression({
			video: { maxHeight: 720, crf: 26 },
			audio: { bitrate: 64 },
		}),
	},
	onReport(report) {
		console.log(report.mode, report.uniqueAssets, report.outputBytes);
	},
});
```

Set the byte limit to your actual delivery budget. A result over the limit throws a
`RangeError`. ZIP and auto modes require the default attachment or `returnType: 'buffer'`.
The report counts original HTML bytes, source media bytes, unique processed bytes,
references, failed resources, uploaded keys and final bytes. Processing is in memory.
Limit concurrent exports and run conversions in a resource-limited worker for large channels.

Packaging modes default to strict downloads. Use `saveImages: false`, `saveMedia: false`
or their individual options to limit what is collected. `fallback: 'link'` can leave
remote dependencies. Ordinary file downloads and external links remain URLs.
Repeated player and image sources in compact HTML use a short inline script.
Use `deduplicate: false` for script-blocking readers or choose ZIP for static media paths.

### Optional compression

Install `sharp` for image compression. The automatic preset uses WebP at quality 82,
limits width to 1920 pixels and keeps the original when conversion would increase size.
Small images and animations are preserved. For manual tuning, use
`compression: { format: 'avif', width: 1280, quality: 75 }`. Set
`preserveAnimation: false` only if a static frame is acceptable.

Install FFmpeg separately for media conversion. The adapter uses the local executable
or a trusted `executable` path. It encodes H.264 MP4 video and Ogg Opus audio and keeps
a smaller original. Audio bitrate is in kbps. Set `audio: false` or `video: false`
inside `ffmpegCompression` to skip conversion for that kind. The default timeout is
60 seconds per file. Omit both compression settings when exact original bytes matter.

### Private storage

Install `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` only for the S3 adapter.
For Cloudflare R2, configure the client with the account endpoint and region `auto`.
Provide credentials through your server's credential provider.

```ts
import { S3Client } from '@aws-sdk/client-s3';
import { s3Storage } from '@cordkit/transcripts/storage/s3';

const adapter = s3Storage({
	client: new S3Client({ region: 'auto', endpoint: process.env.R2_ENDPOINT }),
	bucket: 'private-tickets',
	prefix: 'tickets/' + channel.id,
	expiresIn: 3600,
});
const file = await createTranscript(channel, {
	mode: 'hybrid',
	storage: { adapter, uploadAbove: 2 * 1024 * 1024 },
});
```

Keep the bucket private. Anyone holding a signed URL can use it until expiry.
The default URL lifetime is one hour. Expiry does not delete stored objects.
Use a bucket lifecycle policy for retention or call `adapter.delete(key)`.
For durable access, supply `resolveUrl(key)` returning an authenticated HTTPS route.
Serve user media from a separate origin. Never embed credentials in the archive.

For local storage, import `localStorage` from `@cordkit/transcripts/storage/local`
and supply `{ directory, baseUrl }`. Your application serves that directory over HTTPS.
A custom `TranscriptStorage` must implement `upload(file)` returning a new
`{ key, url }` and `delete(key)`. If an export fails, CordKit requests deletion of
all keys returned by the adapter during that export. Use unique keys per upload.

Hosted modes upload media only. To share the complete archive as a single download,
generate an archive first and explicitly call the adapter.

```ts
const archive = await createTranscript(channel, { mode: 'archive' });
const download = await adapter.upload({
	name: archive.name,
	contentType: 'application/zip',
	bytes: archive.attachment,
});
```

## Export a prepared ticket

```ts
import { writeFile } from 'node:fs/promises';
import { renderTicketTranscript } from '@cordkit/transcripts';

const html = await renderTicketTranscript({
	id: '0142',
	channel: 'ticket-0142',
	subject: 'Setup help',
	status: 'Resolved',
	entries: [
		{ kind: 'date', id: 'day-1', label: '27 December 2026' },
		{
			kind: 'message',
			id: 'msg-1',
			author: 'Maja',
			timestamp: '14:31',
			content: 'The /help command is missing.',
		},
	],
});

await writeFile('ticket-0142.html', html);
```

Entries are written in the order supplied. Use `kind: 'system'` for ticket events
and `kind: 'message'` for ordinary or bot messages. Message text is rendered as
plain text. The optional `components` field accepts CordKit Components V2, including
Text Display blocks with Discord Markdown.

The caller supplies the history, date labels and timestamps. Pass `theme`, `search`,
`saveImages`, `saveMedia`, `signal` and a custom `favicon` as the second argument.

## Limits and privacy

Every reader can inspect hidden spoilers and embedded metadata. Search controls
do not redact content. Review participant profiles, filenames, thread titles,
the channel topic and forwarded messages before sharing. Only provide trusted
React nodes to the prepared-ticket API. Treat the finished HTML as an active
document. Serve private archives from an isolated origin or as downloads.

External media can expire. Save images or use controlled storage for long-term
retention. Without an explicit mode, the image budget counts repeated downloads
per occurrence in the document. Packaging modes count unique processed assets
before base64 encoding. Remote posters use the image budget if enabled and
otherwise share the video budget. Use `fallback: 'throw'` to fail on missing
assets and `signal` to cancel between Discord requests or during asset downloads.

For large channels start with 1,000 messages, measure memory on your own
workload, then adjust. Use adjacent half-open date ranges to split archives.
In a local Chromium test with search enabled, 10,000 synthetic text messages
produced 4.9 MB of HTML and the Node process peaked near 300 MiB. Media,
code highlighting and profiles can substantially increase those figures.

## Examples

From the [CordKit repository](https://github.com/CordKit/cordkit), run `bun run --cwd examples/transcripts demo:transcript` for a prepared ticket
or `bun run --cwd examples/transcripts demo:archive` for a simulated channel.
The extended demo uses bundled artwork and local media clips from `docs/public/examples/media/`.
Neither example needs credentials.

## Protect identities

Pass `anonymize: true` to replace authors with per-export aliases and message IDs with sequential
IDs. This removes message text, original filenames, channel metadata, times, avatars, profiles,
rich content and thread bodies. Explicit attachment filenames are replaced with a generic name.
The order of messages and repeated authors remain visible.

```ts
const archive = await createTranscript(channel, { anonymize: true });
const reviewCopy = await createTranscript(channel, {
	anonymize: { keepText: true, redact: ['Project Orion', 'Case #42'] },
});
```

With `keepText`, the exporter retains plain text and masks known author names, literal phrases
(case-insensitive), Discord mentions, long numeric IDs, HTTP(S) links and email-like strings.
A stream only knows names seen through the current batch. Free text can still identify people.
Review the result before sharing. Prepared entries use string `content` only. Rich JSX is omitted.

## Stream large histories

```ts
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { streamChannelTranscript } from '@cordkit/transcripts';

const chunks = streamChannelTranscript(channel, { batchSize: 100, search: true });
await pipeline(chunks, createWriteStream('history.html', { flags: 'wx' }));
```

Use `streamTranscript(rows, channel, options)` for a sync or async iterable of unique messages,
oldest first, ordered by ID for ties. For a discord.js channel, `streamChannelTranscript` requests
uncached pages of up to 100 messages with the `after` cursor. Both yield HTML strings as the
destination reads. Set `batchSize` from 1 to 1000 (default 100), pass an AbortSignal as `signal`
to cancel, or use `onProgress` to track the number rendered. Discard partial files after errors.

Memory depends on batch size, included thread replies and, for anonymized exports, distinct authors.
Grouping and reply previews are local to a batch. Streams keep media URLs and omit profiles,
global navigation indexes and footer totals. Use the buffered functions for embedded assets,
ZIP output or complete cross-message indexes.

## Timeline and result navigation

Enable `timeline: true` to include search, date range inputs, daily message counts and hourly
activity links. Times follow the configured time zone. The pin and attachment indicators count
messages. First and Last use the current filters. Save results TXT downloads the visible rows as
plain text and can include spoiler text. Use `from` and `until` at export time for a standalone
HTML archive limited to a range. A viewer filter does not remove data from the original HTML.

Pass `rememberPosition: true` to store the scroll offset on this device when the viewer closes.
Storage is optional and disabled for anonymized exports. Private browsing and local file restrictions
may prevent persistence. Prepared messages can supply `day` (YYYY-MM-DD) and `hour` (00 to 23).

## License

[MIT](./LICENSE)
