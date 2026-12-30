import type { Buf } from './geo';

/**
 * Raised and sunken ground. A patch is a square grid of heights; between its points the ground is made of flat triangles, and every layer that lies on it
 * (earth, lawn, paths, kerbs) is cut along the same triangles, so the layers keep their distance and never poke through each other.
 */
type Patch = { x: number; z: number; s: number; nx: number; nz: number; h: Float32Array; /** squares at street level with nothing raised beside them */ flat?: Uint8Array; /** upward directions at the corners, as far as they have been asked for */ n?: Float32Array };
type V2 = [number, number];
export class Relief {
  list: Patch[] = [];
  /** `[n, v]` stands for n times v; a unit is 2 cm. */
  add(d: { x: number; z: number; s: number; nx: number; nz: number; h: (number | [number, number])[] }) { const h = new Float32Array(d.nx * d.nz); let i = 0; for (const v of d.h) if (typeof v === 'number') h[i++] = v * 0.02; else { h.fill(v[1] * 0.02, i, i + v[0]); i += v[0]; } this.list.push({ ...d, h }); }
  private at(x: number, z: number) { for (const p of this.list) if (x >= p.x && z >= p.z && x < p.x + (p.nx - 1) * p.s && z < p.z + (p.nz - 1) * p.s) return p; return null; }
  /** Height of the ground above (or below) street level. */
  lift(x: number, z: number) { const p = this.at(x, z); if (!p) return 0; const u = (x - p.x) / p.s, v = (z - p.z) / p.s, i = Math.min(p.nx - 2, Math.floor(u)), j = Math.min(p.nz - 2, Math.floor(v)), a = u - i, b = v - j, k = j * p.nx + i, h = p.h, A = h[k], C = h[k + p.nx + 1]; return a > b ? A + (h[k + 1] - A) * a + (C - h[k + 1]) * b : A + (h[k + p.nx] - A) * b + (C - h[k + p.nx]) * a; }
  /** Upward direction of the ground, smooth across the triangles. At the corners of the grid it is worked out once. */
  normal(x: number, z: number): [number, number, number] { const p = this.at(x, z); if (!p) return [0, 1, 0]; const s = p.s, e = (a: number, b: number) => this.lift(a, b), dx = (e(x + s, z) - e(x - s, z)) / (2 * s), dz = (e(x, z + s) - e(x, z - s)) / (2 * s), l = Math.hypot(dx, 1, dz); return [-dx / l, 1 / l, -dz / l]; }
  /** Is anything raised or sunk between these corners? */
  touches(x0: number, z0: number, x1: number, z1: number) { for (const p of this.list) { const i0 = Math.max(0, Math.floor((x0 - p.x) / p.s)), i1 = Math.min(p.nx - 1, Math.ceil((x1 - p.x) / p.s)), j0 = Math.max(0, Math.floor((z0 - p.z) / p.s)), j1 = Math.min(p.nz - 1, Math.ceil((z1 - p.z) / p.s)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (p.h[j * p.nx + i]) return p; } return null; }
  private level(p: Patch, i: number, j: number) {
    if (!p.flat) { p.flat = new Uint8Array(p.nx * p.nz).fill(1); for (let b = 0; b < p.nz; b++) for (let a = 0; a < p.nx; a++) if (p.h[b * p.nx + a]) for (let v = Math.max(0, b - 2); v <= Math.min(p.nz - 1, b + 1); v++) p.flat.fill(0, v * p.nx + Math.max(0, a - 2), v * p.nx + Math.min(p.nx - 1, a + 1) + 1); }
    return i < 0 || j < 0 || i >= p.nx - 1 || j >= p.nz - 1 || p.flat[j * p.nx + i] === 1;
  }
  /** The same for corner `i`, `j` of the grid. */
  private upright(p: Patch, i: number, j: number) { p.n ??= new Float32Array(p.nx * p.nz * 3); const k = (j * p.nx + i) * 3, n = p.n; if (!n[k + 1]) n.set(this.normal(p.x + i * p.s, p.z + j * p.s), k); return [n[k], n[k + 1], n[k + 2]]; }
  /** Lays a flat triangle over the ground, `y` above it, with a break now and then. Level squares in a row become one piece. */
  *drape(b: Buf, p: Patch, t: V2[], y: number, s: number, col: number[] = [1, 1, 1]): Generator<void, void> {
    let done = 0; const g = p.s, i0 = Math.floor((Math.min(t[0][0], t[1][0], t[2][0]) - p.x) / g + 1e-6), i1 = Math.floor((Math.max(t[0][0], t[1][0], t[2][0]) - p.x) / g - 1e-6), j0 = Math.floor((Math.min(t[0][1], t[1][1], t[2][1]) - p.z) / g + 1e-6), j1 = Math.floor((Math.max(t[0][1], t[1][1], t[2][1]) - p.z) / g - 1e-6);
    const even = (c: V2[]) => { const q = clip(t, c), k = b.verts; if (q.length < 3) return; for (const [X, Z] of q) { b.p.push(X, y, Z); b.n.push(0, 1, 0); b.u.push(X / s, Z / s); b.c.push(col[0], col[1], col[2]); } for (let v = 1; v < q.length - 1; v++) b.i.push(k, k + v + 1, k + v); }, e = 0.004;
    /* the pieces overlap by a hair, so that no light shines through between them */ const row = (j: number, a: number, c: number, n = 1) => { const x0 = p.x + a * g - e, x1 = p.x + c * g + e, z0 = p.z + j * g - e, z1 = p.z + (j + n) * g + e; even([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); };
    let all = true; for (let j = j0; all && j <= j1; j++) for (let i = i0; all && i <= i1; i++) all = this.level(p, i, j); if (all) { row(j0, i0, i1 + 1, j1 - j0 + 1); return; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (this.level(p, i, j)) { const a = i; while (i < i1 && this.level(p, i + 1, j)) i++; row(j, a, i + 1); continue; } if (++done % 40 === 0) yield; const x = p.x + i * g, z = p.z + j * g, A: V2 = [x, z], B: V2 = [x + g, z], C: V2 = [x + g, z + g], D: V2 = [x, z + g]; for (const c of [[A, B, C], [A, C, D]]) { const q = clip(t, c); if (q.length < 3) continue; const k = b.verts; for (const [X, Z] of q) { const n = (X === x || X === x + g) && (Z === z || Z === z + g) && i + 1 < p.nx && j + 1 < p.nz && i >= 0 && j >= 0 ? this.upright(p, X === x ? i : i + 1, Z === z ? j : j + 1) : this.normal(X, Z); b.p.push(X, this.lift(Math.min(X, x + g - 1e-4), Math.min(Z, z + g - 1e-4)) + y, Z); b.n.push(n[0], n[1], n[2]); b.u.push(X / s, Z / s); b.c.push(col[0], col[1], col[2]); } for (let v = 1; v < q.length - 1; v++) b.i.push(k, k + v + 1, k + v); } }
  }
}
const area = (p: V2[]) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return a; };
/** The part of polygon p inside c, which has no dents, always turning the same way. */
function clip(p: V2[], c: V2[]) {
  let o = area(p) * area(c) < 0 ? [...p].reverse() : p; const s = area(c) < 0 ? 1 : -1;
  for (let e = 0; e < c.length && o.length; e++) { const a = c[e], b = c[(e + 1) % c.length], dx = b[0] - a[0], dz = b[1] - a[1], side = (q: V2) => s * (dx * (q[1] - a[1]) - dz * (q[0] - a[0])), n: V2[] = []; for (let i = 0; i < o.length; i++) { const u = o[i], v = o[(i + 1) % o.length], du = side(u), dv = side(v); if (du >= -1e-7) n.push(u); if ((du > 1e-7 && dv < -1e-7) || (du < -1e-7 && dv > 1e-7)) { const t = du / (du - dv); n.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } } o = n; }
  return o.length >= 3 && Math.abs(area(o)) > 1e-5 ? o : [];
}
