import { describe, expect, it } from 'bun:test';
import { createButton, createEmbed, createModal, createSelectMenu } from '@cordkit/core';

describe('createButton', () => {
	it('produces a valid button component JSON', () => {
		const button = createButton({ style: 1, label: 'Click me', customId: 'btn-1' });
		expect(button.type).toBe(2);
		expect(button.style).toBe(1);
		expect(button.label).toBe('Click me');
		expect(button.custom_id).toBe('btn-1');
	});

	it('omits undefined optional fields', () => {
		const button = createButton({ style: 2 });
		expect(button.type).toBe(2);
		expect(button.style).toBe(2);
		expect('label' in button).toBe(false);
		expect('custom_id' in button).toBe(false);
		expect('url' in button).toBe(false);
	});
});

describe('createSelectMenu', () => {
	it('produces a valid select menu component JSON', () => {
		const select = createSelectMenu({
			customId: 'select-1',
			options: [{ label: 'Option 1', value: 'opt1' }],
		});
		expect(select.type).toBe(3);
		expect(select.custom_id).toBe('select-1');
		expect(select.options).toHaveLength(1);
	});

	it('defaults type to 3 (string select)', () => {
		const select = createSelectMenu({ customId: 'test' });
		expect(select.type).toBe(3);
	});
});

describe('createModal', () => {
	it('produces a valid modal JSON', () => {
		const modal = createModal({
			title: 'Test Modal',
			customId: 'modal-1',
			components: [
				{
					type: 1,
					components: [
						{
							type: 4,
							custom_id: 'input-1',
							style: 1,
							label: 'Name',
						},
					],
				},
			],
		});
		expect(modal.title).toBe('Test Modal');
		expect(modal.custom_id).toBe('modal-1');
		expect(modal.components).toHaveLength(1);
	});
});

describe('createEmbed', () => {
	it('produces a valid embed JSON', () => {
		const embed = createEmbed({
			title: 'Hello',
			description: 'World',
			color: 0x5865f2,
		});
		expect(embed.title).toBe('Hello');
		expect(embed.description).toBe('World');
		expect(embed.color).toBe(0x5865f2);
	});

	it('omits undefined optional fields', () => {
		const embed = createEmbed({});
		expect('title' in embed).toBe(false);
		expect('description' in embed).toBe(false);
		expect('color' in embed).toBe(false);
	});
});
