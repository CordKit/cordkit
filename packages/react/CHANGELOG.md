# @cordkit/react

## 0.2.1

### Patch Changes

- Publish all four packages with npm OIDC Trusted Publishing provenance and refresh package documentation.
- Updated dependencies
  - @cordkit/core@0.2.1

## 0.2.0

### Minor Changes

- Introduce shared themes, CordKit Studio, transcript navigation, privacy controls and streaming.
  
  Preserve link button types in component embeds and omit null emoji fields from button and menu payloads. Add `DiscordStaticMarkupProvider` under `@cordkit/react/static` for custom HTML exports. Support modal value changes, select values, Markdown options and popovers inside Shadow DOM. Improve muted text contrast in the Ash theme.

### Patch Changes

- Updated dependencies
  - @cordkit/core@0.2.0

## 0.1.2

### Patch Changes

- 811e4e0: Fix React 19 state updater side effects in `SelectMenuControl`, `VoiceMessageControl`, and `FileUploadControl` (`onValueChange`, `onPlayStateChange`, and object URL management are now invoked outside `setState` updaters), and unify the MIT copyright header across package `LICENSE` files.
- Updated dependencies [811e4e0]
  - @cordkit/core@0.1.2

## 0.1.1

### Patch Changes

- 566c294: Add npm, CI, documentation, and license badges to package READMEs and validate automated publishing via npm Trusted Publishing with OIDC provenance.
- Updated dependencies [566c294]
  - @cordkit/core@0.1.1

## 0.1.0

### Initial Release

Initial public release of **`@cordkit/react@0.1.0`**.

- Unbundled ESM React package (`dist/index.js` without `"use client"`, interactive state isolated in `dist/client-controls.js`) for 100% Next.js App Router / RSC compatibility.
- Serializable JSX primitives (`renderToComponents`, `renderToModalComponents`) and runtime-validated JSON renderers (`DiscordComponents`, `ComponentRenderer`, `DiscordModalComponents`, `ModalComponentRenderer`) with non-crashing fallbacks.
- Full Discord Visual Refresh parity across 5 themes (`dark` default, `ash`, `darker`, `onyx`, `light`): custom portaled Select Menus across all 5 select types, flush `Collapsible` inside `Container` vs standalone cards, exact `ThumbnailSize` scaling, 1-10 `MediaGallery` mosaic layouts, interactive `ColorPicker` bar + presets, drag-and-drop `FileUpload` dropzone with image thumbnail previews and lightbox, `RadioGroup` / `CheckboxGroup` / inline `Checkbox`, and 50/50 `DiscordModal` shell.
- Portaled floating overlays (`createPortal(..., document.body)`) with `[data-theme]` inheritance and viewport collision positioning for `UserPopoutTrigger`, `GuildTagTrigger` (clickable Server Tag popouts), `MentionPopoverTrigger`, `OverflowMenu`, `SelectMenuControl`, and `DiscordCommand` tooltips.
- Interactive preview shell: `DiscordMessages`, `DiscordMessage` (reply jump & highlight flash, ephemeral self-dismiss), `DiscordCommand`, `DiscordReply` (above-avatar curved spine + `deleted` state), `DiscordDateDivider`, `DiscordSystemMessage`, `DiscordForwardedMessage`, `DiscordPoll` (`onVote`), `DiscordThreadCard` (expandable inline thread panel), `DiscordVoiceMessage` (HTML5 `<audio>` playback + waveform scrubbing + speed toggle), `DiscordReactions`, `DiscordReaction`, `DiscordEmbed` (`authorUrl`), and `DiscordModal`.
- Dependencies: `@cordkit/core@0.1.0`.
