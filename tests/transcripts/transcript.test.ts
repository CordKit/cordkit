import { expect, test } from 'bun:test';
import { container, textDisplay } from '@cordkit/core';
import { renderTicketTranscript } from '@cordkit/transcripts';

test('exports an ordered ticket with escaped text and rendered Components V2', async () => {
	const html = await renderTicketTranscript({
		id: '142',
		channel: '#ticket-142',
		subject: 'Help <script>alert(1)</script>',
		language: 'pl',
		entries: [
			{ kind: 'date', id: 'date', label: '27 grudnia' },
			{
				kind: 'system',
				id: 'open',
				author: 'Maja',
				timestamp: '14:30',
				content: 'opened the ticket',
			},
			{
				kind: 'message',
				id: 'report',
				author: 'Maja',
				timestamp: '14:31',
				content: '<img src=x onerror=alert(1)>',
			},
			{
				kind: 'message',
				id: 'resolution',
				author: 'CordKit',
				timestamp: '14:42',
				bot: true,
				components: [container({ components: [textDisplay('**Resolved**')] })],
			},
		],
	});

	expect(html.startsWith('<!doctype html>')).toBe(true);
	expect(html).toContain('lang="pl"');
	expect(html).toContain('>#</span>ticket-142</span>');
	expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
	expect(html).not.toContain('<script');
	expect(html).not.toContain('<img src=x');
	expect(html).toContain('<strong>Resolved</strong>');
	expect(html).toContain('<style>');
	expect(html.indexOf('27 grudnia')).toBeLessThan(html.indexOf('opened the ticket'));
	expect(html.indexOf('data-zdc-message-id="report"')).toBeLessThan(
		html.indexOf('data-zdc-message-id="resolution"'),
	);
});
