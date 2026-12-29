import { hex, rng, type Buf } from './geo';
import type { Bufs } from './building';

/**
 * Boundary walls. Every empty plot, school and godown in Kota stands behind one, and hardly two are alike: painted plaster between piers, bare brick,
 * ready-made concrete planks, or a low wall with a grille. Where the wall faces a road there is often an iron gate and an advert.
 */
const PLASTER = ['#d9cbb0', '#cdb893', '#cfd2c8', '#d6a98a', '#b4c3c0', '#e2dccb', '#c9835e', '#d8c48a', '#c4ccb4'].map(hex), RAW = hex('#a39e94'), COPE = hex('#b9b4a8'), IRON = hex('#2b2d30'), GATES = ['#27435c', '#2f4a36', '#1f2124', '#6d2a22', '#8a8f94', '#7a5a2c'].map(hex), WHITE = hex('#e6e1d4');
export type Greenery = (what: 'tuft' | 'boug' | 'bush', x: number, z: number, y: number, s: number) => void;
/** `road` tells on which side the street runs: 1 or -1, 0 without one. */
export function plotWall(f: number[], far: Bufs, near: Bufs, road: number, green: Greenery) {
  const [, x0, z0, x1, z1] = f, L = Math.hypot(x1 - x0, z1 - z0), r = [(x1 - x0) / L, (z1 - z0) / L], d = [-r[1], r[0]], o = [x0, 0, z0], R = rng(Math.floor(Math.abs(x0 * 37.3 + z0 * 91.7))), u = R(), h = 1.72 + R() * 0.28, tone = PLASTER[Math.floor(R() * PLASTER.length)], raw = (k: number) => RAW.map((v) => v * k);
  // where the gate goes
  const gw = 3 + R() * 0.7, gated = road !== 0 && L > gw + 5 && R() < 0.5, ga = gated ? 2 + R() * (L - gw - 4) : L, gb = gated ? ga + gw : L, runs = gated ? [[0, ga], [gb, L]] : [[0, L]];
  const cope = (B: Buf, a: number, b: number, y: number, w = 0.17) => B.box(o, r, d, a, b, y, y + 0.07, -w, w, COPE, 0.33, 1 | 2 | 4 | 8 | 16 | 32);
  for (const [a, b] of runs) {
    const W = b - a; if (W < 0.3) continue; const n = Math.max(1, Math.round(W / 3.1)), s = W / n;
    if (u < 0.44) { // painted plaster between piers, mostly in two tones with a cement foot
      const two = R() < 0.55, y = two ? 0.75 : 0.26, low = two ? tone.map((v) => v * 0.62) : raw(0.8); far.cemen.box(o, r, d, a, b, 0, 0.2, -0.15, 0.15, raw(0.86), 0.33, 1 | 2 | 16); far.wall.box(o, r, d, a, b, 0.2, y, -0.112, 0.112, low, 0.33, 1 | 2); far.wall.box(o, r, d, a, b, y, h, -0.11, 0.11, tone, 0.33, 1 | 2 | 4 | 8); cope(far.cemen, a, b, h);
      for (let i = 0; i <= n; i++) { const x = Math.min(b - 0.17, Math.max(a + 0.17, a + i * s)); far.wall.box(o, r, d, x - 0.17, x + 0.17, 0, h + 0.1, -0.17, 0.17, i % 1 ? tone : tone.map((v) => v * 0.94), 0.33, 1 | 2 | 4 | 8); near.cemen.box(o, r, d, x - 0.22, x + 0.22, h + 0.1, h + 0.17, -0.22, 0.22, COPE, 0.33, 63); }
      if (u < 0.16) wire(near, o, r, d, a, b, h + 0.1, n, s);
    } else if (u < 0.6) { // bare brick, never finished
      far.brick.box(o, r, d, a, b, 0, h, -0.115, 0.115, [0.95, 0.9, 0.86], 0.33, 1 | 2 | 4 | 8); far.cemen.box(o, r, d, a, b, 0.62, 0.74, -0.12, 0.12, raw(0.95), 0.33, 1 | 2); cope(far.cemen, a, b, h, 0.14); for (let i = 0; i <= n; i++) { const x = Math.min(b - 0.14, Math.max(a + 0.14, a + i * s)); far.cemen.box(o, r, d, x - 0.14, x + 0.14, 0, h + 0.02, -0.15, 0.15, raw(0.98), 0.33, 1 | 2 | 4 | 8); }
    } else if (u < 0.84) { // concrete planks slotted into posts
      const m = Math.max(1, Math.round(W / 2.15)), w = W / m, k = 6, ph = h / k; for (let i = 0; i <= m; i++) { const x = a + i * w; far.cemen.box(o, r, d, x - 0.075, x + 0.075, 0, h + 0.09, -0.09, 0.09, raw(0.84), 0.33, 1 | 2 | 4 | 8 | 16); }
      for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const t = 0.86 + R() * 0.24, xa = a + i * w, xb = xa + w, y = j * ph, sl = 0.012; for (const q of [1, -1]) { const P = (x: number, yy: number, z: number) => [o[0] + r[0] * x + d[0] * z * q, yy, o[2] + r[1] * x + d[1] * z * q], A = q > 0 ? xa : xb, B = q > 0 ? xb : xa; far.cemen.quad(P(A, y, 0.032 + sl), P(B, y, 0.032 + sl), P(B, y + ph, 0.032), P(A, y + ph, 0.032), [A * 0.33 + j * 0.37, j * 0.21, B * 0.33 + j * 0.37, j * 0.21 + ph * 0.33], raw(t)); } }
      if (u > 0.76) wire(near, o, r, d, a, b, h + 0.06, m, w);
    } else { // low wall and an iron grille between piers
      const y = 0.85; far.stone.box(o, r, d, a, b, 0, y, -0.13, 0.13, tone, 0.33, 1 | 2 | 4 | 8); cope(far.cemen, a, b, y, 0.18); for (let i = 0; i <= n; i++) { const x = Math.min(b - 0.2, Math.max(a + 0.2, a + i * s)); far.stone.box(o, r, d, x - 0.2, x + 0.2, 0, h + 0.12, -0.2, 0.2, tone.map((v) => v * 0.9), 0.33, 1 | 2 | 4 | 8); far.cemen.box(o, r, d, x - 0.26, x + 0.26, h + 0.12, h + 0.2, -0.26, 0.26, COPE, 0.33, 63); if (i < n) { for (const yy of [y + 0.16, h - 0.08]) near.flat.box(o, r, d, x, x + s, yy, yy + 0.035, -0.018, 0.018, IRON, 1, 1 | 2 | 16 | 32); for (let q = 0.32; q < s - 0.2; q += 0.15) near.flat.box(o, r, d, x + q, x + q + 0.018, y + 0.07, h + 0.05, -0.009, 0.009, IRON, 1, 1 | 2 | 4 | 8); } }
    }
    // painted adverts on the street side
    if (road && u < 0.44 && W > 4.4) for (let x = a + 1.2 + R() * 3; x + 3.1 < b; x += 4.2 + R() * 9) { if (R() < 0.42) continue; const i = Math.floor(R() * 8), U = (i % 2) / 2, T = 1 - ((i >> 1) + 1) / 4, w = 2.75, z = 0.118 * road, A = road > 0 ? x : x + w, B = road > 0 ? x + w : x, P = (q: number, y: number) => [o[0] + r[0] * q + d[0] * z, y, o[2] + r[1] * q + d[1] * z]; far.ad.quad(P(A, 0.24), P(B, 0.24), P(B, 0.24 + w / 2), P(A, 0.24 + w / 2), [U + 0.002, T + 0.002, U + 0.498, T + 0.248]); }
    for (let x = a + R() * 0.8; x < b; x += 0.35 + R() * 1.7) { const q = R() < 0.5 ? 1 : -1, z = (0.17 + R() * R() * 0.6) * q; green('tuft', o[0] + r[0] * x + d[0] * z, o[2] + r[1] * x + d[1] * z, 0, 0.6 + R() * 0.9); }
    if (u < 0.6 || u > 0.84) for (let x = a + 2 + R() * 14; x < b - 1.5; x += 7 + R() * 26) { const z = road ? -0.55 * road : 0.55; green(R() < 0.62 ? 'boug' : 'bush', o[0] + r[0] * x + d[0] * z, o[2] + r[1] * x + d[1] * z, 0.55 + R() * 0.35, 0.95 + R() * 0.5); }
  }
  if (gated) { // two leaves of sheet iron between square pillars
    const c = GATES[Math.floor(R() * GATES.length)], pc = u < 0.44 ? tone : u < 0.6 ? hex('#a5573f') : WHITE, H = h + 0.28, z = 0.02 * road; for (const x of [ga - 0.05, gb + 0.05]) { (u > 0.44 && u < 0.6 ? far.brick : far.stone).box(o, r, d, x - 0.24, x + 0.24, 0, H, -0.24, 0.24, pc, 0.33, 1 | 2 | 4 | 8); far.cemen.box(o, r, d, x - 0.31, x + 0.31, H, H + 0.09, -0.31, 0.31, COPE, 0.33, 63); near.panel.box(o, r, d, x - 0.09, x + 0.09, H + 0.09, H + 0.3, -0.09, 0.09, WHITE, 1, 1 | 2 | 4 | 8 | 16); }
    const a = ga + 0.2, b = gb - 0.2, m = (a + b) / 2, H2 = h + 0.02; for (const [p, q] of [[a, m - 0.012], [m + 0.012, b]]) { far.tin.box(o, r, d, p, q, 0.09, H2, z - 0.02, z + 0.02, c, 1.4, 1 | 2 | 16); for (const y of [0.09, H2 * 0.52, H2 - 0.06]) near.flat.box(o, r, d, p, q, y, y + 0.06, z - 0.045, z + 0.045, c.map((v) => v * 0.7), 1, 1 | 2 | 16 | 32); for (const x of [p, q - 0.06]) near.flat.box(o, r, d, x, x + 0.06, 0.09, H2, z - 0.045, z + 0.045, c.map((v) => v * 0.7), 1, 1 | 2 | 4 | 8); for (let x = p + 0.12; x < q; x += 0.16) near.flat.box(o, r, d, x, x + 0.02, H2, H2 + 0.13, z - 0.01, z + 0.01, c.map((v) => v * 0.8), 1, 1 | 2 | 4 | 8); }
    near.steel.box(o, r, d, m - 0.12, m + 0.12, 1.0, 1.05, z - 0.06, z + 0.06, [0.6, 0.6, 0.62], 1, 63);
  }
}
/** Three strands of barbed wire on leaning irons. */
function wire(near: Bufs, o: number[], r: number[], d: number[], a: number, b: number, y: number, n: number, s: number) {
  const P = (x: number, yy: number, z: number) => [o[0] + r[0] * x + d[0] * z, yy, o[2] + r[1] * x + d[1] * z]; for (let i = 0; i <= n; i++) near.flat.tube(P(a + i * s, y - 0.1, 0), P(a + i * s, y + 0.42, 0.2), 0.016, IRON, 4); for (const [t, z] of [[0.13, 0.06], [0.27, 0.13], [0.41, 0.195]]) near.flat.tube(P(a, y + t, z), P(b, y + t, z), 0.006, [0.2, 0.19, 0.18], 3);
}
/** The lined canal: joints in the concrete, a white coping with worn paint, and green slime where the water reaches. */
export function canalBank(f: number[], far: Bufs, near: Bufs, green: Greenery) {
  const [, x0, z0, x1, z1] = f, L = Math.hypot(x1 - x0, z1 - z0), r = [(x1 - x0) / L, (z1 - z0) / L], d = [-r[1], r[0]], o = [x0, 0, z0], R = rng(Math.floor(Math.abs(x0 * 13.7 + z0 * 57.1))); far.cemen.box(o, r, d, 0, L, 0, 0.78, -0.17, 0.17, RAW, 0.33, 1 | 2 | 4 | 8); far.wall.box(o, r, d, 0, L, 0.78, 0.88, -0.22, 0.22, WHITE, 0.33, 1 | 2 | 4 | 8 | 16 | 32); near.cemen.box(o, r, d, 0, L, 0, 0.16 + R() * 0.05, -0.185, 0.185, [0.16, 0.19, 0.11], 0.33, 1 | 2 | 16);
  for (let x = 1.5; x < L; x += 3) near.flat.box(o, r, d, x - 0.012, x + 0.012, 0.16, 0.78, -0.176, 0.176, [0.1, 0.095, 0.085], 1, 1 | 2); for (let x = R() * 2; x < L; x += 0.5 + R() * 2.4) { const z = (0.24 + R() * 0.7) * (R() < 0.5 ? 1 : -1); green('tuft', x0 + r[0] * x + d[0] * z, z0 + r[1] * x + d[1] * z, 0, 0.7 + R() * 0.9); }
}
