import '@cordkit/react/styles.css';
import type { ReactNode } from 'react';

export const metadata = {
	title: 'CordKit - Next.js App Router RSC Starter',
	description:
		'Minimal Next.js App Router RSC integration example for @cordkit/core and @cordkit/react',
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body style={{ margin: 0 }}>{children}</body>
		</html>
	);
}
