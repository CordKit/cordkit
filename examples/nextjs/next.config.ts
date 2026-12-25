import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	transpilePackages: ['@cordkit/core', '@cordkit/react'],
};

export default nextConfig;
