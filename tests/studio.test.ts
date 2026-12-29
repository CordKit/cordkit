import { expect, test } from 'bun:test';
import { defineTheme, themeContrast, themeVariables } from '@cordkit/core';
import { renderTicketTranscript } from '@cordkit/transcripts';
import {
	buildNewDoc,
	canAddTo,
	canDeleteAt,
	createBlankDoc,
	duplicateNode,
	emptyTemplates,
	generate,
	get,
	getAddContext,
	isEmptyDoc,
	issues,
	migrate,
	move,
	nodes,
	palette,
	parseProject,
	planMove,
	record,
	setButtonStyle,
	setMenuActionItemStyle,
	templates,
} from '../docs/src/studio/model';

test('custom theme tokens are validated and applied to ticket HTML', async () => {
	const theme = defineTheme({
		extends: 'dark',
		colors: { text: '#ffffff', background: '#000000' },
		spacing: { padding: 22 },
	});
	expect(themeContrast(theme).text).toBe(21);
	expect(themeVariables(theme)['--zdc-padding']).toBe('22px');
	expect(() => defineTheme({ extends: 'light', colors: { text: 'red;url(1)' } })).toThrow();
	expect(() =>
		defineTheme({ extends: 'dark', typography: { fontFamily: 'foo; color:red' } }),
	).toThrow();
	const html = await renderTicketTranscript(
		{ channel: 'demo', id: '1', subject: 'test', entries: [] },
		{ theme },
	);
	expect(html).toContain('--zdc-padding:22px');
});
test('Studio templates round trip through project JSON and validate', () => {
	for (const doc of Object.values(templates)) {
		expect(issues(doc)).toEqual([]);
		expect(parseProject(generate(doc, 'Project', { extends: 'dark' }))).toEqual(doc);
	}
	const clean = parseProject(
		JSON.stringify({
			author: { username: 'X' },
			id: '42',
			flags: 32768,
			components: [{ type: 10, content: 'Demo' }],
			embeds: [],
			content: '',
		}),
	);
	expect(clean).toEqual({ flags: 32768, components: [{ type: 10, content: 'Demo' }] });
	expect(() => parseProject('{"__proto__":{}}')).toThrow();
	expect(generate({ content: '</script><script>bad' }, 'HTML', {})).not.toContain(
		'</script><script>',
	);
});
test('Studio editing moves layers safely and migrates legacy embeds', () => {
	const source = templates['Support desk'];
	if (!source) throw Error('Missing template');
	const branch = ['components', 0, 'components'];
	const moved = move(source, [...branch, 0], branch, 2);
	expect(get(moved, [...branch, 0, 'type'])).toBe(14);
	expect(get(source, [...branch, 0, 'type'])).toBe(10);
	expect(move(source, ['components', 0], branch, 1)).toBe(source);
	const converted = migrate({
		embeds: [{ title: 'News', thumbnail: { url: 'https://example.com/image.jpg' } }],
	});
	expect(issues(converted.message)).toEqual([]);
	expect(nodes(converted.message)[1]?.item.content).toBe('## News');
	expect(converted.warnings.length).toBeGreaterThan(0);
});
test('Studio palette generates valid components for each supported location', () => {
	for (const [name, value] of Object.entries(palette())) {
		if (name === 'Embed') continue;
		if (!record(value)) throw Error(name);
		const doc =
			value.type === 18
				? { title: 'Test', custom_id: 'form', components: [value] }
				: {
						flags: 32768,
						components: [
							value.type === 2 || value.type === 25 ? { type: 1, components: [value] } : value,
						],
					};
		expect(issues(doc), name).toEqual([]);
	}
});

