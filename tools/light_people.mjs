// node tools/light_people.mjs  -- lighter versions of all people, worked out once: public/models/*.glb -> public/data/people.bin
// Needs Node 22.18 or later (older ones: node --experimental-strip-types). Run it again whenever a model has changed.
import fs from 'node:fs'; import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { MeshoptSimplifier as Mine } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'; import { lighter, steps, underTee } from '../src/char/lighter.ts';
globalThis.self ??= globalThis; await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready, Mine.ready, MeshoptDecoder.ready]);
const dir = new URL('../public/', import.meta.url), head = {}, parts = []; let at = 0, all = 0;
/** One index list, packed: where it lies, how many bytes and how many entries it has. */
const pack = (l) => { const b = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(Uint32Array.from(l).buffer), l.length, 4), o = [at, b.length, l.length]; parts.push(b); at += b.length; all += l.length; return o; };
for (const f of fs.readdirSync(new URL('models/', dir)).filter((n) => n.endsWith('.glb')).sort()) {
  const n = f.slice(0, -4), l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.register(() => ({ name: 'none', loadTexture: () => Promise.resolve(new THREE.Texture()) })); const d = fs.readFileSync(new URL(`models/${f}`, dir)), g = await l.parseAsync(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), ''), out = (head[n] = {});
  if (n === 'arpit' || n === 'ira') { const cut = underTee(g.scene); if (cut) { const b = g.scene.getObjectByName('body').geometry; (out.body = {}).cut = [...pack(cut), b.index.count]; b.setIndex(new THREE.BufferAttribute(cut, 1)); } }
  g.scene.traverse((o) => { if (!steps(o)) return; const q = (out[o.name] ??= {}); q.of = [o.geometry.attributes.position.count, o.geometry.index.count]; q.light = lighter(o.geometry, /hair/.test(o.name)).map((i) => i && pack(i)); });
}
const h = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - (h.length % 4)) % 4, 32), size = Buffer.alloc(4); size.writeUInt32LE(h.length + pad.length); fs.writeFileSync(new URL('data/people.bin', dir), Buffer.concat([size, h, pad, ...parts]));
console.log(Object.entries(head).map(([n, o]) => `${n}: ${Object.entries(o).map(([k, q]) => `${k} ${q.of[1] / 3} -> ${q.light.map((v) => (v ? v[2] / 3 : '=')).join(' ')}`).join(', ')}`).join('\n'), `\n${all / 3} triangles, ${((at + h.length) / 1024).toFixed(0)} KB`);
