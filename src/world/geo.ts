import * as THREE from 'three';

const NONE = new Float32Array(0);
/** Growing vertex buffer. Quads and boxes are pushed in, one geometry comes out. */
export class Buf {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  get verts() { return this.p.length / 3; }
  quad(a: number[], b: number[], c: number[], d: number[], uv: number[] = [0, 0, 1, 1], col: number[] = [1, 1, 1], flip = false) {
    const k = this.verts; const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = (flip ? -1 : 1) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
    // written out in full, because the whole city goes through here
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz); const e = col[0], f = col[1], g = col[2]; this.c.push(e, f, g, e, f, g, e, f, g, e, f, g);
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    if (flip) this.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Box in a local frame: origin o, right axis r (unit xz), out axis f (unit xz). x along r, y up, z along f. uvs in metres * s. */
  box(o: number[], r: number[], f: number[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: number[], s = 0.33, faces = 63) {
    const P = (x: number, y: number, z: number) => [o[0] + r[0] * x + f[0] * z, o[1] + y, o[2] + r[1] * x + f[1] * z];
    const X = x1 - x0, Z = z1 - z0, a = P(x0, y0, z1), b = P(x1, y0, z1), c = P(x1, y1, z1), d = P(x0, y1, z1), e = P(x0, y0, z0), g = P(x1, y0, z0), h = P(x1, y1, z0), i = P(x0, y1, z0);
    if (faces & 1) this.quad(a, b, c, d, [x0 * s, y0 * s, x1 * s, y1 * s], col);  // front
    if (faces & 2) this.quad(g, e, i, h, [0, y0 * s, X * s, y1 * s], col);        // back
    if (faces & 4) this.quad(b, g, h, c, [0, y0 * s, Z * s, y1 * s], col);        // right
    if (faces & 8) this.quad(e, a, d, i, [0, y0 * s, Z * s, y1 * s], col);        // left
    if (faces & 16) this.quad(d, c, h, i, [x0 * s, 0, x1 * s, Z * s], col);       // top
    if (faces & 32) this.quad(e, g, b, a, [x0 * s, 0, x1 * s, Z * s], col);       // bottom
  }
  cyl(x: number, y0: number, y1: number, z: number, r0: number, r1: number, seg: number, col: number[], cap = true) {
    const e = col[0], f = col[1], g = col[2]; for (let k = 0; k < seg; k++) { const a = (k / seg) * 6.2832, b = ((k + 1) / seg) * 6.2832; const q = this.verts;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.p.push(x + ca * r0, y0, z + sa * r0, x + cb * r0, y0, z + sb * r0, x + cb * r1, y1, z + sb * r1, x + ca * r1, y1, z + sa * r1); this.n.push(ca, 0, sa, cb, 0, sb, cb, 0, sb, ca, 0, sa); this.u.push(k / seg, 0, (k + 1) / seg, 0, (k + 1) / seg, y1 - y0, k / seg, y1 - y0); this.c.push(e, f, g, e, f, g, e, f, g, e, f, g); this.i.push(q, q + 2, q + 1, q, q + 3, q + 2);
      if (cap) { const w = this.verts; this.p.push(x, y1, z, x + ca * r1, y1, z + sa * r1, x + cb * r1, y1, z + sb * r1); this.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); this.u.push(0, 0, 1, 0, 0, 1); this.c.push(e, f, g, e, f, g, e, f, g); this.i.push(w, w + 2, w + 1); } }
  }
  /** Straight tube between two points, for wires and pipes. */
  tube(a: number[], b: number[], r: number, col: number[], seg = 3) {
    // d along the tube, s and t across it
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l; let sx = 1, sz = 0; const sy = 0; if (Math.abs(dy) <= 0.9) { const m = Math.sqrt(dx * dx + dz * dz); sx = dz / m; sz = -dx / m; } const tx = dy * sz - dz * sy, ty = dz * sx - dx * sz, tz = dx * sy - dy * sx, e = col[0], f = col[1], g = col[2];
    const q = this.verts; for (let k = 0; k <= seg; k++) { const w = (k / seg) * 6.2832, C = Math.cos(w), S = Math.sin(w), nx = sx * C + tx * S, ny = sy * C + ty * S, nz = sz * C + tz * S; this.p.push(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, b[0] + nx * r, b[1] + ny * r, b[2] + nz * r); this.n.push(nx, ny, nz, nx, ny, nz); this.u.push(k / seg, 0, k / seg, 1); this.c.push(e, f, g, e, f, g); }
    for (let k = 0; k < seg; k++) { const o = q + k * 2; this.i.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  }
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, col: number[]) {
    const q = this.verts, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, A = P.array, B = N.array, D = U?.array, e = m.elements, f = new THREE.Matrix3().getNormalMatrix(m).elements, n = P.count, c0 = col[0], c1 = col[1], c2 = col[2], plain = !(P as any).isInterleavedBufferAttribute && !(N as any).isInterleavedBufferAttribute && !P.normalized && !N.normalized && P.itemSize === 3 && N.itemSize === 3;
    for (let k = 0; k < n; k++) {
      const h = k * 3; let x = plain ? A[h] : P.getX(k), y = plain ? A[h + 1] : P.getY(k), z = plain ? A[h + 2] : P.getZ(k); this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      x = plain ? B[h] : N.getX(k); y = plain ? B[h + 1] : N.getY(k); z = plain ? B[h + 2] : N.getZ(k); const nx = f[0] * x + f[3] * y + f[6] * z, ny = f[1] * x + f[4] * y + f[7] * z, nz = f[2] * x + f[5] * y + f[8] * z, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; this.n.push(nx / l, ny / l, nz / l);
      if (D) this.u.push(U.getX(k), U.getY(k)); else this.u.push(0, 0); this.c.push(c0, c1, c2);
    }
    if (g.index) { const I = g.index.array; for (let k = 0; k < I.length; k++) this.i.push(q + I[k]); } else for (let k = 0; k < n; k++) this.i.push(q + k);
  }
  /** The same in squares of `s` metres, each with its own buffer, so that what is out of sight costs nothing. */
  cut(s: number) {
    const out = new Map<string, [Buf, Map<number, number>]>(), { p, n, u, c, i } = this;
    for (let k = 0; k < i.length; k += 3) {
      const a = i[k] * 3, q = `${Math.floor(p[a] / s)},${Math.floor(p[a + 2] / s)}`; let e = out.get(q); if (!e) out.set(q, (e = [new Buf(), new Map()])); const [b, had] = e;
      for (let j = k; j < k + 3; j++) { const v = i[j], h = v * 3; let w = had.get(v); if (w === undefined) { had.set(v, (w = b.verts)); b.p.push(p[h], p[h + 1], p[h + 2]); b.n.push(n[h], n[h + 1], n[h + 2]); b.u.push(u[v * 2], u[v * 2 + 1]); b.c.push(c[h], c[h + 1], c[h + 2]); } b.i.push(w); }
    }
    return [...out.values()].map((e) => e[0]);
  }
  /** Makes the geometry and lets go of the lists: a small function that once wrote into them may live as long as a material does, and would keep them all in memory. `own`: with arrays of its own and a sphere around it. A shared buffer needs neither, it takes the numbers out of the lists as they are. */
  geo(own = true) {
    const g = own ? this.make() : this.raw(); this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; return g;
  }
  private raw() { const g = new THREE.BufferGeometry(), as = (l: number[], n: number) => { const a = new THREE.BufferAttribute(NONE, n) as unknown as { array: number[]; count: number }; a.array = l; a.count = l.length / n; return a as unknown as THREE.BufferAttribute; }; g.setAttribute('position', as(this.p, 3)); g.setAttribute('normal', as(this.n, 3)); g.setAttribute('uv', as(this.u, 2)); g.setAttribute('color', as(this.c, 3)); g.index = as(this.i, 1); return g; }
  private make() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.verts > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); 
    // a sphere round the middle of the box that holds everything
    const p = this.p; let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity; for (let k = 0; k < p.length; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (z < az) az = z; if (z > bz) bz = z; }
    if (!p.length) { g.boundingSphere = new THREE.Sphere(); return g; } const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2; let R = 0; for (let k = 0; k < p.length; k += 3) { const x = p[k] - mx, y = p[k + 1] - my, z = p[k + 2] - mz, d = x * x + y * y + z * z; if (d > R) R = d; } g.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, my, mz), Math.sqrt(R)); g.boundingBox = new THREE.Box3(new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)); return g;
  }
}
/** Takes everything and keeps nothing: for the half of a block that is not wanted at the moment. */
export class Nowhere extends Buf {
  constructor() { super(); this.p = this.n = this.u = this.c = this.i = Object.assign([] as number[], { push: () => 0 }); }
  get verts() { return 0; }
  quad() {} box() {} cyl() {} tube() {} add() {}
}
/** The graphics card has a copy of its own, so the one in normal memory goes as soon as it has been handed over. */
function handed(this: THREE.BufferAttribute) { const a = this.array as Float32Array & { buffer: { transfer?: (n: number) => ArrayBuffer } }; this.array = new (a.constructor as new (n: number) => Float32Array)(0); if (a.byteLength === a.buffer.byteLength) a.buffer.transfer?.(0); }
/** For things that never change again and that nothing but the graphics card reads. */
export function handOver<T extends THREE.Object3D>(o: T) {
  o.traverse((q) => { const g = (q as THREE.Mesh).geometry; if (!g || (q as THREE.SkinnedMesh).isSkinnedMesh) return; if (!g.boundingSphere) g.computeBoundingSphere(); for (const l of [...Object.values(g.attributes), g.index]) if (l && !(l as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && (l as THREE.BufferAttribute).array.length) (l as THREE.BufferAttribute).onUpload(handed); }); return o;
}
/** Takes something off the graphics card again. What it holds besides its shape is let go in `userData.free`. */
export const free = (o: THREE.Object3D) => o.traverse((q) => { (q as THREE.Mesh).geometry?.dispose(); q.userData.free?.(); });
export const rng = (s: number) => { let a = (s * 2654435761) >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hex = (h: string) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
