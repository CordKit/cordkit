---
"@cordkit/core": patch
"@cordkit/react": patch
---

Fix React 19 state updater side effects in `SelectMenuControl`, `VoiceMessageControl`, and `FileUploadControl` (`onValueChange`, `onPlayStateChange`, and object URL management are now invoked outside `setState` updaters), and unify the MIT copyright header across package `LICENSE` files.
