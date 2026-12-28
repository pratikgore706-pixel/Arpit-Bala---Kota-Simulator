// Thins the dark make-up on the upper eyelids of a packed character, so that closed eyes look closed.
// node tools/soft_lids.mjs public/models/ira.glb [strength 0..1]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [, , file, k = '0.9'] = process.argv; await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(file);
const mesh = doc.getRoot().listMeshes().find((m) => m.getName() === 'body'), p = mesh.listPrimitives()[0], blink = p.listTargets()[mesh.getExtras().targetNames.indexOf('blink')].getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), idx = p.getIndices(), tex = p.getMaterial().getBaseColorTexture(), xf = p.getMaterial().getBaseColorTextureInfo().getExtension('KHR_texture_transform');
const { data, info } = await sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, d = [], U = []; let top = 0, v = [];
for (let i = 0; i < uv.getCount(); i++) { v = blink.getElement(i, v); d[i] = v[1] < 0 ? Math.hypot(...v) : 0; top = Math.max(top, d[i]); const q = uv.getElement(i, []), s = xf?.getScale() ?? [1, 1], o = xf?.getOffset() ?? [0, 0]; U[i] = [(q[0] * s[0] + o[0]) * W, (q[1] * s[1] + o[1]) * H]; }
const w = new Float32Array(W * H), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let i = 0; i < idx.getCount(); i += 3) { const t = [0, 1, 2].map((j) => idx.getScalar(i + j)); if (Math.max(...t.map((q) => d[q])) < top * 0.05) continue; const [a, b, c] = t.map((q) => U[q]), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (!D) continue;
  for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) { const l1 = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, l2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D, l0 = 1 - l1 - l2; if (l0 < -0.02 || l1 < -0.02 || l2 < -0.02) continue; const f = (l0 * d[t[0]] + l1 * d[t[1]] + l2 * d[t[2]]) / top; w[y * W + x] = sm(0.05, 0.3, f) * (1 - sm(0.9, 1, f) * 0.85); } }
// the skin colour around the lids
const ring = []; for (let i = 0; i < W * H; i++) if (w[i] > 0.02 && w[i] < 0.3) ring.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]); ring.sort((a, b) => b[1] - a[1]); const skin = ring[Math.floor(ring.length * 0.08)].map((q, j) => q * [0.95, 0.9, 0.89][j]);
let n = 0; for (let i = 0; i < W * H; i++) if (w[i]) { const dark = sm(skin[1], skin[1] * 0.7, data[i * 3 + 1]) * w[i] * +k; if (dark > 0.05) n++; for (let j = 0; j < 3; j++) data[i * 3 + j] += (skin[j] - data[i * 3 + j]) * dark; }
tex.setImage(await sharp(data, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88 }).toBuffer()).setMimeType('image/webp'); await io.write(file, doc); console.log(file, 'texture', W, H, 'skin', skin.map(Math.round), 'pixels changed', n);
