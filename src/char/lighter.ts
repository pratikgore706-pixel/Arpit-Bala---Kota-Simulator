import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/*
 * What makes people cheaper to draw. Working it out takes seconds on a phone, so `tools/light_people.mjs` does it once for all models and writes the result to `public/data/people.bin`.
 * This file is what the tool uses. The game only reads the result, and the file has to be made again whenever a model changes.
 */
/** Clothes, bodies and hair cards, which come in several steps of detail. */
export const steps = (o: THREE.Object3D) => (o as THREE.SkinnedMesh).isSkinnedMesh && !/hair$|eye|teeth|tongue|beard|lash/.test(o.name) && (o as THREE.Mesh).geometry.index!.count >= 1800;

/** Lighter index lists for people further away: one that looks the same at arm's length, then two rougher steps. They share the points of the full mesh. */
export function lighter(g: THREE.BufferGeometry, card: boolean): (Uint32Array | null)[] {
  const P = g.attributes.position, n = g.index!.count, idx = Uint32Array.from(g.index!.array as ArrayLike<number>), pos = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
  return ([[n > 24000 ? 0.45 : 1, 0.0035], [n > 24000 ? 0.2 : 0.45, 0.012], [n > 24000 ? 0.05 : 0.16, 0.05]] as const).map(([k, err]) => {
    if (k === 1) return null; const t = Math.max(300, Math.floor((n * k) / 3) * 3); let r = MeshoptSimplifier.simplify(idx, pos, 3, t, err, card ? [] : ['LockBorder'])[0]; if (r.length > t * 1.5) r = MeshoptSimplifier.simplify(idx, pos, 3, t, err, ['Prune'])[0]; if (r.length > t * 1.5 && !card) r = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, t, err)[0]; return r;
  });
}
/** Leaves out the skin that lies well under the T-shirt, so that it can never show through when an arm goes up. The skin near the hems stays. */
export function underTee(scene: THREE.Object3D): Uint32Array | null {
  const body = scene.getObjectByName('body') as THREE.SkinnedMesh, tee = scene.getObjectByName('tee') as THREE.SkinnedMesh; if (!body?.isSkinnedMesh || !tee?.isSkinnedMesh) return null; scene.updateMatrixWorld(true); body.skeleton.update(); tee.skeleton.update();
  const at = (m: THREE.SkinnedMesh) => Array.from({ length: m.geometry.attributes.position.count }, (_, i) => m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld)), T = at(tee), B = at(body), S = 0.03, key = (x: number, y: number, z: number) => `${x},${y},${z}`, c = (v: number) => Math.floor(v / S);
  const same = new Map<string, number>(), id = T.map((p, i) => { const k = key(Math.round(p.x * 1e4), Math.round(p.y * 1e4), Math.round(p.z * 1e4)); if (!same.has(k)) same.set(k, i); return same.get(k)!; }), edge = new Map<string, number>(), I = tee.geometry.index!; for (let i = 0; i < I.count; i += 3) for (let j = 0; j < 3; j++) { const a = id[I.getX(i + j)], b = id[I.getX(i + ((j + 1) % 3))], k = a < b ? `${a}_${b}` : `${b}_${a}`; edge.set(k, (edge.get(k) ?? 0) + 1); }
  const hem = new Set<number>(); edge.forEach((n, k) => { if (n === 1) for (const q of k.split('_')) hem.add(+q); }); const grid = new Map<string, number[]>(); T.forEach((p, i) => { if (id[i] !== i) return; const k = key(c(p.x), c(p.y), c(p.z)), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); });
  const hid = B.map((p) => { let d = 1e9; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const i of grid.get(key(c(p.x) + x, c(p.y) + y, c(p.z) + z)) ?? []) { const q = p.distanceTo(T[i]); if (hem.has(i) && q < 0.03) return false; d = Math.min(d, q); } return d < 0.03; });
  const J = body.geometry.index!, out: number[] = []; for (let i = 0; i < J.count; i += 3) { const a = J.getX(i), b = J.getX(i + 1), e = J.getX(i + 2); if (!(hid[a] && hid[b] && hid[e])) out.push(a, b, e); } return Uint32Array.from(out);
}
