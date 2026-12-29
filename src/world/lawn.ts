import * as THREE from 'three';
import { Buf, rng } from './geo';
import type { City } from './city';

/**
 * Real blades of grass round the player. The lawn itself is a photo on the ground; within some twenty metres it gets a pelt of small tufts,
 * thinned out towards the edge so nobody sees where it stops. Squares of 4 m are worked out once and kept.
 */
const S = 4, PER = 72, MAX = 4600;
function sward() {
  const b = new Buf(), R = rng(31); for (let i = 0; i < 44; i++) { const a = R() * 6.283, r = 0.42 * Math.sqrt(R()), l = 0.03 + R() * R() * 0.05, w = 0.0055 + R() * 0.004, s = 0.2 + R() * 0.9, h = R() * 6.283, C = Math.cos(h), N = Math.sin(h), X = Math.cos(a) * r, Z = Math.sin(a) * r, k = b.verts, g = 0.75 + R() * 0.5, y = g * (R() < 0.12 ? 1.5 : 1); b.p.push(X - N * w, 0, Z + C * w, X + N * w, 0, Z - C * w, X + C * l * s, l, Z + N * l * s); for (const d of [0.62, 0.62, 1.25]) { b.n.push(C * 0.2, 0.97, N * 0.2); b.u.push(0, 0); b.c.push(0.2 * y * d, 0.265 * g * d, 0.062 * g * d); } b.i.push(k, k + 1, k + 2); } return b.geo();
}
const inside = (p: number[], X: number, Z: number) => { let on = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > Z !== p[j + 1] > Z && X < ((p[j] - p[i]) * (Z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) on = !on; return on; };
export class Lawn {
  mesh: THREE.InstancedMesh; private cells = new Map<string, Float32Array | null>(); private lx = 1e9; private lz = 1e9; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0);
  constructor(private c: City, mat: THREE.Material) { this.mesh = new THREE.InstancedMesh(sward(), mat, MAX); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.layers.set(1); this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); }
  /** On a lawn and not on a path laid across it. */
  on(x: number, z: number) { const g = this.c.ground[`${Math.floor(x / this.c.T)},${Math.floor(z / this.c.T)}`]; if (!g) return false; const X = x * 10, Z = z * 10, hit = (l: number) => (g[l] ?? []).some((p) => inside(p[0], X, Z) && !p.slice(1).some((h) => inside(h, X, Z))); return hit(2) && !hit(0) && !hit(1) && !hit(3); }
  private cell(a: number, b: number) { const k = a + ',' + b; let l = this.cells.get(k); if (l === undefined) { const R = rng(a * 811 + b * 13 + 5), o: number[] = []; for (let i = 0; i < PER; i++) { const x = (a + R()) * S, z = (b + R()) * S, r = R(), s = 0.75 + R() * 0.8, v = R(); if (this.on(x, z)) o.push(x, this.c.height(x, z) - 0.012, z, r * 6.3, s, v); } l = o.length ? Float32Array.from(o) : null; if (this.cells.size > 900) this.cells.clear(); this.cells.set(k, l); } return l; }
  update(x: number, z: number, radius: number) {
    if (Math.hypot(x - this.lx, z - this.lz) < 1.5) return; this.lx = x; this.lz = z; const n = Math.ceil(radius / S), cx = Math.floor(x / S), cz = Math.floor(z / S), M = this.mesh, col = new THREE.Color(), p = new THREE.Vector3(), sc = new THREE.Vector3(); let c = 0;
    for (let a = -n; a <= n && radius > 0; a++) for (let b = -n; b <= n; b++) { const l = this.cell(cx + a, cz + b); if (!l) continue; for (let i = 0; i < l.length && c < MAX; i += 6) { const d = Math.hypot(l[i] - x, l[i + 2] - z), k = Math.min(1, (radius - d) / (radius * 0.45)); if (k <= 0.05 || (k < 1 && l[i + 5] > k)) continue; const s = l[i + 4] * (0.35 + 0.65 * k); this.q.setFromAxisAngle(this.up, l[i + 3]); M.setMatrixAt(c, this.m.compose(p.set(l[i], l[i + 1], l[i + 2]), this.q, sc.set(1, s, 1))); const v = l[i + 5]; M.setColorAt(c++, v > 0.9 ? col.setRGB(1.5, 1.15, 0.9) : col.setRGB(0.85 + v * 0.35, 0.88 + v * 0.25, 0.85)); } }
    M.count = c; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
  }
}
