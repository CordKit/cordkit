export const ComponentType = {
	ActionRow: 1,
	Button: 2,
	StringSelect: 3,
	TextInput: 4,
	UserSelect: 5,
	RoleSelect: 6,
	MentionableSelect: 7,
	ChannelSelect: 8,
	Section: 9,
	TextDisplay: 10,
	Thumbnail: 11,
	MediaGallery: 12,
	File: 13,
	Separator: 14,
	Container: 17,
	Label: 18,
	FileUpload: 19,
	RadioGroup: 21,
	CheckboxGroup: 22,
	Checkbox: 23,
	Collapsible: 24,
	OverflowMenu: 25,
	MenuActionItem: 26,
	ColorPicker: 28,
} as const;

export type ComponentType = (typeof ComponentType)[keyof typeof ComponentType];

export const ButtonStyle = {
	Primary: 1,
	Secondary: 2,
	Success: 3,
	Danger: 4,
	Link: 5,
	Premium: 6,
} as const;

export type ButtonStyle = (typeof ButtonStyle)[keyof typeof ButtonStyle];

export const MenuActionItemStyle = {
	Default: 1,
	Danger: 2,
	Link: 3,
} as const;

export type MenuActionItemStyle = (typeof MenuActionItemStyle)[keyof typeof MenuActionItemStyle];

export const ThumbnailSize = {
	LargeResponsive: 0,
	Large: 1,
	MediumResponsive: 2,
	Medium: 3,
	Small: 4,
} as const;

export type ThumbnailSize = (typeof ThumbnailSize)[keyof typeof ThumbnailSize];

export const TextInputStyle = {
	Short: 1,
	Paragraph: 2,
} as const;

export type TextInputStyle = (typeof TextInputStyle)[keyof typeof TextInputStyle];

export const SeparatorSpacing = {
	Small: 1,
	Large: 2,
} as const;

export type SeparatorSpacing = (typeof SeparatorSpacing)[keyof typeof SeparatorSpacing];

export const SelectDefaultValueType = {
	User: 'user',
	Role: 'role',
	Channel: 'channel',
} as const;

export type SelectDefaultValueType =
	(typeof SelectDefaultValueType)[keyof typeof SelectDefaultValueType];

export const UnfurledMediaItemFlag = {
	None: 0,
	IsAnimated: 1 << 0,
} as const;

export type UnfurledMediaItemFlag =
	(typeof UnfurledMediaItemFlag)[keyof typeof UnfurledMediaItemFlag];

export const UnfurledMediaItemFlags = UnfurledMediaItemFlag;

export const UnfurledMediaItemContentScanMetadataFlag = {
	None: 0,
	IsExplicitContent: 1 << 0,
	IsGoreContent: 1 << 1,
	IsSelfHarmContent: 1 << 2,
} as const;

export type UnfurledMediaItemContentScanMetadataFlag =
	(typeof UnfurledMediaItemContentScanMetadataFlag)[keyof typeof UnfurledMediaItemContentScanMetadataFlag];

export const UnfurledMediaItemContentScanMetadataFlags = UnfurledMediaItemContentScanMetadataFlag;

export const MessageFlag = {
	IsComponentsV2: 1 << 15,
} as const;

export type MessageFlag = (typeof MessageFlag)[keyof typeof MessageFlag];
export const MessageFlags = MessageFlag;
export const IS_COMPONENTS_V2 = MessageFlag.IsComponentsV2;

export const COMPONENT_EMBED_MAX_BYTES = 3_000;
