import * as THREE from 'three';
import { Buf, hex } from './geo';

/**
 * The trees that really stand in Kota's lanes: neem, peepal, gulmohar and the tall mast tree everybody calls Ashoka.
 * A trunk forks into limbs, every limb feeds a few clumps, and every clump is a handful of photographed sprays of leaves.
 */
type Kind = { /** cell of the leaf sheet */ cell: number; h: number; /** height of the fork */ fork: number; trunk: number; /** crown radius and half height */ rx: number; ry: number; clumps: number; cards: number; size: number; limbs: number; /** flat top, like an umbrella */ flat: number; tone: number[]; /** hanging leaves on a column */ mast?: boolean; bark: number[]; chuna: boolean };
export const TREES: Kind[] = [
  { cell: 0, h: 8.6, fork: 2.7, trunk: 0.21, rx: 3.5, ry: 2.9, clumps: 30, cards: 7, size: 1.55, limbs: 5, flat: 0.2, tone: [1.42, 1.22, 1.0], bark: [0.86, 0.8, 0.74], chuna: true },
  { cell: 0, h: 6.6, fork: 2.3, trunk: 0.13, rx: 2.3, ry: 2.1, clumps: 20, cards: 6, size: 1.3, limbs: 4, flat: 0, tone: [1.55, 1.36, 0.9], bark: [0.9, 0.82, 0.74], chuna: false },
  { cell: 1, h: 10.2, fork: 2.6, trunk: 0.36, rx: 4.3, ry: 3.6, clumps: 38, cards: 7, size: 1.7, limbs: 6, flat: 0.1, tone: [1.12, 1.06, 0.82], bark: [1.05, 1.02, 0.98], chuna: true },
  { cell: 2, h: 7.0, fork: 2.2, trunk: 0.2, rx: 4.4, ry: 1.9, clumps: 28, cards: 6, size: 1.6, limbs: 5, flat: 0.75, tone: [1.7, 1.6, 1.4], bark: [1.1, 1.04, 0.98], chuna: false },
  { cell: 3, h: 9.0, fork: 1.0, trunk: 0.12, rx: 0.95, ry: 4.1, clumps: 26, cards: 4, size: 1.5, limbs: 0, flat: 0, tone: [1.4, 1.35, 0.95], mast: true, bark: [0.8, 0.76, 0.72], chuna: true },
];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A bent, tapering limb with bark that runs along it. */
function limb(b: Buf, pts: THREE.Vector3[], r0: number, r1: number, seg: number, rad: number, col: number[], flare = 0, ring?: (y: number) => number[] | null) {
  const c = new THREE.CatmullRomCurve3(pts), P = c.getSpacedPoints(seg), L = c.getLength(), k0 = b.verts, up = V(0.3, 0.1, 1).normalize(); let s = V(1, 0, 0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, d = (i < seg ? P[i + 1].clone().sub(P[i]) : P[i].clone().sub(P[i - 1])).normalize(); s = i ? s.clone().sub(d.clone().multiplyScalar(s.dot(d))).normalize() : up.clone().cross(d).normalize(); const q = d.clone().cross(s);
    for (let k = 0; k <= rad; k++) { const a = (k / rad) * 6.28318, root = flare * Math.exp(-t * seg * 0.75) * (1 + 0.45 * Math.sin(a * 3 + 1)), r = (r0 + (r1 - r0) * t) * (1 + root) * (1 + 0.06 * Math.sin(a * 5 + i)), nx = s.x * Math.cos(a) + q.x * Math.sin(a), ny = s.y * Math.cos(a) + q.y * Math.sin(a), nz = s.z * Math.cos(a) + q.z * Math.sin(a), y = P[i].y + ny * r; b.p.push(P[i].x + nx * r, y, P[i].z + nz * r); b.n.push(nx, ny, nz); b.u.push((k / rad) * Math.max(1, Math.round(r0 * 7)), (t * L) / 1.1); b.c.push(...(ring?.(y) ?? col)); }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < rad; k++) { const a = k0 + i * (rad + 1) + k, e = a + rad + 1; b.i.push(a, a + 1, e + 1, a, e + 1, e); }
}
export type Tree = { bark: THREE.BufferGeometry; leaf: THREE.BufferGeometry };
/** One tree. `far` makes the version for a distance: the same outline from a tenth of the triangles. */
export function grow(n: number, far = false, seed = 1): Tree {
  const T = TREES[n], bark = new Buf(), leaf = new Buf(); let s = (seed * 7919 + n * 104729) % 2147483647; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), J = (v: number) => (R() - 0.5) * 2 * v;
  const mid = V(J(0.25), T.h - T.ry - (T.flat ? T.ry * 0.1 : 0), J(0.25)), u0 = (T.cell % 2) / 2, v0 = 0.5 - (T.cell >> 1) / 2;
  // geru and chuna: the municipality paints the foot of street trees brick red and white
  const geru = hex('#a8583c'), white = hex('#e4e1d6'), ring = T.chuna ? (y: number) => (y > 1.35 ? null : y > 1.0 ? white : geru) : undefined;
  const card = (p: THREE.Vector3, out: THREE.Vector3, size: number, ao: number, hue: number) => {
    // the spray grows along `out`; its face looks anywhere across it
    const g = T.mast ? V(out.x * 0.22, -1, out.z * 0.22).normalize() : out.clone().add(V(J(0.45), J(0.3) - 0.12, J(0.45))).normalize(), a = V(J(1), J(1), J(1)).cross(g).normalize(), w = a.multiplyScalar(size * 0.5), q = leaf.verts, base = p.clone().addScaledVector(g, -size * 0.32), tip = g.clone().multiplyScalar(size * (T.mast ? 1.25 : 0.95));
    const nn = (T.mast ? V(p.x - mid.x, 0.35, p.z - mid.z) : p.clone().sub(mid).divide(V(T.rx, T.ry, T.rx))).normalize().add(V(0, 0.45, 0)).add(V(J(0.35), J(0.35), J(0.35))).normalize(), fl = R() < 0.5, lo = u0 + (fl ? 0.498 : 0.002), hi = u0 + (fl ? 0.002 : 0.498);
    for (const [i, t, uu, vv] of [[-1, 0, lo, v0 + 0.002], [1, 0, hi, v0 + 0.002], [1, 1, hi, v0 + 0.498], [-1, 1, lo, v0 + 0.498]]) { leaf.p.push(base.x + w.x * i + tip.x * t, base.y + w.y * i + tip.y * t, base.z + w.z * i + tip.z * t); leaf.n.push(nn.x, nn.y, nn.z); leaf.u.push(uu, vv); const k = ao * (0.72 + 0.28 * t); leaf.c.push(T.tone[0] * k * (1 + hue * 0.5), T.tone[1] * k, T.tone[2] * k * (1 - hue)); }
    leaf.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
  };
  const clumps: { p: THREE.Vector3; o: THREE.Vector3; d: number }[] = [], N = T.clumps;
  if (T.mast) for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, a = i * 2.4 + J(0.4), y = T.fork + t * (T.h - T.fork), r = T.rx * Math.sin(Math.min(1, 0.35 + (1 - t) * 1.15) * 1.5708) * (t > 0.88 ? (1 - t) * 7 + 0.1 : 1) * (0.45 + R() * 0.25), o = V(Math.cos(a), 0, Math.sin(a)); clumps.push({ p: V(o.x * r, y, o.z * r), o, d: 1 }); }
  else for (let i = 0; i < N; i++) {
    // even points over the crown, most on its skin and some inside, squeezed flat for an umbrella crown
    const f = (i + 0.5) / N, cy = 1 - 1.62 * f, a = i * 2.39996 + J(0.35), sr = Math.sqrt(Math.max(0, 1 - cy * cy)), k = i % 5 === 4 ? 0.45 : 0.74 + R() * 0.2, y = cy * (1 - T.flat * 0.35) + (T.flat ? 0.15 * (1 - sr) : 0), o = V(Math.cos(a) * sr, y, Math.sin(a) * sr);
    clumps.push({ p: mid.clone().add(V(o.x * T.rx * k, o.y * T.ry * k, o.z * T.rx * k)), o: V(o.x, o.y * 0.8 + 0.15, o.z).normalize(), d: k });
  }
  // wood
  const lean = V(J(0.18), 0, J(0.18));
  if (T.mast) limb(bark, [V(0, -0.1, 0), V(lean.x * 0.4, T.h * 0.4, 0), V(0, T.h - 0.4, 0)], T.trunk, 0.03, far ? 3 : 8, far ? 4 : 8, T.bark, far ? 0 : 0.5, ring);
  else {
    const top = V(lean.x * 2, T.fork, lean.z * 2); limb(bark, [V(0, -0.15, 0), V(lean.x, T.fork * 0.5, -lean.z), top], T.trunk, T.trunk * 0.78, far ? 3 : 14, far ? 5 : 11, T.bark, far ? 0.3 : 0.85, ring);
    const arms: THREE.Vector3[][] = []; for (let i = 0; i < T.limbs; i++) { const a = (i / T.limbs) * 6.283 + J(0.35), rr = T.rx * (0.42 + R() * 0.16), e = mid.clone().add(V(Math.cos(a) * rr, T.ry * (T.flat ? 0.05 : -0.05 + R() * 0.45), Math.sin(a) * rr)), m = top.clone().lerp(e, 0.5).add(V(Math.cos(a) * (T.flat ? 0.7 : 0.25), T.flat ? -0.25 : 0.3, Math.sin(a) * (T.flat ? 0.7 : 0.25))); arms.push([top.clone().add(V(0, -0.12, 0)), m, e]); limb(bark, arms[i], T.trunk * 0.62, T.trunk * 0.2, far ? 2 : 6, far ? 3 : 7, T.bark); }
    if (!T.flat) { const e = mid.clone().add(V(J(0.4), T.ry * 0.55, J(0.4))); arms.push([top.clone().add(V(0, -0.1, 0)), top.clone().lerp(e, 0.5).add(V(J(0.3), 0, J(0.3))), e]); limb(bark, arms[arms.length - 1], T.trunk * 0.66, T.trunk * 0.18, far ? 2 : 6, far ? 3 : 7, T.bark); }
    if (!far) for (const c of clumps) { let bd = 1e9, from = top; for (const w of arms) { const q = new THREE.CatmullRomCurve3(w); for (const t of [0.45, 0.7, 0.98]) { const p = q.getPoint(t), d = p.distanceTo(c.p) + (p.y > c.p.y + 0.4 ? 1.2 : 0); if (d < bd) { bd = d; from = p; } } } const m = from.clone().lerp(c.p, 0.5).add(V(J(0.2), 0.12, J(0.2))); limb(bark, [from, m, c.p], T.trunk * 0.17, 0.014, 3, 4, T.bark.map((v) => v * 0.8)); }
  }
  // leaves
  for (const c of clumps) {
    const low = Math.max(0, Math.min(1, (c.p.y - (mid.y - T.ry)) / (T.ry * 2))), ao = T.mast ? 0.75 + 0.25 * R() : (0.5 + 0.5 * low) * (c.d < 0.5 ? 0.5 : 0.82 + R() * 0.24), hue = J(0.12);
    const m = far ? (T.mast ? 1 : c.d < 0.5 ? 0 : 2) : Math.round(T.cards * (T.mast ? 1.5 : 2.2)), sz = T.size * (far ? 1.55 : T.mast ? 0.85 : 0.7);
    for (let k = 0; k < m; k++) { const o = c.o.clone().add(V(J(0.95), J(0.75), J(0.95))).normalize(), p = c.p.clone().addScaledVector(o, (T.mast ? 0.12 : far ? 0.34 : 0.16 + 0.34 * R()) * T.size * (far ? 0.6 : 1)); card(p, o, sz * (0.8 + R() * 0.4), ao, hue); }
  }
  return { bark: bark.geo(), leaf: leaf.geo() };
}
/** Which tree fits: big crowns only where there is room for them. */
export const pickTree = (room: number, u: number) => (room > 3.6 ? (u < 0.4 ? 0 : u < 0.62 ? 2 : u < 0.8 ? 3 : 1) : room > 2 ? (u < 0.6 ? 1 : u < 0.85 ? 4 : 0) : u < 0.55 ? 4 : 1);
/** A shrub without a trunk: a dark hedge bush, or bougainvillea with its pink bracts hanging over a wall. */
export function shrub(kind: 'bush' | 'boug'): THREE.BufferGeometry {
  const b = new Buf(); let s = kind === 'boug' ? 4711 : 977; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), J = (v: number) => (R() - 0.5) * 2 * v, pink = kind === 'boug', n = pink ? 54 : 40, rx = pink ? 0.95 : 0.7, ry = pink ? 0.6 : 0.62;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, cy = 1 - 1.55 * f, a = i * 2.39996 + J(0.4), sr = Math.sqrt(Math.max(0, 1 - cy * cy)), k = 0.55 + R() * 0.45, o = V(Math.cos(a) * sr, cy, Math.sin(a) * sr), p = V(o.x * rx * k, ry * (0.75 + cy * 0.75 * k), o.z * rx * k), g = o.clone().add(V(J(0.6), J(0.4) + (pink ? 0.1 : 0.35), J(0.6))).normalize(), w = V(J(1), J(1), J(1)).cross(g).normalize().multiplyScalar(pink ? 0.27 : 0.25), t = g.clone().multiplyScalar(pink ? 0.62 : 0.52), flower = pink && i % 9 < 5, cell = flower ? 2 : 0, u0 = (cell % 2) / 2, v0 = 0.5 - (cell >> 1) / 2;
    const nn = V(o.x, 0.55 + Math.max(0, o.y), o.z).add(V(J(0.3), J(0.3), J(0.3))).normalize(), c = flower ? [1.05, 0.34, 9.5] : pink ? [1.35, 1.2, 1] : [1.15, 1.1, 0.9], ao = 0.45 + 0.5 * Math.max(0, Math.min(1, p.y / (ry * 1.5))), q = b.verts, base = p.clone().addScaledVector(g, -0.2);
    for (const [e, h, uu, vv] of [[-1, 0, 0.002, 0.002], [1, 0, 0.498, 0.002], [1, 1, 0.498, 0.498], [-1, 1, 0.002, 0.498]]) { b.p.push(base.x + w.x * e + t.x * h, Math.max(-0.05, base.y + w.y * e + t.y * h), base.z + w.z * e + t.z * h); b.n.push(nn.x, nn.y, nn.z); b.u.push(u0 + uu, v0 + vv); const m = ao * (0.75 + 0.25 * h) * (0.88 + R() * 0.2); b.c.push(c[0] * m, c[1] * m, c[2] * m); } b.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  return b.geo();
}
/** A flower bed's worth of one kind of flower, about 70 cm across. Drawn without a texture, so it also does for the lightest mode. */
export function bloom(petal: string, heart: string, seed: number): THREE.BufferGeometry {
  const b = new Buf(), P = hex(petal), H = hex(heart); let s = seed * 7919; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = 0.34 * Math.sqrt(R()), h = 0.12 + R() * 0.2, x = Math.cos(a) * r, z = Math.sin(a) * r, q = R() * 6.283, w = 0.035 + R() * 0.03, k = b.verts, g = 0.7 + R() * 0.5; b.p.push(x - Math.sin(q) * w, 0, z + Math.cos(q) * w, x + Math.sin(q) * w, 0, z - Math.cos(q) * w, x + Math.cos(q) * h * 0.7, h, z + Math.sin(q) * h * 0.7); for (const d of [0.5, 0.5, 1.2]) { b.n.push(Math.cos(q) * 0.4, 0.9, Math.sin(q) * 0.4); b.u.push(0, 0); b.c.push(0.09 * g * d, 0.2 * g * d, 0.035 * g * d); } b.i.push(k, k + 1, k + 2); }
  for (let i = 0; i < 24; i++) { const a = i * 2.4 + R() * 0.5, r = 0.33 * Math.sqrt((i + 0.5) / 24), y = 0.24 + R() * 0.13 - r * 0.15, x = Math.cos(a) * r, z = Math.sin(a) * r, t = 0.032 + R() * 0.016, tx = (R() - 0.5) * 0.9 + x, tz = (R() - 0.5) * 0.9 + z, l = Math.hypot(tx, 1, tz), n = [tx / l, 1 / l, tz / l], g = 0.8 + R() * 0.35, k = b.verts; b.p.push(x, y + 0.014, z); b.n.push(...n); b.u.push(0, 0); b.c.push(H[0], H[1], H[2]); for (let j = 0; j < 6; j++) { const e = (j / 6) * 6.283, dx = Math.cos(e) * t, dz = Math.sin(e) * t; b.p.push(x + dx, y - (dx * n[0] + dz * n[2]) / n[1], z + dz); b.n.push(...n); b.u.push(0, 0); b.c.push(P[0] * g, P[1] * g, P[2] * g); } for (let j = 0; j < 6; j++) b.i.push(k, k + 1 + ((j + 1) % 6), k + 1 + j); }
  return b.geo();
}
/** Royal palm: a pale ringed trunk and arching fronds, as they stand along the riverfront and the big roads. */
export function palm(): { trunk: THREE.BufferGeometry; frond: THREE.BufferGeometry } {
  const t = new Buf(), f = new Buf(); let s = 90210; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), H = 6.6; limb(t, [V(0, -0.1, 0), V(0.06, H * 0.5, 0.02), V(0.02, H, -0.03)], 0.24, 0.15, 12, 9, [1.5, 1.42, 1.3], 0.35); limb(t, [V(0.02, H - 0.05, -0.03), V(0.02, H + 0.5, -0.03), V(0.02, H + 1.05, -0.03)], 0.15, 0.07, 4, 8, [0.62, 1.05, 0.42]);
  for (let i = 0; i < 15; i++) { const a = i * 2.39996, up = 1.15 - (i / 15) * 1.25 + R() * 0.12, L = 2.9 + R() * 0.5, ca = Math.cos(a), sa = Math.sin(a), at = (u: number) => { const e = up - u * u * 1.35 - u * 0.35, r = L * u * (1 - 0.12 * u); return V(0.02 + ca * r * Math.cos(e * 0.6), H + 0.95 + r * Math.sin(e) * 0.9, -0.03 + sa * r * Math.cos(e * 0.6)); };
    for (let k = 0; k < 6; k++) f.tube(at(k / 6).toArray(), at((k + 1) / 6).toArray(), 0.028 * (1 - k / 7), [0.2, 0.26, 0.07], 3);
    for (let k = 1; k < 25; k++) { const u = k / 25, p = at(u), d = at(Math.min(1, u + 0.04)).sub(p).normalize(), l = 0.62 * Math.sin(Math.min(1, u * 1.25 + 0.18) * 2.75) + 0.12; for (const q of [-1, 1]) { const out = V(-sa * q, 0, ca * q), tip = p.clone().addScaledVector(out, l * 0.86).addScaledVector(d, l * 0.5).add(V(0, -l * (0.28 + 0.3 * u + R() * 0.12), 0)), m = p.clone().lerp(tip, 0.5).add(V(0, l * 0.1, 0)), w = d.clone().multiplyScalar(0.042), g = 0.78 + R() * 0.4 - i * 0.012, o = f.verts; for (const [v, c] of [[p.clone().sub(w), 0.7], [p.clone().add(w), 0.7], [m.clone().add(w), 1], [m.clone().sub(w), 1], [tip, 1.25]] as const) { f.p.push(v.x, v.y, v.z); f.n.push(out.x * 0.35 + d.x * 0.1, 0.85, out.z * 0.35 + d.z * 0.1); f.u.push(0, 0); f.c.push(0.115 * g * c, 0.205 * g * c, 0.045 * g * c); } f.i.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 2, o + 4); } } }
  return { trunk: t.geo(), frond: f.geo() };
}
