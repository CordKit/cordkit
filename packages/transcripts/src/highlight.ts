// Only plain, escaped text emitted by CordKit. Leave already styled React code intact.
const plainFence =
	/(<pre class="zdc-md-codeblock"><code data-language="([a-z0-9_+#-]{1,32})">)([^<]+)<\/code><\/pre>/gi;

export async function highlightArchiveCode(html: string): Promise<string> {
	if (!html.includes('<code data-language=') || html.search(plainFence) === -1) return html;
	const [{ default: highlighter }, { parseFragment }] = await Promise.all([
		import('highlight.js'),
		import('parse5'),
	]);
	return html.replace(
		plainFence,
		(original: string, start: string, tag: string, escaped: string) => {
			const language = tag.toLowerCase();
			if (escaped.length > 65536 || !highlighter.getLanguage(language)) return original;
			const node = parseFragment(escaped).childNodes[0];
			if (!node || !('value' in node)) return original;
			const result = highlighter.highlight(node.value, { language, ignoreIllegals: true });
			return `${start}${result.value}</code></pre>`;
		},
	);
}
