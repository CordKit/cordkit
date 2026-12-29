import { defineConfig } from 'tsdown';

export default defineConfig({
	entry: ['src/index.tsx', 'src/s3.ts', 'src/local.ts', 'src/ffmpeg.ts'],
	format: 'esm',
	dts: true,
	fixedExtension: false,
});
