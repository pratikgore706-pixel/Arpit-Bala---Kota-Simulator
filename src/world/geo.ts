import * as THREE from 'three';

/** Growing vertex buffer. Quads and boxes are pushed in, one geometry comes out. */
export class Buf {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  get verts() { return this.p.length / 3; }
  quad(a: number[], b: number[], c: number[], d: number[], uv: number[] = [0, 0, 1, 1], col: number[] = [1, 1, 1], flip = false) {
    const k = this.verts; const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; const s = flip ? -1 : 1; nx *= s / l; ny *= s / l; nz *= s / l;
    this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    if (flip) this.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Box in a local frame: origin o, right axis r (unit xz), out axis f (unit xz). x along r, y up, z along f. uvs in metres * s. */
  box(o: number[], r: number[], f: number[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: number[], s = 0.33, faces = 63) {
    const P = (x: number, y: number, z: number) => [o[0] + r[0] * x + f[0] * z, o[1] + y, o[2] + r[1] * x + f[1] * z];
    const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
    if (faces & 1) this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), [x0 * s, y0 * s, x1 * s, y1 * s], col);           // front
    if (faces & 2) this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), [0, y0 * s, X * s, y1 * s], col);                    // back
    if (faces & 4) this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), [0, y0 * s, Z * s, y1 * s], col);                    // right
    if (faces & 8) this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), [0, y0 * s, Z * s, y1 * s], col);                    // left
    if (faces & 16) this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), [x0 * s, 0, x1 * s, Z * s], col);                   // top
    if (faces & 32) this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), [x0 * s, 0, x1 * s, Z * s], col);                   // bottom
    void Y;
  }
  cyl(x: number, y0: number, y1: number, z: number, r0: number, r1: number, seg: number, col: number[], cap = true) {
    for (let k = 0; k < seg; k++) { const a = (k / seg) * 6.2832, b = ((k + 1) / seg) * 6.2832; const q = this.verts;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.p.push(x + ca * r0, y0, z + sa * r0, x + cb * r0, y0, z + sb * r0, x + cb * r1, y1, z + sb * r1, x + ca * r1, y1, z + sa * r1); this.n.push(ca, 0, sa, cb, 0, sb, cb, 0, sb, ca, 0, sa); this.u.push(k / seg, 0, (k + 1) / seg, 0, (k + 1) / seg, y1 - y0, k / seg, y1 - y0); for (let t = 0; t < 4; t++) this.c.push(...col); this.i.push(q, q + 2, q + 1, q, q + 3, q + 2);
      if (cap) { const w = this.verts; this.p.push(x, y1, z, x + ca * r1, y1, z + sa * r1, x + cb * r1, y1, z + sb * r1); this.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); this.u.push(0, 0, 1, 0, 0, 1); for (let t = 0; t < 3; t++) this.c.push(...col); this.i.push(w, w + 2, w + 1); } }
  }
  /** Straight tube between two points, for wires and pipes. */
  tube(a: number[], b: number[], r: number, col: number[], seg = 3) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(d).normalize(), t = d.clone().cross(s);
    const q = this.verts; for (let k = 0; k <= seg; k++) { const w = (k / seg) * 6.2832, nx = s.x * Math.cos(w) + t.x * Math.sin(w), ny = s.y * Math.cos(w) + t.y * Math.sin(w), nz = s.z * Math.cos(w) + t.z * Math.sin(w); this.p.push(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, b[0] + nx * r, b[1] + ny * r, b[2] + nz * r); this.n.push(nx, ny, nz, nx, ny, nz); this.u.push(k / seg, 0, k / seg, 1); this.c.push(...col, ...col); }
    for (let k = 0; k < seg; k++) { const o = q + k * 2; this.i.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  }
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, col: number[]) {
    const q = this.verts, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); this.c.push(...col); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(q + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(q + k);
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.verts > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
}
export const rng = (s: number) => { let a = (s * 2654435761) >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hex = (h: string) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