test('Studio supports URL buttons and safe button/menu style switching', () => {
	const interactiveBtn = { type: 2, style: 1, label: 'Continue', custom_id: 'btn_1' };
	const asLink = setButtonStyle(interactiveBtn, 5);
	expect(asLink.style).toBe(5);
	expect(asLink.custom_id).toBeUndefined();
	expect(asLink.url).toBe('https://discord.com');
	expect(issues({ flags: 32768, components: [{ type: 1, components: [asLink] }] })).toEqual([]);

	const asPremium = setButtonStyle(asLink, 6);
	expect(asPremium.style).toBe(6);
	expect(asPremium.url).toBeUndefined();
	expect(asPremium.label).toBeUndefined();
	expect(typeof asPremium.sku_id).toBe('string');
	expect(issues({ flags: 32768, components: [{ type: 1, components: [asPremium] }] })).toEqual([]);

	const backToDanger = setButtonStyle(asPremium, 4);
	expect(backToDanger.style).toBe(4);
	expect(backToDanger.sku_id).toBeUndefined();
	expect(typeof backToDanger.custom_id).toBe('string');
	expect(backToDanger.label).toBe('Action');
	expect(issues({ flags: 32768, components: [{ type: 1, components: [backToDanger] }] })).toEqual(
		[],
	);

	const menuItem = { type: 26, custom_id: 'act_1', label: 'Docs' };
	const linkMenuItem = setMenuActionItemStyle(menuItem, 3);
	expect(linkMenuItem.custom_id).toBeUndefined();
	expect(linkMenuItem.url).toBe('https://discord.com');
});

test('Studio blocks invalid configurations and handles smart component moves', () => {
	const doc = {
		flags: 32768,
		components: [
			{
				type: 17,
				components: [
					{ type: 10, content: 'Intro' },
					{
						type: 1,
						components: [
							{ type: 2, style: 1, label: 'One', custom_id: 'b1' },
							{ type: 2, style: 5, label: 'Docs', url: 'https://discord.com' },
						],
					},
					{
						type: 1,
						components: [{ type: 2, style: 2, label: 'Solo', custom_id: 'b3' }],
					},
				],
			},
			{
				type: 17,
				components: [{ type: 10, content: 'Second container' }],
			},
		],
	};

	// Cannot nest a Container inside another Container (smartly resolves to sibling reorder at root)
	const containerCheck = canAddTo(doc, ['components', 0, 'components'], {
		type: 17,
		components: [{ type: 10, content: 'Nested' }],
	});
	expect(containerCheck.ok).toBe(false);

	const containerMove = planMove(doc, ['components', 1], ['components', 0], 'inside');
	expect(containerMove.ok).toBe(true);
	expect(issues(containerMove.next ?? doc)).toEqual([]);

	// Cannot drop TextDisplay into an ActionRow
	const badTextMove = planMove(
		doc,
		['components', 0, 'components', 0],
		['components', 0, 'components', 1, 'components', 0],
		'before',
	);
	expect(badTextMove.ok).toBe(false);

	// Smart auto-wrap: moving one button from a 2-button ActionRow into Container wraps it in a new ActionRow
	const buttonToContainer = planMove(
		doc,
		['components', 0, 'components', 1, 'components', 1],
		['components', 0, 'components', 0],
		'before',
	);
	expect(buttonToContainer.ok).toBe(true);
	expect(issues(buttonToContainer.next ?? doc)).toEqual([]);
	expect(get(buttonToContainer.next, ['components', 0, 'components', 0, 'type'])).toBe(1);
	expect(
		get(buttonToContainer.next, ['components', 0, 'components', 0, 'components', 0, 'style']),
	).toBe(5);

	// Smart auto-prune: moving the solo button from ActionRow 2 into ActionRow 1 removes the empty ActionRow
	const mergeButtons = planMove(
		doc,
		['components', 0, 'components', 2, 'components', 0],
		['components', 0, 'components', 1],
		'inside',
	);
	expect(mergeButtons.ok).toBe(true);
	expect(issues(mergeButtons.next ?? doc)).toEqual([]);
	expect(get(mergeButtons.next, ['components', 0, 'components', 1, 'components'])).toHaveLength(3);
	expect(get(mergeButtons.next, ['components', 0, 'components'])).toHaveLength(2);

	// Cannot delete the last child of a Container or ActionRow
	expect(canDeleteAt(doc, ['components', 1, 'components', 0]).ok).toBe(false);
	expect(canDeleteAt(doc, ['components', 0, 'components', 2, 'components', 0]).ok).toBe(false);
	expect(canDeleteAt(doc, ['components', 0, 'components', 1, 'components', 0]).ok).toBe(true);

	// ActionRow with select menu blocks adding buttons
	const selectRowDoc = {
		flags: 32768,
		components: [
			{
				type: 1,
				components: [
					{
						type: 3,
						custom_id: 'sel_1',
						options: [{ label: 'A', value: 'a' }],
					},
				],
			},
		],
	};
	const addCtx = getAddContext(selectRowDoc, ['components', 0]);
	expect(addCtx.options.every((o) => !o.enabled)).toBe(true);

	// Empty templates and Clear produce clean empty canvases that become valid on first add
	for (const [name, sample] of Object.entries(emptyTemplates)) {
		expect(isEmptyDoc(sample), name).toBe(true);
		const ctx = getAddContext(sample, []);
		const firstOption = ctx.options[0];
		if (!firstOption) throw Error(`Missing add option for ${name}`);
		expect(firstOption.enabled, name).toBe(true);
		expect(parseProject(generate(sample, 'Project', { extends: 'dark' }))).toEqual(sample);
	}
	for (const sample of [
		templates['Support desk'],
		templates['Classic embed'],
		templates['Feedback form'],
	]) {
		if (!sample) throw Error('Missing template');
		const blank = createBlankDoc(sample);
		expect(isEmptyDoc(blank)).toBe(true);
	}

	// Duplicate option generates unique value
	const opts = [{ label: 'General', value: 'general' }];
	const firstOpt = opts[0];
	if (!firstOpt) throw Error('Missing option');
	const dupOpt = duplicateNode(firstOpt, opts);
	expect(dupOpt.value).not.toBe('general');

	// Embed fields cannot be dropped as top-level embeds (and empty embeds are flagged)
	const classicDoc = {
		embeds: [
			{
				title: 'First embed',
				fields: [{ name: 'When', value: 'Friday', inline: false }],
			},
			{ title: 'Second embed' },
		],
	};
	const badFieldMove = planMove(classicDoc, ['embeds', 0, 'fields', 0], ['embeds', 0], 'before');
	expect(badFieldMove.ok).toBe(false);
	expect(badFieldMove.reason).toContain('Embed');
	const validFieldMove = planMove(classicDoc, ['embeds', 0, 'fields', 0], ['embeds', 1], 'inside');
	expect(validFieldMove.ok).toBe(true);
	expect(issues(validFieldMove.next ?? classicDoc)).toEqual([]);
	expect(issues({ embeds: [{}] }).length).toBeGreaterThan(0);

	// Interactive new message builder creates valid combinations (including classic content + embed + URL button)
	const classicCombo = buildNewDoc({
		mode: 'classic',
		blocks: ['content', 'embed', 'urlButton'],
	});
	expect(typeof classicCombo.content).toBe('string');
	expect(Array.isArray(classicCombo.embeds)).toBe(true);
	expect(Array.isArray(classicCombo.components)).toBe(true);
	expect(issues(classicCombo)).toEqual([]);

	const v2Combo = buildNewDoc({
		mode: 'v2',
		blocks: ['container', 'text', 'collapsible', 'urlButton'],
	});
	expect(issues(v2Combo)).toEqual([]);

	const modalCombo = buildNewDoc({
		mode: 'modal',
		blocks: ['input', 'dropdown', 'color'],
		modalTitle: 'Bug report',
	});
	expect(modalCombo.title).toBe('Bug report');
	expect(issues(modalCombo)).toEqual([]);
});

