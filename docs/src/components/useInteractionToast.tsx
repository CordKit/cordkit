import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export function useInteractionToast() {
	const [notice, setNotice] = useState<{ message: string } | null>(null);

	useEffect(() => {
		if (!notice) return;
		const timer = window.setTimeout(() => setNotice(null), 3000);
		return () => window.clearTimeout(timer);
	}, [notice]);

	// A repeated action restarts the timer even when the message is identical.
	const notify = (message: string) => setNotice({ message });
	const toast =
		notice &&
		createPortal(
			<output className="ck-interaction-toast" aria-live="polite" aria-atomic="true">
				{notice.message}
			</output>,
			document.body,
		);

	return { notify, toast };
}
