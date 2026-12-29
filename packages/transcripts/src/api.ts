import type { APIMessage, APIMessageSnapshotFields, APIPoll, APIUser } from 'discord-api-types/v10';
import { MessageFlags } from 'discord-api-types/v10';
import type { DiscordMessageSource } from './discord';
import { isSystem } from './history';

function timestamp(value: string) {
	const ms = Date.parse(value);
	if (!Number.isFinite(ms)) throw new RangeError('Invalid Discord message timestamp.');
	return ms;
}
function user(value: APIUser) {
	const hash = value.avatar;
	const animated = hash?.startsWith('a_');
	return {
		id: value.id,
		username: value.username,
		displayName: value.global_name ?? value.username,
		bot: value.bot ?? false,
		...(value.primary_guild && {
			primaryGuild: {
				identityEnabled: value.primary_guild.identity_enabled ?? false,
				tag: value.primary_guild.tag ?? null,
			},
		}),
		...(hash &&
			/^(?:a_)?[a-f0-9]+$/i.test(hash) &&
			/^\d+$/.test(value.id) && {
				displayAvatarURL: () =>
					`https://cdn.discordapp.com/avatars/${value.id}/${hash}.${animated ? 'gif' : 'webp'}`,
			}),
	};
}

function pollData(poll: APIPoll): NonNullable<DiscordMessageSource['poll']> {
	const votes = new Map(poll.results?.answer_counts.map((entry) => [entry.id, entry]));
	return {
		question: { text: poll.question.text ?? null },
		allowMultiselect: poll.allow_multiselect,
		resultsFinalized: poll.results?.is_finalized ?? false,
		expiresAt: poll.expiry ? new Date(poll.expiry) : null,
		answers: poll.answers.map(({ answer_id, poll_media }) => {
			const result = votes.get(answer_id);
			return {
				id: answer_id,
				text: poll_media.text ?? null,
				emoji: poll_media.emoji ?? null,
				voteCount: result?.count ?? 0,
				selected: result?.me_voted ?? false,
			};
		}),
	};
}

// Select only fields used by the viewer. Never traverse referenced_message:
// it can contain a deleted, filtered or cross-channel message.
function body(data: APIMessageSnapshotFields) {
	return {
		createdTimestamp: timestamp(data.timestamp),
		content: data.content,
		flags: { bitfield: data.flags ?? 0 },
		attachments: data.attachments.map((item) => ({
			id: item.id,
			proxyURL: item.proxy_url,
			url: item.url,
			name: item.filename,
			size: item.size,
			contentType: item.content_type ?? null,
			width: item.width ?? null,
			height: item.height ?? null,
			duration: item.duration_secs ?? null,
			waveform: item.waveform ?? null,
			description: item.description ?? null,
		})),
		embeds: data.embeds.map((embed) => ({
			...embed,
			components: embed.components?.map((component) => ({ toJSON: () => component })) ?? [],
			...(embed.audio && { audio: { ...embed.audio, proxyURL: embed.audio.proxy_url ?? null } }),
			...(embed.author && { author: { ...embed.author, iconURL: embed.author.icon_url ?? null } }),
			...(embed.footer && { footer: { ...embed.footer, iconURL: embed.footer.icon_url ?? null } }),
			...(embed.image?.proxy_url && { image: { ...embed.image, proxyURL: embed.image.proxy_url } }),
			...(embed.thumbnail?.proxy_url && {
				thumbnail: { ...embed.thumbnail, proxyURL: embed.thumbnail.proxy_url },
			}),
			...(embed.video?.proxy_url && { video: { ...embed.video, proxyURL: embed.video.proxy_url } }),
		})),
		components: data.components?.map((component) => ({ toJSON: () => component })) ?? [],
		stickers: (data.sticker_items ?? data.stickers ?? []).map((item) => ({
			id: item.id,
			name: item.name,
			format: item.format_type,
		})),
	};
}

export function fromApiMessage(data: APIMessage): DiscordMessageSource {
	const thread = data.thread;
	const users = new Map(data.mentions.map((value) => [value.id, user(value)]));
	const channels = new Map(data.mention_channels?.map((value) => [value.id, value]));
	return {
		...body(data),
		id: data.id,
		type: data.type,
		system: isSystem(data),
		author: user(data.author),
		editedTimestamp: data.edited_timestamp ? timestamp(data.edited_timestamp) : null,
		pinned: data.pinned,
		mentions: { users, channels, roles: new Map<string, { name: string }>() },
		...(data.message_reference && {
			reference: {
				deleted: data.referenced_message === null,
				messageId: data.message_reference.message_id,
				channelId: data.message_reference.channel_id,
			},
		}),
		hasThread: Boolean((data.flags ?? 0) & MessageFlags.HasThread),
		...(thread &&
			'message_count' in thread &&
			thread.name && { thread: { name: thread.name, messageCount: thread.message_count ?? null } }),
		...(data.interaction && {
			interaction: { commandName: data.interaction.name, user: user(data.interaction.user) },
		}),
		...(data.interaction_metadata && {
			interactionMetadata: {
				type: data.interaction_metadata.type,
				user: user(data.interaction_metadata.user),
			},
		}),
		...(data.message_snapshots && {
			messageSnapshots: data.message_snapshots.map((snapshot) => body(snapshot.message)),
		}),
		...(data.reactions?.length && {
			reactions: {
				cache: data.reactions.map((item) => ({
					count: item.count,
					emoji: item.emoji,
					me: item.me,
				})),
			},
		}),
		...(data.poll && { poll: pollData(data.poll) }),
	};
}
