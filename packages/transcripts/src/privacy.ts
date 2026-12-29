import type { DiscordMessageSource } from './discord';
import type { TicketTranscript, TranscriptEntry, TranscriptMessage } from './index';

export interface AnonymizeOptions {
	/** Plain text can contain identifying information. Review it before sharing. */
	keepText?: boolean;
	/** Additional literal phrases to mask, ignoring case. */
	redact?: readonly string[];
}

// Rebuild from an allowlist. Never serialize the original JSX, attachment URLs or metadata.
export class AnonymousArchive {
	private readonly aliases = new Map<string, number>();
	private readonly names = new Set<string>();
	private masks: RegExp[] = [];
	private maskedNames = -1;
	private sequence = 0;
	private readonly options: AnonymizeOptions;
	private readonly polish: boolean;

	constructor(options: boolean | AnonymizeOptions, language?: string) {
		this.options = typeof options === 'boolean' ? { keepText: false } : options;
		this.polish = language?.startsWith('pl') ?? false;
	}

	private prepareMasks() {
		if (!this.options.keepText || this.maskedNames === this.names.size) return;
		this.maskedNames = this.names.size;
		const terms = [...(this.options.redact ?? []), ...this.names]
			.filter(Boolean)
			.sort((a, b) => b.length - a.length);
		this.masks = [];
		for (let i = 0; i < terms.length; i += 128) {
			const literals = terms
				.slice(i, i + 128)
				.map((term) => term.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&'));
			this.masks.push(new RegExp(literals.join('|'), 'giu'));
		}
	}

	private message(key: string, text?: string): TranscriptMessage {
		const alias = this.aliases.get(key) ?? this.aliases.size + 1;
		this.aliases.set(key, alias);
		let content = this.polish ? '[ukryto]' : '[hidden]';
		if (this.options.keepText && text) {
			content = text.replace(/https?:\/\/\S+|<[@#:][^>\n]+>|[^\s@]+@[^\s@]+|\d{15,}/giu, '[...]');
			for (const mask of this.masks) content = content.replace(mask, '[...]');
		}
		return {
			kind: 'message',
			id: `m${++this.sequence}`,
			author: (this.polish ? 'Osoba ' : 'User ') + alias,
			timestamp: '',
			content,
		};
	}

	private ticket(entries: TranscriptEntry[]): TicketTranscript {
		return {
			id: 'archive',
			channel: this.polish ? 'rozmowa' : 'conversation',
			subject: this.polish ? 'Anonimowy zapis' : 'Anonymous transcript',
			language: this.polish ? 'pl' : 'en',
			entries,
		};
	}

	fromMessages(rows: readonly DiscordMessageSource[]) {
		if (this.options.keepText)
			for (const { author, member } of rows) {
				this.names.add(author.username);
				if (author.displayName) this.names.add(author.displayName);
				if (member?.displayName) this.names.add(member.displayName);
			}
		this.prepareMasks();
		return this.ticket(
			rows.map(({ author, content }) => this.message(author.id ?? author.username, content)),
		);
	}

	fromTicket(ticket: TicketTranscript) {
		const entries: TranscriptEntry[] = [];
		if (this.options.keepText)
			for (const entry of ticket.entries) {
				if (entry.kind === 'date') continue;
				this.names.add(entry.author);
				if (entry.username) this.names.add(entry.username);
				if (entry.kind === 'message' && entry.profile) this.names.add(entry.profile.username);
			}
		this.prepareMasks();
		for (const entry of ticket.entries) {
			if (entry.kind === 'date' || (entry.kind === 'message' && entry.ephemeral)) continue;
			const profile = entry.kind === 'message' ? entry.profile : undefined;
			entries.push(
				this.message(
					entry.authorId ?? profile?.id ?? entry.username ?? entry.author,
					typeof entry.content === 'string' ? entry.content : undefined,
				),
			);
		}
		return this.ticket(entries);
	}
}
