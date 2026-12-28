import { defineConfig } from 'vite';
/* The libraries go in their own file: it keeps its name between updates, so a returning player only fetches what changed. */
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 3000, assetsInlineLimit: 2048, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'lib', test: /node_modules/ }] } } } } });
