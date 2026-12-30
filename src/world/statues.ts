import * as THREE from 'three';
import { ease } from '../gfx/slices';

/** Smooth solids made by tools/statues.py and tools/animals.py, stored as small whole numbers, with the shade of their folds in the vertex colour. */
const S = new Map<string, THREE.BufferGeometry>();
/** `statues` are those of the riverfront, `models` the animals and things of the streets. */
const had = new Map<string, Promise<void>>();
export const loadShapes = (n: 'statues' | 'models') => { let p = had.get(n); if (!p) had.set(n, (p = load(`data/${n}.bin`))); return p; };
async function load(file: string) {
  const b = await (await fetch(file)).arrayBuffer(), v = new DataView(b), n = v.getUint32(0, true); let o = 4;
  for (let i = 0; i < n; i++) {
    const name = String.fromCharCode(...new Uint8Array(b, o, 8)).replace(/\0+$/, ''), nv = v.getUint32(o + 8, true), nf = v.getUint32(o + 12, true), q = Array.from({ length: 6 }, (_, k) => v.getFloat32(o + 16 + k * 4, true)); o += 40; const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2);
    for (let k = 0; k < nv; k++, o += 10) for (let a = 0; a < 3; a++) { P[k * 3 + a] = q[a] + (v.getUint16(o + a * 2, true) / 65535) * (q[a + 3] - q[a]); N[k * 3 + a] = v.getInt8(o + 6 + a) / 127; C[k * 3 + a] = v.getUint8(o + 9) / 255; if (a === 2) { U[k * 2] = (P[k * 3] + P[k * 3 + 2]) * 0.2; U[k * 2 + 1] = P[k * 3 + 1] * 0.2; } } o += (4 - (o % 4)) % 4;
    await ease(); const I = nv > 65535 ? new Uint32Array(b.slice(o, o + nf * 12)) : new Uint16Array(b.slice(o, o + nf * 6)); o += I.byteLength; o += (4 - (o % 4)) % 4; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); S.set(name, g);
  }
}
export const statue = (n: string) => S.get(n)!;
