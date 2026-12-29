import { describe, expect, it } from 'bun:test';
import {
	actionRow,
	assertValidComponentEmbed,
	assertValidMessageComponents,
	assertValidModalComponents,
	ButtonStyle,
	button,
	ComponentType,
	collapsible,
	collapsibleItem,
	colorPicker,
	componentEmbed,
	componentsV2Message,
	container,
	IS_COMPONENTS_V2,
	label,
	MenuActionItemStyle,
	mediaGallery,
	menuActionItem,
	modal,
	overflowMenu,
	overflowMenuGroup,
	SeparatorSpacing,
	section,
	separator,
	stringSelect,
	TextInputStyle,
	ThumbnailSize,
	textDisplay,
	textInput,
	thumbnail,
	UnfurledMediaItemContentScanMetadataFlag,
	ValidationIssueCode,
	validateComponentEmbed,
	validateMessageComponents,
	validateModalComponents,
} from '@cordkit/core';
import type {
	APICollapsibleComponent,
	APIColorPickerComponent,
	APIComponentEmbed,
	APIMenuActionItemComponent,
	APIOverflowMenuComponent,
	APIThumbnailComponent,
} from 'discord-api-types/v10';

describe('Components V2 builders and discord-api-types compatibility', () => {
	it('builds Collapsible with nested items matching APICollapsibleComponent', () => {
		const comp = collapsible({
			id: 10,
			items: [
				collapsibleItem({
					label: 'Server Rules',
					description: 'Expand to read all rules',
					expanded: true,
					components: [
						textDisplay('1. Be respectful\n2. No spam'),
						separator({ spacing: SeparatorSpacing.Small }),
						actionRow([
							button({
								style: ButtonStyle.Success,
								customId: 'accept_rules',
								label: 'Accept',
							}),
						]),
					],
				}),
			],
		});

		const apiShape: APICollapsibleComponent = {
			...comp,
			items: comp.items.map((item) => ({
				...item,
				components: [...item.components] as APICollapsibleComponent['items'][number]['components'],
			})),
		};

		expect(apiShape.type).toBe(ComponentType.Collapsible);
		expect(apiShape.type).toBe(24);
		expect(validateMessageComponents([comp]).success).toBe(true);
	});

	it('builds OverflowMenu and MenuActionItem matching API types', () => {
		const editItem = menuActionItem({
			customId: 'mod_edit',
			label: 'Edit',
			description: 'Edit this message',
		});
		const deleteItem = menuActionItem({
			style: MenuActionItemStyle.Danger,
			customId: 'mod_delete',
			label: 'Delete',
		});
		const docsItem = menuActionItem({
			style: MenuActionItemStyle.Link,
			url: 'discord://-/channels/123456789/987654321',
			label: 'Jump to log channel',
		});

		expect(
			menuActionItem({ customId: 'wave', label: 'Wave', emoji: { id: null, name: '👋' } }).emoji,
		).toEqual({ name: '👋' });
		expect(
			button({ style: ButtonStyle.Primary, customId: 'wave', emoji: { id: '123', name: null } })
				.emoji,
		).toEqual({ id: '123' });
		const apiItem: APIMenuActionItemComponent = editItem;
		expect(apiItem.type).toBe(ComponentType.MenuActionItem);
		expect(apiItem.type).toBe(26);

		const menu = overflowMenu({
			groups: [
				overflowMenuGroup({
					label: 'Moderation',
					components: [editItem, deleteItem],
				}),
				overflowMenuGroup({
					components: [docsItem],
				}),
			],
		});

		const apiMenu: APIOverflowMenuComponent = {
			...menu,
			groups: menu.groups.map((group) => ({
				...group,
				components: [...group.components],
			})),
		};
		expect(apiMenu.type).toBe(ComponentType.OverflowMenu);
		expect(apiMenu.type).toBe(25);

		const payload = componentsV2Message([
			container({
				accentColor: 0x5865f2,
				components: [
					section({
						components: [textDisplay('## Admin panel')],
						accessory: menu,
					}),
					actionRow([
						button({
							style: ButtonStyle.Primary,
							customId: 'refresh',
							label: 'Refresh',
						}),
						overflowMenu({
							groups: [
								overflowMenuGroup({
									components: [
										menuActionItem({
											customId: 'export_logs',
											label: 'Export logs',
										}),
									],
								}),
							],
						}),
					]),
				],
			}),
		]);

		expect(payload.flags & IS_COMPONENTS_V2).toBe(IS_COMPONENTS_V2);
		expect(() => assertValidMessageComponents(payload.components)).not.toThrow();
	});

	it('builds Thumbnail with ThumbnailSize and content_scan_metadata', () => {
		const thumb = thumbnail({
			media: {
				url: 'https://cdn.discordapp.com/embed/avatars/0.png',
				placeholder: null,
				content_type: 'image/png',
				content_scan_metadata: {
					flags: UnfurledMediaItemContentScanMetadataFlag.None,
				},
			},
			size: ThumbnailSize.Medium,
			description: 'Bot avatar',
			spoiler: false,
		});

		const apiThumb: APIThumbnailComponent = thumb;
		expect(apiThumb.size).toBe(ThumbnailSize.Medium);
		expect(apiThumb.size).toBe(3);

		const sec = section({
			components: [textDisplay('Profile summary')],
			accessory: thumb,
		});
		expect(validateMessageComponents([sec]).success).toBe(true);
	});

	it('builds ColorPicker inside a Label for modals matching APIColorPickerComponent', () => {
		const picker = colorPicker({
			customId: 'embed_accent',
			required: false,
			default: 0x5865f2,
		});

		const apiPicker: APIColorPickerComponent = picker;
		expect(apiPicker.type).toBe(ComponentType.ColorPicker);
		expect(apiPicker.type).toBe(28);
		expect(apiPicker.default).toBe(0x5865f2);

		const modalData = modal({
			title: 'Customize Embed',
			customId: 'embed_modal',
			components: [
				textDisplay('Pick your panel styling options below.'),
				label({
					label: 'Panel Accent Color',
					description: 'Displayed on the left border of the container.',
					component: picker,
				}),
				label({
					label: 'Panel Title',
					component: textInput({
						customId: 'embed_title',
						style: TextInputStyle.Short,
						placeholder: 'Welcome',
					}),
				}),
			],
		});

		expect(() => assertValidModalComponents(modalData.components)).not.toThrow();
	});

	it('builds and validates Component Embeds (EmbedType.Components)', () => {
		const embed = componentEmbed(
			container({
				accentColor: 0x22d3ee,
				components: [
					section({
						components: [textDisplay('## Release Notes')],
						accessory: button({
							style: ButtonStyle.Link,
							url: 'https://example.com/changelog',
							label: 'Read more',
						}),
					}),
					mediaGallery({
						items: [{ media: { url: 'https://cdn.discordapp.com/embed/avatars/1.png' } }],
					}),
				],
			}),
		);

		const apiEmbed = embed as unknown as APIComponentEmbed;
		expect(apiEmbed.component.type).toBe(ComponentType.Container);
		expect(() => assertValidComponentEmbed(embed)).not.toThrow();
	});
});

