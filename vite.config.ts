import { defineConfig, type Plugin } from 'vite';
/**
 * The physics engine brings its machine code along as text: four million letters that a phone has to read, turn back into bytes and keep in memory.
 * As a file of its own it is a quarter smaller, and the browser gets it ready while it is still on its way.
 */
const physics: Plugin = {
  name: 'physics-file', apply: 'build',
  transform(code, id) {
    if (!/rapier3d-compat/.test(id)) return; const m = /\w+\.toByteArray\("(AGFzb[\w+/=]+)"\)\.buffer/.exec(code); if (!m) { this.warn('no machine code found in ' + id); return; }
    const file = this.emitFile({ type: 'asset', name: 'physics.wasm', source: Buffer.from(m[1], 'base64') }); return { code: code.slice(0, m.index) + 'import.meta.ROLLUP_FILE_URL_' + file + code.slice(m.index + m[0].length), map: null };
  },
};
/* The libraries go in their own file: it keeps its name between updates, so a returning player only fetches what changed. */
export default defineConfig({ base: './', plugins: [physics], build: { target: 'es2022', chunkSizeWarningLimit: 3000, assetsInlineLimit: 2048, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'lib', test: /node_modules/ }] } } } } });
