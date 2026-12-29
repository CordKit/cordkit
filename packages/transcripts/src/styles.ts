export const documentStyles = `
	:root { color-scheme: dark; font-family: system-ui, sans-serif; }
	body { margin: 0; }
 body[data-theme="light"] {color-scheme:light}
 .transcript { width: min(100%, 76rem); min-height:100vh; margin-inline:auto; border-inline:1px solid var(--zdc-border-subtle); }
 .ticket-header { overflow-anchor:none;position:sticky; top:0; z-index:5; display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px;
  padding:10px 16px; background:var(--zdc-surface-raised); border-bottom:1px solid var(--zdc-border); }
 .ticket-meta { display:flex; flex:1 1 260px; align-items:center; gap:10px; min-width:0; }
 .visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
 .channel-mark {width:36px;height:36px;padding:7px;flex:none;color:var(--zdc-text);background:var(--zdc-surface-hover);border-radius:11px}
 .ticket-identity {min-width:0}
 .channel-line {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 .channel { color:var(--zdc-text-strong);font-weight:700;font-size:1rem;overflow-wrap:anywhere;line-height:1.35}
 .status {color:light-dark(#116342,#82e8be);background:light-dark(#daf4e8,#173d34);display:inline-flex;align-items:center;gap:5px;font-size:11px;line-height:18px;font-weight:600;border-radius:20px;padding:1px 8px;overflow-wrap:anywhere}
 .status::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
 .ticket-header h1 {margin:3px 0 0;font-size:13px;font-weight:500;color:var(--zdc-text);overflow-wrap:anywhere}
 .transcript .zdc-messages { border:0; border-radius:0; }
 html {scrollbar-gutter:stable;scroll-padding-top:112px}
 .archive-tool-panels,.archive-search,.archive-panel summary,.archive-popover h2,.search-field {display:flex;align-items:center}
 .archive-tool-panels {gap:3px}
 .archive-tool-panels:not(:empty){border-right:1px solid var(--zdc-border);padding-right:10px}
 .archive-panel summary {height:34px;gap:6px;justify-content:center;list-style:none;padding:0 9px;border-radius:7px;color:var(--zdc-text-muted);font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer}
 .archive-panel summary::-webkit-details-marker {display:none}
 .archive-panel summary:hover,.archive-panel[open] summary {background:var(--zdc-surface-hover);color:var(--zdc-text-strong)}
 .archive-panel[open] summary {background:color-mix(in srgb,var(--zdc-brand) 20%,transparent);color:var(--zdc-text-strong)}
 .archive-panel summary:focus-visible,.archive-popover :focus-visible {outline:2px solid var(--zdc-focus);outline-offset:2px}
 .archive-count {font-size:12px;font-variant-numeric:tabular-nums;color:var(--zdc-text-muted)}
 .archive-popover {position:absolute;inset:auto 16px auto auto;top:calc(100% + 6px);width:min(360px,calc(100% - 32px));border-radius:12px;border:1px solid var(--zdc-border);box-shadow:var(--zdc-shadow);background:var(--zdc-surface-floating);overflow:hidden}
 @media (min-width:761px) {
  .archive-popover {inset-inline:auto;left:var(--panel-left,16px)}
 }
 .archive-popover h2 {margin:0;padding:14px 16px;gap:9px;font-size:15px;line-height:20px;color:var(--zdc-text-strong);border-bottom:1px solid var(--zdc-border-subtle)}
 .archive-popover ul,.channel-topic {padding:8px;margin:0;list-style:none;overflow:auto;max-height:min(50vh,380px);overscroll-behavior:contain}
 .archive-panel .channel-topic {padding:14px 16px;overflow-wrap:anywhere}
 .archive-panel .archive-item {display:flex;align-items:center;gap:11px;width:100%;padding:10px;border:0;border-radius:7px;color:inherit;background:transparent;text-align:start;font:inherit;white-space:normal;text-decoration:none}
 .archive-panel :is(a,button).archive-item {cursor:pointer}
 .archive-panel :is(a,button).archive-item:hover {background:var(--zdc-surface-hover);text-decoration:none}
 .participant-avatar {display:grid;place-items:center;flex:0 0 34px;height:34px;border-radius:50%;overflow:hidden;background:var(--zdc-surface-muted);color:var(--zdc-text-strong)}
 .participant-avatar img {width:100%;height:100%;object-fit:cover}
 .archive-copy {display:grid;gap:4px;min-width:0;flex:1}
 .archive-copy strong,.archive-copy small {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .archive-copy small,.archive-item time,.participant-count {font-size:12px;color:var(--zdc-text-muted);font-variant-numeric:tabular-nums}
 .archive-item time {align-self:flex-start}
 .participant-count {margin-inline-start:auto}
 .match-nav:not([hidden]),.timeline-actions{display:flex;gap:3px}
.match-nav{flex:none;align-items:center;border-left:1px solid var(--zdc-border-subtle);padding-left:5px}
.match-nav button{background:transparent;color:var(--zdc-text-muted);width:22px;height:22px;padding:0;display:grid;place-items:center;border:0;border-radius:5px;font-size:12px;line-height:1;cursor:pointer}
.match-nav button:hover,.match-nav button:focus-visible{background:var(--zdc-surface-hover);color:var(--zdc-text-strong)}
.timeline-actions button{background:var(--zdc-btn-secondary-bg);color:var(--zdc-text-strong);padding:6px 8px;border:0;border-radius:6px;cursor:pointer}
.match-current{outline:2px solid var(--zdc-brand);outline-offset:-2px}
.timeline-range:not([hidden]){display:flex;gap:8px;padding:10px 12px 0}.timeline-range label{flex:1;min-width:0;display:grid;gap:4px;font-size:12px;font-weight:600;color:var(--zdc-text-muted)}.timeline-range input{display:block;width:100%;min-width:0;background:var(--zdc-input-bg);color:var(--zdc-text);border:1px solid var(--zdc-border);border-radius:6px;padding:5px 7px;font:inherit}.timeline-actions{padding:10px 12px;flex-wrap:wrap;border-bottom:1px solid var(--zdc-border-subtle)}
.timeline ul{display:grid;gap:8px;padding:10px 12px}
.timeline-day{border:1px solid var(--zdc-border-subtle);border-radius:9px;background:var(--zdc-surface-muted);overflow:hidden}
.timeline-day-link{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;color:var(--zdc-text-strong);font-size:13px;font-weight:600;text-decoration:none}
.timeline-day-link:hover{background:var(--zdc-surface-hover)}
.timeline-day-badges{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.timeline-badge{padding:1px 6px;border-radius:999px;background:var(--zdc-surface-hover);color:var(--zdc-text-muted);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}
.timeline-bars{display:flex;flex-wrap:wrap;gap:6px;padding:0 10px 10px}
.timeline-bars a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:56px;height:40px;padding:0 8px;color:var(--zdc-text-strong);font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;text-decoration:none;border-radius:7px;border:1px solid var(--zdc-border);background:linear-gradient(to top,color-mix(in srgb,var(--zdc-brand) 22%,transparent) var(--level),var(--zdc-input-bg) var(--level))}
.timeline-bars a small{font-size:10px;font-weight:600;color:var(--zdc-text)}
.timeline-bars a:hover,.timeline-bars a:focus-visible{border-color:var(--zdc-focus);outline:none}
.archive-search {gap:6px;min-width:0}
 .search-wrap {position:relative;min-width:0}
 .search-field {gap:6px;width:clamp(230px,24vw,340px);min-width:0;padding:0 7px 0 9px;height:34px;border-radius:7px;background:var(--zdc-input-bg);border:1px solid var(--zdc-border);color:var(--zdc-text-muted)}
 .search-field:focus-within {border-color:var(--zdc-focus);box-shadow:0 0 0 1px var(--zdc-focus)}
 .search-field svg,.archive-panel svg {flex:none}
 .search-field input {min-width:0;flex:1;padding:0;background:none;color:var(--zdc-text);border:none;outline:none;font:inherit;font-size:13px}
 .search-field input::placeholder {color:var(--zdc-text-muted)}
 .search-field output {white-space:nowrap;font-size:11px;font-variant-numeric:tabular-nums;flex:none}
 .search-field output:empty {display:none}
 .search-suggest {position:absolute;top:calc(100% + 6px);left:0;right:0;min-width:min(280px,calc(100vw - 24px));max-height:min(52vh,340px);overflow:auto;overscroll-behavior:contain;z-index:15;padding:6px;border-radius:10px;border:1px solid var(--zdc-border);background:var(--zdc-surface-floating);box-shadow:var(--zdc-shadow)}
 .search-suggest-head {padding:5px 8px 3px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--zdc-text-muted)}
 .search-suggest-head:not(:first-child) {margin-top:4px;padding-top:7px;border-top:1px solid var(--zdc-border-subtle)}
 .search-suggest-item {display:flex;align-items:center;gap:9px;width:100%;padding:6px 8px;border:0;border-radius:7px;background:transparent;color:var(--zdc-text);font:inherit;font-size:13px;text-align:start;cursor:pointer}
 .search-suggest-item:hover,.search-suggest-item[data-active=true] {background:var(--zdc-surface-hover);color:var(--zdc-text-strong)}
 .search-suggest-item .participant-avatar {flex:0 0 24px;height:24px;font-size:11px}
 .search-suggest-copy {display:flex;align-items:center;gap:6px;min-width:0;flex:1}
 .search-suggest-copy strong {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:var(--zdc-text-strong)}
 .search-suggest-copy small {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--zdc-text-muted)}
 .search-suggest-token {padding:1px 6px;border-radius:5px;background:var(--zdc-surface-muted);color:var(--zdc-text-strong);font:600 12px/1.4 ui-monospace,monospace;flex:none}
 .search-suggest-count {margin-inline-start:auto;font-size:11px;color:var(--zdc-text-muted);font-variant-numeric:tabular-nums;flex:none}
 .archive-search summary .tool-label {display:none}
 .archive-bot {background:var(--zdc-brand);color:white;padding:2px 4px;font-size:10px;border-radius:4px}
 .archive-files:has(.archive-filter:checked) summary {color:var(--zdc-text-strong);background:var(--zdc-brand)}
 .archive-files .archive-popover {width:min(404px,calc(100% - 32px))}
 .archive-files h2 .archive-count {margin-inline-start:auto;border-radius:20px;padding:1px 9px;background:var(--zdc-surface-hover)}
 .media-scope {display:flex;gap:3px;margin:12px 12px 6px;padding:3px;background:var(--zdc-input-bg);border-radius:9px}
 .media-scope label {flex:1;display:flex;align-items:center;justify-content:center;gap:7px;min-height:34px;border-radius:7px;cursor:pointer;font-size:13px;font-weight:600;color:var(--zdc-text-muted)}
 .media-scope label:hover {background:var(--zdc-surface-hover)}
 .media-scope label:has(:checked) {background:var(--zdc-surface-floating);color:var(--zdc-text-strong);box-shadow:0 1px 4px #0002}
 .media-scope input {color:inherit;appearance:none;margin:0;width:16px;height:16px;flex:none;border:2px solid currentColor;border-radius:50%;cursor:pointer}
 .media-scope input:checked {border:5px solid var(--zdc-brand);background:white}
 @media(forced-colors:active){.media-scope input {appearance:auto}}
 .archive-files .archive-media-list {padding:4px 8px 8px;scrollbar-width:thin;scrollbar-color:var(--zdc-border) transparent;max-height:clamp(72px,min(50dvh,420px),100dvh - 230px)}
 .archive-media-list .archive-item {padding:8px;gap:12px}
 .archive-media-list .archive-copy strong {display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal;overflow-wrap:anywhere;font-size:14px;font-weight:600;color:var(--zdc-text-strong);line-height:18px}
 .archive-media-list .archive-meta {display:flex;align-items:center;gap:7px;min-width:0}
 .archive-meta small:last-child:not(:first-child) {flex:none;font-variant-numeric:tabular-nums}
 .archive-meta small + small::before {content:'·';margin-right:7px}
 .media-thumb {position:relative;display:grid;place-items:center;flex:0 0 64px;height:48px;overflow:hidden;border-radius:7px;background:var(--zdc-input-bg);color:var(--zdc-text-muted)}
 .media-thumb :is(img,video) {position:absolute;width:100%;height:100%;object-fit:contain;inset:0;background:var(--zdc-input-bg)}
 .media-thumb svg {width:22px;height:22px}
 .media-thumb[data-type=audio] {background:color-mix(in srgb,var(--zdc-brand) 18%,transparent);color:var(--zdc-text-strong)}
 .media-thumb[data-type=video] svg {z-index:1;background:#000a;border-radius:50%;padding:4px;color:white}
 @media(max-width:420px) {
  .media-scope {margin:8px 8px 4px}
  .media-scope label {font-size:12px;gap:5px;min-height:38px}
  .archive-media-list .archive-item {gap:9px;padding:7px 4px}
  .media-thumb {flex-basis:52px;height:42px}
 }
 [data-zoom] {cursor:zoom-in}
 .archive-viewer {background:transparent;color:white;border:0;padding:0;max-width:96vw;max-height:96dvh}
 .archive-viewer::backdrop {background:#08090dee}
 .archive-viewer img {display:block;max-width:94vw;max-height:80dvh;object-fit:contain;margin:auto}
 .archive-viewer nav {display:flex;justify-content:center;align-items:center;gap:12px;padding:12px}
 .archive-viewer button {background:#303237;color:white;border:0;border-radius:8px;font-size:21px;width:40px;height:40px;cursor:pointer}
 .archive-viewer button:hover {background:#505259}
 @media (max-width:1150px) {.archive-panel summary .tool-label {display:none}}
 @media (max-width:820px) {
  .archive-tool-panels:not(:empty){border:0;padding:0}
  .ticket-header {gap:6px 10px;padding:8px 12px}
  .ticket-meta {flex:1 1 195px}
  .archive-panel summary {padding:0 6px}
  .archive-panel summary .archive-count {display:none}
  .archive-search {flex:1 1 100%}
  .search-wrap {flex:1}
  .search-field {flex:1;width:auto}
  .search-suggest {min-width:0}
  .archive-popover,.archive-files .archive-popover {inset-inline:10px;width:auto}
 }
 @media(max-width:410px) {
  .channel-mark{display:none}
  .ticket-meta{flex:1 1 145px}
  .ticket-header{padding:9px;gap:8px 4px}
  .channel-line{gap:4px}
  .channel{font-size:14px}
  .ticket-header h1{font-size:12px}
  .archive-panel summary{padding:0 5px}
  .status{font-size:10px;padding:0 5px}
  .archive-search{gap:3px}
 }
 .archive-popover{max-height:calc(100dvh - 135px);overflow:auto;overscroll-behavior:contain}
 .transcript [data-archive-popover] { inset:auto; margin:0; padding:0; border:0; background:transparent; color:inherit; max-width:calc(100vw - 24px); }
 .transcript [data-archive-popover] > * { max-width:100%; }
 .transcript button[data-archive-static] {cursor:default}
 .transcript :is(.zdc-button,.zdc-overflow-item)[data-archive-static] {opacity:1;pointer-events:auto}
 .transcript .zdc-button[data-archive-static]:is(:hover,:active) {background:var(--zdc-button-color)}
 .zdc-md-codeblock :is(.hljs-keyword,.hljs-tag,.hljs-selector-tag,.hljs-doctag,.hljs-deletion) {color:light-dark(#a32936,#fcb4af)}
 .zdc-md-codeblock :is(.hljs-property,.hljs-title,.hljs-attr,.hljs-attribute,.hljs-name,.hljs-section,.hljs-selector-class,.hljs-selector-id) {color:light-dark(#2453a6,#b0c6ff)}
 .zdc-md-codeblock :is(.hljs-number,.hljs-literal,.hljs-symbol,.hljs-variable,.hljs-params) {color:light-dark(#994218,#efbc9c)}
 .zdc-md-codeblock :is(.hljs-string,.hljs-regexp,.hljs-addition,.hljs-template-string,.hljs-bullet) {color:light-dark(#216441,#a4dfb5)}
 .zdc-md-codeblock :is(.hljs-meta,.hljs-type,.hljs-built_in,.hljs-selector-pseudo) {color:light-dark(#925107,#ffcb77)}
 .zdc-md-codeblock :is(.hljs-comment,.hljs-quote) {color:var(--zdc-text-muted)}
 .zdc-md-codeblock .hljs-operator {color:light-dark(#a32936,#fbc3be)}
 .zdc-md-codeblock .hljs-strong {font-weight:700}
 .zdc-md-codeblock .hljs-emphasis {font-style:italic}
 .archive-thread-status {display:block;padding:12px 16px;color:var(--zdc-text-muted)}
 .archive-text {white-space:pre-wrap;font-size:var(--zdc-font-size,16px);line-height:1.375}
 .archive-jump {color:inherit;text-decoration:none;overflow:hidden;text-overflow:ellipsis}
 .zdc-reply-snippet .archive-jump {display:block;white-space:nowrap;min-width:0}
 .archive-sticker {max-width:100%;height:auto;object-fit:contain}
 .zdc-message-content > .zdc-file,.zdc-message-content > .zdc-spoiler-file {max-width:min(100%,520px)}
 .archive-jump:hover {text-decoration:underline}
 .archive-video {display:block;max-width:min(100%,550px);max-height:420px;border-radius:8px}
 .archive-poll-result {overflow-wrap:anywhere}
 .archive-poll-status {display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:var(--zdc-text-muted)}
 .archive-poll-winner {position:relative;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;padding:10px 12px;overflow:hidden;background:var(--zdc-surface-muted);border:1px solid var(--zdc-border-subtle);border-radius:8px}
 .archive-poll-winner > div {position:relative;display:grid;min-width:0;gap:2px}
 .archive-poll-winner small {color:var(--zdc-text-muted);font-size:12px}
 .archive-poll-winner strong {color:var(--zdc-text-strong);font-size:15px}
 .archive-gif {display:grid;gap:4px;justify-items:start}
 .archive-gif .archive-video {max-height:350px}
 .zdc-message.archive-message-grouped:not(.archive-show-header) {margin-top:0;padding-top:0}
 .zdc-message:has(+ .archive-message-grouped:not(.archive-show-header,[hidden])) {padding-bottom:0}
 .archive-message-grouped:not(.archive-show-header) > .zdc-avatar, .archive-message-grouped:not(.archive-show-header) > .zdc-avatar-trigger {display:none}
 .archive-message-grouped:not(.archive-show-header) > .zdc-message-body {grid-column:2}
 .archive-message-grouped:not(.archive-show-header) > .zdc-message-body > .zdc-message-header {
  position:absolute; inset-inline-start:8px; top:5px; width:48px; min-height:0;
  justify-content:center; opacity:0; pointer-events:none; font-size:.68rem;
 }
 .archive-message-grouped:not(.archive-show-header) > .zdc-message-body > .zdc-message-header > :not(time) {
  position:absolute; clip-path:inset(50%); pointer-events:none;
 }
 /* Only the desktop grid reserves a full timestamp gutter. */
 @media (min-width:521px) and (hover:hover) and (pointer:fine) {
  @container (min-width:521px) {
   .archive-message-grouped:not(.archive-show-header):is(:hover,:focus-within) > .zdc-message-body > .zdc-message-header {opacity:1}
  }
 }
 .transcript .zdc-message:focus-within .zdc-author-trigger:focus-visible {outline:1px solid var(--zdc-focus)}
 .archive-message-grouped .zdc-edited-label {clip-path:none}
 .archive-pin-link {color:inherit;text-decoration:underline;text-underline-offset:2px}
 .archive-thread-author {display:inline-flex;align-items:center;gap:4px}
 .archive-thread-tag {padding:1px 5px;border-radius:4px;background:var(--zdc-surface-hover);font-size:.68rem;font-weight:650;white-space:nowrap}
 .zdc-voice-play[aria-pressed=true] svg {display:none}
 .zdc-voice-play[aria-pressed=true]::after {content:"";width:4px;height:12px;border-inline:3px solid currentColor}
	.transcript [hidden] {display:none!important}
	.transcript :is(.zdc-message,.zdc-system-message):target {background:rgb(88 101 242 / 14%);border-left:2px solid var(--zdc-brand);padding-left:14px}
	.profile-card.zdc-user-popout {position:fixed; inset:0; margin:auto; padding:0; color:var(--zdc-text); white-space:normal; overflow-y:auto; width:min(320px,calc(100% - 24px)); max-height:calc(100% - 24px); max-width:calc(100% - 24px); overflow-wrap:anywhere; scrollbar-width:thin; scrollbar-color:var(--zdc-border-strong) transparent}
	.profile-card::backdrop {background:transparent}
	.profile-card.zdc-user-popout.anchored {inset:auto; margin:0}
	.profile-card .zdc-user-popout-banner {height:104px}
	.profile-card .zdc-user-popout-body {gap:10px; padding:0 14px 14px}
	.profile-card .zdc-user-popout-avatar-wrap {margin-top:-40px; width:78px}
	.profile-card .zdc-user-popout-avatar {border-width:5px; height:78px; width:78px}
	.profile-card .zdc-user-popout-displayname {font-size:18px}
	.profile-card .zdc-user-popout-bio, .profile-card .zdc-user-popout-meta {font-size:13px}
	.profile-card .zdc-user-popout-more {border:0; cursor:pointer; font-size:16px; height:26px; width:26px; background:rgb(0 0 0 / 55%); backdrop-filter:blur(4px); letter-spacing:0}
	.profile-card .zdc-user-popout-cta {cursor:pointer; width:100%; height:34px; font-size:13px}
	.profile-card-id {color:var(--zdc-text-muted); font-size:11px; line-height:1.2}
	.transcript {scrollbar-width:thin; scrollbar-color:var(--zdc-border-strong) transparent}
	@media print { .transcript input, .transcript output {display:none} .zdc-message {break-inside:avoid} }
	.transcript summary {cursor:pointer}
	.transcript > footer { text-align:center; padding: 10px 16px; border-top: 1px solid var(--zdc-border);
		color: var(--zdc-text-muted); font-size: .78rem; }
`;