describe('Components V2 validation edge cases', () => {
	it('rejects nested Collapsible inside CollapsibleItem', () => {
		const nested = collapsible({
			items: [
				collapsibleItem({
					label: 'Outer',
					components: [
						collapsible({
							items: [
								collapsibleItem({
									label: 'Inner',
									components: [textDisplay('Forbidden')],
								}),
							],
						}) as unknown as ReturnType<typeof textDisplay>,
					],
				}),
			],
		});

		const result = validateMessageComponents([nested]);
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.issues.some((issue) => issue.code === ValidationIssueCode.InvalidParent)).toBe(
				true,
			);
		}
	});

	it('rejects OverflowMenu exceeding 8 total items across groups', () => {
		const makeItems = (prefix: string, count: number) =>
			Array.from({ length: count }, (_, idx) =>
				menuActionItem({
					customId: `${prefix}_${idx}`,
					label: `Action ${idx}`,
				}),
			);

		const tooMany = overflowMenu({
			groups: [
				overflowMenuGroup({ label: 'Group 1', components: makeItems('g1', 5) }),
				overflowMenuGroup({ label: 'Group 2', components: makeItems('g2', 4) }),
			],
		});

		const result = validateMessageComponents([actionRow([tooMany])]);
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(
				result.issues.some((issue) => issue.code === ValidationIssueCode.InvalidArrayLength),
			).toBe(true);
		}
	});

	it('rejects mixing OverflowMenu with Select in an ActionRow', () => {
		const mixed = {
			type: ComponentType.ActionRow,
			components: [
				overflowMenu({
					groups: [
						overflowMenuGroup({
							components: [menuActionItem({ customId: 'act_1', label: 'Act' })],
						}),
					],
				}),
				stringSelect({
					customId: 'sel_1',
					options: [{ label: 'One', value: 'one' }],
				}),
			],
		} as unknown as ReturnType<typeof actionRow>;

		const result = validateMessageComponents([mixed]);
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.issues.some((issue) => issue.code === ValidationIssueCode.InvalidParent)).toBe(
				true,
			);
		}
	});

	it('rejects total TextDisplay length above 4,000 characters across a message', () => {
		const result = validateMessageComponents([
			textDisplay('a'.repeat(2_500)),
			textDisplay('b'.repeat(2_000)),
		]);
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(
				result.issues.some((issue) => issue.code === ValidationIssueCode.TextLengthExceeded),
			).toBe(true);
		}
	});

	it('rejects out-of-range ColorPicker default and invalid ThumbnailSize', () => {
		const modalResult = validateModalComponents([
			label({
				label: 'Color',
				component: colorPicker({
					customId: 'bad_color',
					default: 0x1000000,
				}),
			}),
		]);
		expect(modalResult.success).toBe(false);

		const thumbResult = validateMessageComponents([
			section({
				components: [textDisplay('Hello')],
				accessory: thumbnail({
					media: { url: 'https://example.com/a.png' },
					size: 99 as ThumbnailSize,
				}),
			}),
		]);
		expect(thumbResult.success).toBe(false);
	});

	it('rejects non-link buttons in ComponentEmbed', () => {
		const invalidEmbed = componentEmbed({
			type: ComponentType.Container,
			components: [
				actionRow([
					button({
						style: ButtonStyle.Primary,
						customId: 'nope',
						label: 'Interactive',
					}),
				]) as unknown as ReturnType<typeof textDisplay>,
			],
		});

		const result = validateComponentEmbed(invalidEmbed);
		expect(result.success).toBe(false);
	});

	it('rejects ComponentEmbed payloads exceeding 3,000 serialized UTF-8 bytes', () => {
		const oversizedEmbed = componentEmbed(
			container({
				accentColor: 0x22d3ee,
				components: [textDisplay('x'.repeat(2_980))],
			}),
		);

		const result = validateComponentEmbed(oversizedEmbed);
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(
				result.issues.some((issue) => issue.code === ValidationIssueCode.PayloadSizeExceeded),
			).toBe(true);
		}
	});

	it('enforces classic message rules when componentsV2 is false', () => {
		const classicValid = validateMessageComponents(
			[
				actionRow([
					button({ style: ButtonStyle.Primary, customId: 'ok_1', label: 'Confirm' }),
					button({ style: ButtonStyle.Link, url: 'https://discord.com', label: 'Docs' }),
				]),
				actionRow([
					stringSelect({
						customId: 'sel_classic',
						options: [{ label: 'One', value: 'one' }],
					}),
				]),
			],
			{ componentsV2: false },
		);
		expect(classicValid.success).toBe(true);

		const overflowInClassic = validateMessageComponents(
			[
				actionRow([
					overflowMenu({
						groups: [
							overflowMenuGroup({
								components: [menuActionItem({ customId: 'ovf_1', label: 'Action' })],
							}),
						],
					}),
				]),
			],
			{ componentsV2: false },
		);
		expect(overflowInClassic.success).toBe(false);
		if (!overflowInClassic.success) {
			expect(
				overflowInClassic.issues.some((issue) => issue.code === ValidationIssueCode.InvalidParent),
			).toBe(true);
		}

		const layoutInClassic = validateMessageComponents([textDisplay('V2 only')], {
			componentsV2: false,
		});
		expect(layoutInClassic.success).toBe(false);

		const sixRows = Array.from({ length: 6 }, (_, i) =>
			actionRow([button({ style: ButtonStyle.Secondary, customId: `b_${i}`, label: `Btn ${i}` })]),
		);
		const tooManyRows = validateMessageComponents(sixRows, { componentsV2: false });
		expect(tooManyRows.success).toBe(false);
	});
});