test('Studio enforces Classic vs Components V2 vs Modal Discord API rules across every option', () => {
	// 1. Classic message: OverflowMenu is forbidden in palette, canAddTo, and validation
	const classicWithRow = {
		content: 'Classic message',
		embeds: [{ title: 'Notice' }],
		components: [
			{
				type: 1,
				components: [{ type: 2, style: 5, label: 'Open link', url: 'https://discord.com' }],
			},
		],
	};
	expect(issues(classicWithRow)).toEqual([]);

	const classicRowCtx = getAddContext(classicWithRow, ['components', 0]);
	expect(classicRowCtx.options.map((o) => o.key)).toEqual(['Button', 'LinkButton']);
	expect(canAddTo(classicWithRow, ['components', 0, 'components'], palette().Overflow).ok).toBe(
		false,
	);
	expect(
		canAddTo(classicWithRow, ['components'], { type: 1, components: [palette().Overflow] }).ok,
	).toBe(false);

	const invalidClassicWithOverflow = {
		content: 'Classic message',
		components: [
			{
				type: 1,
				components: [
					{ type: 2, style: 5, label: 'Open link', url: 'https://discord.com' },
					palette().Overflow,
				],
			},
		],
	};
	const overflowErrors = issues(invalidClassicWithOverflow);
	expect(overflowErrors.some((e) => e.includes('OverflowMenu'))).toBe(true);

	// Converting classic with OverflowMenu to V2 makes it valid
	const migratedOverflow = migrate(invalidClassicWithOverflow);
	expect(issues(migratedOverflow.message)).toEqual([]);

	// Classic root palette offers all 5 select types (including Mentions) and every enabled option yields a valid message
	const classicRootCtx = getAddContext({ embeds: [{ title: 'Start' }] }, []);
	expect(classicRootCtx.options.map((o) => o.key)).toContain('Mentions');
	for (const opt of classicRootCtx.options) {
		if (!opt.enabled) continue;
		const doc =
			opt.targetPath[0] === 'content'
				? { content: opt.create() }
				: { [String(opt.targetPath[0])]: [opt.create()] };
		expect(issues(doc), `Classic option ${opt.key}`).toEqual([]);
	}

	// Classic rejects > 5 ActionRows and empty embed field name/value
	const sixActionRows = {
		components: Array.from({ length: 6 }, (_, i) => ({
			type: 1,
			components: [{ type: 2, style: 1, label: `Btn ${i}`, custom_id: `btn_${i}` }],
		})),
	};
	expect(issues(sixActionRows).some((e) => e.includes('at most 5 Action Rows'))).toBe(true);
	expect(
		issues({ embeds: [{ title: 'Ok', fields: [{ name: '', value: 'Val' }] }] }).length,
	).toBeGreaterThan(0);

	// 2. Components V2: ActionRow allows Button, URL Button, AND OverflowMenu
	const v2Doc = {
		flags: 32768,
		components: [
			{
				type: 1,
				components: [{ type: 2, style: 1, label: 'Click', custom_id: 'v2_btn' }],
			},
		],
	};
	const v2RowCtx = getAddContext(v2Doc, ['components', 0]);
	expect(v2RowCtx.options.map((o) => o.key)).toEqual(['Button', 'LinkButton', 'Overflow']);
	expect(canAddTo(v2Doc, ['components', 0, 'components'], palette().Overflow).ok).toBe(true);

	// 3. Modal: all 12 modal options validate cleanly and selecting StringSelect/RadioGroup/CheckboxGroup exposes Add option
	const emptyModal = { title: 'Test modal', custom_id: 'test_modal', components: [] };
	const modalRootCtx = getAddContext(emptyModal, []);
	expect(modalRootCtx.options.length).toBe(12);
	for (const opt of modalRootCtx.options) {
		expect(opt.enabled, `Modal option ${opt.key}`).toBe(true);
		const single = { title: 'Test modal', custom_id: 'test_modal', components: [opt.create()] };
		expect(issues(single), `Modal option ${opt.key}`).toEqual([]);
	}

	const modalWithChoices = buildNewDoc({
		mode: 'modal',
		blocks: ['dropdown', 'radio', 'choices'],
		modalTitle: 'Choices modal',
	});
	expect(issues(modalWithChoices)).toEqual([]);
	for (const idx of [0, 1, 2]) {
		const ctx = getAddContext(modalWithChoices, ['components', idx, 'component']);
		expect(ctx.heading).toBe('Add option');
		expect(ctx.options[0]?.enabled).toBe(true);
	}

	// 4. discord.js 15 (@discordjs/builders) export imports directly from @discordjs/builders
	const v15Message = generate(v2Doc, 'discord.js 15 (@discordjs/builders)', { extends: 'dark' });
	expect(v15Message).toContain("import { createComponentBuilder } from '@discordjs/builders';");
	expect(v15Message).not.toContain('EmbedBuilder');

	const v15Classic = generate(classicWithRow, 'discord.js 15 (@discordjs/builders)', {
		extends: 'dark',
	});
	expect(v15Classic).toContain(
		"import { createComponentBuilder, EmbedBuilder } from '@discordjs/builders';",
	);

	const v15Modal = generate(modalWithChoices, 'discord.js 15 (@discordjs/builders)', {
		extends: 'dark',
	});
	expect(v15Modal).toContain("import { ModalBuilder } from '@discordjs/builders';");
});
