import '@cordkit/web/styles.css';
import '@cordkit/web/playground';
import '@cordkit/web/playground.css';
import { CordKitPlayground } from '@cordkit/web/react';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

function Demo() {
	return (
		<main className="demo-shell">
			<header className="demo-header">
				<h1>CordKit playground comparison</h1>
				<p>
					Choose the same preset and theme in both examples, then try the controls or edit the JSON.
					Each preview keeps its own state.
				</p>
			</header>
			<section className="demo-section">
				<h2>React</h2>
				<p>
					<code>{'<CordKitPlayground initialPreset="ticket" />'}</code>
				</p>
				<CordKitPlayground initialPreset="ticket" />
			</section>
			<section className="demo-section">
				<h2>Web Component</h2>
				<p>
					<code>{'<cordkit-preview playground preset="ticket"></cordkit-preview>'}</code>
				</p>
				{createElement('cordkit-preview', { playground: '', preset: 'ticket' })}
			</section>
		</main>
	);
}
const root = document.getElementById('root');
if (root) createRoot(root).render(<Demo />);
