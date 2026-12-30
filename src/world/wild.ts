import * as THREE from 'three';
import { Buf, rng } from './geo';
import { patchAt } from '../gfx/shared';
import type { City } from './city';

/** Dry winter grass and scrub on open ground. The earth shader greens in patches; the plants here stand in those same patches. */
const S = 4, PER = 19, MAX = 2000;
function bunch() {
  const b = new Buf(), R = rng(77), v = (p: number[], n: number[], c: number[]) => { b.p.push(...p); b.n.push(...n); b.u.push(0, 0); b.c.push(...c); };
  for (let i = 0; i < 17; i++) {
    const a = R() * 6.283, r = 0.13 * Math.sqrt(R()), h = 0.2 + R() * R() * 0.36, l = 0.05 + R() * 0.22, w = 0.0045 + R() * 0.0035, C = Math.cos(a), N = Math.sin(a), X = Math.cos(a * 3.1) * r, Z = Math.sin(a * 3.1) * r, g = 0.8 + R() * 0.4, dry = R() < 0.55, lo = dry ? [0.2 * g, 0.16 * g, 0.07 * g] : [0.09 * g, 0.12 * g, 0.035 * g], hi = dry ? [0.56 * g, 0.44 * g, 0.2 * g] : [0.3 * g, 0.33 * g, 0.1 * g], n = [C * 0.25, 0.93, N * 0.25], k = b.verts;
    v([X - N * w, 0, Z + C * w], n, lo); v([X + N * w, 0, Z - C * w], n, lo); v([X + C * l * 0.35 - N * w, h * 0.62, Z + N * l * 0.35 + C * w], n, hi); v([X + C * l * 0.35 + N * w, h * 0.62, Z + N * l * 0.35 - C * w], n, hi); v([X + C * l, h, Z + N * l], n, hi); b.i.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4);
    if (i % 5 === 0) { const k2 = b.verts, t = [X + C * l, h, Z + N * l], q = hi.map((x) => x * 1.15); v([t[0] - N * 0.012, t[1] - 0.05, t[2] + C * 0.012], n, q); v([t[0] + N * 0.012, t[1] - 0.05, t[2] - C * 0.012], n, q); v([t[0] + C * 0.02, t[1] + 0.045, t[2] + N * 0.02], n, q); b.i.push(k2, k2 + 1, k2 + 2); }
  }
  return b.geo();
}
const inside = (p: ArrayLike<number>, X: number, Z: number) => { let on = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > Z !== p[j + 1] > Z && X < ((p[j] - p[i]) * (Z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) on = !on; return on; };

export class Wild {
  mesh: THREE.InstancedMesh; private cells = new Map<string, Float32Array | null>(); private lx = 1e9; private lz = 1e9;
  private fields: { x0: number; z0: number; x1: number; z1: number }[] = [];
  constructor(private c: City, mat: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(bunch(), mat, MAX); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.layers.set(1); this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  /** Fields that are farmed have no weeds; only their boxes are kept. */
  farmed(f: [number, number[]][]) { for (const [, p] of f) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i] / 10); x1 = Math.max(x1, p[i] / 10); z0 = Math.min(z0, p[i + 1] / 10); z1 = Math.max(z1, p[i + 1] / 10); } this.fields.push({ x0, z0, x1, z1 }); } }
  /** Bare earth that nobody paved, built on, farms or keeps tidy. */
  on(x: number, z: number) {
    if (x > 3400 || z > 3400) return false; /* rooms and landmarks stand out there on floors of their own */ const c = this.c; if (z < -1652 && z > -1968 && x > -1010 && x < 330) return false; if ((z < -1950 || z > 780) && this.fields.some((f) => x > f.x0 - 1 && x < f.x1 + 1 && z > f.z0 - 1 && z < f.z1 + 1)) return false;
    const q = c.road(x, z); if (q.i >= 0) { const r = c.roads[q.i]; if (q.d < r.w / 2 + (r.cls === 2 ? 5 : 0.5)) return false; } if (c.onPaving(x, z)) return false; if (c.reserved.some((r) => Math.hypot(r.x - x, r.z - z) < r.r)) return false;
    const g = c.ground[`${Math.floor(x / c.T)},${Math.floor(z / c.T)}`], X = x * 10, Z = z * 10; if (g) for (const l of g) for (const p of l ?? []) if (inside(p[0], X, Z) && !p.slice(1).some((h) => inside(h, X, Z))) return false;
    // a strip of earth with lawn on both sides is a path that people walk
    if (g?.[2]?.length) for (const [u, v] of [[6, 0], [0, 6], [4.3, 4.3], [4.3, -4.3]]) if (c.lawn.on(x + u, z + v) && c.lawn.on(x - u, z - v)) return false;
    return !c.built(x, z);
  }
  private cell(a: number, b: number) { const k = a + ',' + b; let l = this.cells.get(k); if (l === undefined) { const R = rng(a * 577 + b * 29 + 11), o: number[] = [], m = patchAt((a + 0.5) * S, (b + 0.5) * S); if (m > 0.44) for (let i = 0; i < PER; i++) { const x = (a + R()) * S, z = (b + R()) * S, r = R(), s = R(), v = R(), p = patchAt(x, z); if (p > 0.5 + 0.12 * R() && this.on(x, z)) o.push(x, this.c.lift(x, z) + 0.01, z, r * 6.3, 0.6 + s * s * 1.1 + (p - 0.5) * 1.6, v); } l = o.length ? Float32Array.from(o) : null; if (this.cells.size > 900) this.cells.clear(); this.cells.set(k, l); } return l; }
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0);
  update(x: number, z: number, radius: number) {
    if (Math.hypot(x - this.lx, z - this.lz) < 2) return; this.lx = x; this.lz = z; const n = Math.ceil(radius / S), cx = Math.floor(x / S), cz = Math.floor(z / S), M = this.mesh, col = new THREE.Color(), p = new THREE.Vector3(), sc = new THREE.Vector3(); let c = 0;
    for (let a = -n; a <= n && radius > 0; a++) for (let b = -n; b <= n; b++) { const l = this.cell(cx + a, cz + b); if (!l) continue; for (let i = 0; i < l.length && c < MAX; i += 6) { const d = Math.hypot(l[i] - x, l[i + 2] - z), k = Math.min(1, (radius - d) / (radius * 0.35)); if (k <= 0.05) continue; const s = l[i + 4]; this.q.setFromAxisAngle(this.up, l[i + 3]); M.setMatrixAt(c, this.m.compose(p.set(l[i], l[i + 1], l[i + 2]), this.q, sc.set(s * 1.25, s * k, s * 1.25))); const v = l[i + 5]; M.setColorAt(c++, col.setRGB(0.85 + v * 0.4, 0.85 + v * 0.3, 0.8 + v * 0.2)); } }
    M.count = c; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
  }
}
