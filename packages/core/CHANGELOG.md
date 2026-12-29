# @cordkit/core

## 0.2.1

### Patch Changes

- Publish all four packages with npm OIDC Trusted Publishing provenance and refresh package documentation.

## 0.2.0

### Minor Changes

- Introduce shared themes, CordKit Studio, transcript navigation, privacy controls and streaming.
  
  Preserve link button types in component embeds and omit null emoji fields from button and menu payloads. Add `DiscordStaticMarkupProvider` under `@cordkit/react/static` for custom HTML exports. Support modal value changes, select values, Markdown options and popovers inside Shadow DOM. Improve muted text contrast in the Ash theme.

## 0.1.2

### Patch Changes

- 811e4e0: Fix React 19 state updater side effects in `SelectMenuControl`, `VoiceMessageControl`, and `FileUploadControl` (`onValueChange`, `onPlayStateChange`, and object URL management are now invoked outside `setState` updaters), and unify the MIT copyright header across package `LICENSE` files.

## 0.1.1

### Patch Changes

- 566c294: Add npm, CI, documentation, and license badges to package READMEs and validate automated publishing via npm Trusted Publishing with OIDC provenance.

## 0.1.0

### Initial Release

Initial public release of **`@cordkit/core@0.1.0`**.

- Zero-dependency Discord Components V2 TypeScript constants, exact API types (aligned with `discord-api-types` v10 and `@discordjs/builders` v1.16+), payload builders, and structured runtime validators.
- Full Message Components V2 support: `Container`, `Section`, `TextDisplay`, `Thumbnail` (all 5 `ThumbnailSize` variants + `content_scan_metadata`), `MediaGallery`, `File`, `Separator`, `Collapsible` + `CollapsibleItem` (`24`), `ActionRow`, `Button` (including `discord://` and `Premium`), `OverflowMenu` + `OverflowMenuGroup` + `MenuActionItem` (`25`/`26`), and all 5 Select menus.
- Full Modal Components V2 support: `createModal`, `Label`, `TextInput`, `FileUpload`, `RadioGroup`, `CheckboxGroup`, `Checkbox`, `ColorPicker` (`28`), modal selects, and `TextDisplay`.
- `ComponentEmbed` (`EmbedType.Components`) builders and validators (`componentEmbed`, `validateComponentEmbed`, `assertValidComponentEmbed`), plus 40-component and 4,000-character aggregate `TextDisplay` validation.
