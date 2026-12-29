import { componentsV2Message } from '@cordkit/core';
import type { PlaygroundPreset, PreviewPayloadInput, PreviewRenderOptions } from './types';

export function presetPayload(preset: PlaygroundPreset): PreviewPayloadInput {
	return preset.mode === 'modal'
		? preset.modal
		: { ...componentsV2Message(preset.components), ...preset.message };
}

export function presetOptions(preset: PlaygroundPreset): PreviewRenderOptions {
	if (preset.mode === 'modal') {
		const { appName, appIcon } = preset;
		return { mode: preset.mode, ...(appIcon && { appIcon }), ...(appName && { appName }) };
	}
	const { components, message, id, label, ...options } = preset;
	return options;
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function list(value: unknown, valid: (row: Record<string, unknown>) => boolean): boolean {
	return Array.isArray(value) && value.every((row: unknown) => record(row) && valid(row));
}
function textFields(row: Record<string, unknown>, ...keys: string[]): boolean {
	return keys.every((key) => row[key] === undefined || typeof row[key] === 'string');
}
function validEntry(row: Record<string, unknown>, depth = 0): boolean {
	if (depth > 8) return false;
	if (row.kind === 'date') return typeof row.label === 'string';
	if (row.kind === 'system') return typeof row.content === 'string' && textFields(row, 'author');
	if (
		!textFields(
			row,
			'author',
			'avatar',
			'content',
			'id',
			'botBadgeLabel',
			'timestampTitle',
			'editedLabel',
		)
	)
		return false;
	if ('components' in row && !list(row.components, (item) => typeof item.type === 'number'))
		return false;
	if (
		'embeds' in row &&
		!list(
			row.embeds,
			(embed) =>
				textFields(embed, 'title', 'description', 'url') &&
				(embed.fields === undefined ||
					list(
						embed.fields,
						(field) => typeof field.name === 'string' && typeof field.value === 'string',
					)) &&
				(embed.author === undefined ||
					(record(embed.author) && typeof embed.author.name === 'string')) &&
				(embed.footer === undefined ||
					(record(embed.footer) && typeof embed.footer.text === 'string')) &&
				[embed.image, embed.thumbnail].every(
					(media) => media === undefined || (record(media) && typeof media.url === 'string'),
				),
		)
	)
		return false;
	if (
		'attachments' in row &&
		!list(
			row.attachments,
			(file) =>
				typeof file.filename === 'string' &&
				typeof file.url === 'string' &&
				textFields(file, 'content_type', 'description', 'poster'),
		)
	)
		return false;
	if (
		'reactions' in row &&
		!list(
			row.reactions,
			(entry) =>
				typeof entry.emoji === 'string' ||
				(record(entry.emoji) &&
					typeof entry.emoji.name === 'string' &&
					typeof entry.emoji.url === 'string'),
		)
	)
		return false;
	if (
		'poll' in row &&
		(!record(row.poll) ||
			typeof row.poll.question !== 'string' ||
			!list(
				row.poll.answers,
				(answer) => typeof answer.text === 'string' && typeof answer.votes === 'number',
			))
	)
		return false;
	if (
		'thread' in row &&
		(!record(row.thread) ||
			typeof row.thread.name !== 'string' ||
			(row.thread.messages !== undefined &&
				!list(row.thread.messages, (item) => validEntry(item, depth + 1))))
	)
		return false;
	if ('forwarded' in row && (!record(row.forwarded) || typeof row.forwarded.content !== 'string'))
		return false;
	if ('command' in row && (!record(row.command) || typeof row.command.command !== 'string'))
		return false;
	if (
		'reply' in row &&
		(!record(row.reply) || !textFields(row.reply, 'author', 'content', 'avatar', 'targetMessageId'))
	)
		return false;
	if (
		'voice' in row &&
		(!record(row.voice) ||
			!textFields(row.voice, 'duration', 'src', 'title') ||
			[row.voice.waveform, row.voice.playbackRates].some(
				(values) =>
					values !== undefined && (!Array.isArray(values) || !values.every(Number.isFinite)),
			))
	)
		return false;
	return [
		'components',
		'content',
		'embeds',
		'attachments',
		'poll',
		'voice',
		'thread',
		'reactions',
		'forwarded',
		'command',
		'reply',
	].some((key) => key in row);
}
export function isPreviewPayload(value: unknown): value is PreviewPayloadInput {
	if (Array.isArray(value)) return list(value, (item) => typeof item.type === 'number');
	if (!record(value)) return false;
	if ('messages' in value) return list(value.messages, validEntry);
	if ('component' in value)
		return record(value.component) && Array.isArray(value.component.components);
	if (
		'custom_id' in value &&
		(!Array.isArray(value.components) ||
			typeof value.title !== 'string' ||
			typeof value.custom_id !== 'string')
	)
		return false;
	return validEntry(value);
}
export function parsePayloadString(raw: string): PreviewPayloadInput | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		return isPreviewPayload(parsed) ? parsed : null;
	} catch {
		return null;
	}
}
