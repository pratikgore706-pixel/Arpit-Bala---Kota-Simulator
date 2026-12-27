import { Buf, hex, rng } from './geo';
import { INTERIOR, SIGN_COLS, SIGN_ROWS, signsOf, signLit } from './atlas';
import type { Lamp } from '../gfx/lightgrid';
import * as THREE from 'three';

export type Bld = { id: number; kind: string; floors: number; shops: string[]; fr: number; pts: Float32Array; name?: string; cx: number; cz: number; r: number; h: number; doors: { x: number; z: number; nx: number; nz: number; kind: string; sign: number; label: string }[] };
export type Bufs = Record<'wall' | 'flat' | 'win' | 'rail' | 'sign' | 'shutter' | 'inner' | 'tin' | 'brick' | 'banner' | 'ad', Buf>;
export const newBufs = (): Bufs => ({ wall: new Buf(), flat: new Buf(), win: new Buf(), rail: new Buf(), sign: new Buf(), shutter: new Buf(), inner: new Buf(), tin: new Buf(), brick: new Buf(), banner: new Buf(), ad: new Buf() });

const PAINT = ['#e8d9b5', '#d9a66b', '#e2b7a0', '#b9d3c7', '#a8c4d9', '#e9e3d2', '#d98f7a', '#c9b8d8', '#f0d584', '#9fc2a5', '#cfd5d8', '#e6a35c', '#7fb0b5', '#f2e6c9', '#c77b62', '#dcc7a1'].map(hex);
const TRIM = ['#8a2f22', '#ffffff', '#2c5e6e', '#6b3f22', '#b5531f', '#31506e', '#4d6b3a', '#f7f0dc'].map(hex);
const GREY = hex('#9b978f'), DARK = hex('#2b2a2c'), TANK = hex('#141416'), WHITE = hex('#e6e2d8');
export const FH = 3.1;

/** Builds one house, hostel or institute from its footprint. `near` collects detail that is only drawn close by. */
export function building(b: Bld, far: Bufs, near: Bufs, lamps: Lamp[]) {
  const R = rng(b.id + 11), n = b.pts.length / 2, col = PAINT[Math.floor(R() * PAINT.length)], tr = TRIM[Math.floor(R() * TRIM.length)], unpainted = b.kind === 'house' && R() < 0.12;
  const coach = b.kind === 'coaching', host = b.kind === 'hostel' || b.kind === 'hotel', G = b.kind === 'hospital' ? 3.8 : coach ? 4 : 3.3, H = b.h, body = coach ? (R() < 0.55 ? hex('#e9ebe8') : col) : col;
  const wallB = unpainted ? far.brick : far.wall; const wc = unpainted ? [0.85, 0.8, 0.78] : body; const band = R() < 0.45, plinth = 0.45;
  const streets: number[] = [];
  for (let e = 0; e < n; e++) {
    const x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[((e + 1) % n) * 2], z1 = b.pts[((e + 1) % n) * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) continue;
    // footprints run counter-clockwise in (x, z), so walk the edge backwards to keep faces pointing out
    const r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]], o = [x1, 0, z1], st = (b.fr >> (2 * e)) & 3; if (st === 1) streets.push(e);
    const P = (x: number, y: number, z = 0) => [o[0] + r[0] * x + f[0] * z, y, o[2] + r[1] * x + f[1] * z];
    const wall = (xa: number, xb: number, ya: number, yb: number, c = wc, bu = wallB) => { if (xb - xa > 0.01 && yb - ya > 0.01) bu.quad(P(xa, ya), P(xb, ya), P(xb, yb), P(xa, yb), [xa * 0.33, ya * 0.33, xb * 0.33, yb * 0.33], c); };
    if (st !== 1 || b.kind === 'shed' || L < 2.4) {
      wall(0, L, 0, H);
      const paint = st === 0 && b.kind !== 'shed' && L > 5.5 && R() < 0.42; if (paint) { const w = Math.min(L * 0.72, 6.4), x = L * (0.3 + R() * 0.4), y = 0.55 + R() * 0.3, x0 = Math.max(0.3, Math.min(L - w - 0.3, x - w / 2)), i = Math.floor(R() * 8), u = (i % 2) / 2, v = 1 - ((i >> 1) + 1) / 4; far.ad.quad(P(x0, y, 0.02), P(x0 + w, y, 0.02), P(x0 + w, y + w / 2, 0.02), P(x0, y + w / 2, 0.02), [u + 0.002, v + 0.002, u + 0.498, v + 0.248]); }
      if (st === 0 && b.kind !== 'shed' && L > 3) for (let k = paint ? 1 : 0; k < b.floors; k++) { const m = Math.floor(L / 4); for (let q = 0; q < m; q++) if (R() < 0.55) { const x = ((q + 0.5) * L) / m, y = (k ? G + (k - 1) * FH : 0) + 1.1, c = cellW(R, 0.22); (k < 6 ? near : near).win.quad(P(x - 0.45, y, 0.03), P(x + 0.45, y, 0.03), P(x + 0.45, y + 1.1, 0.03), P(x - 0.45, y + 1.1, 0.03), c); near.wall.box(o, r, f, x - 0.6, x + 0.6, y + 1.15, y + 1.22, 0, 0.35, WHITE); } }
      if (st === 0 && R() < 0.5) near.flat.tube(P(L * 0.12, 0, 0.09), P(L * 0.12, H, 0.09), 0.055, hex('#8b8a80'), 5);
      continue;
    }
    // ---------- street front
    const bays = Math.max(1, Math.round(L / (coach ? 3.4 : 3))), bw = L / bays, shopN = b.shops.length ? Math.min(bays, Math.max(b.shops.length, Math.round(bays * 0.7))) : 0, first = streets.length === 1;
    const signs: number[] = [];
    // ground floor
    const open = R() < 0.75; let entry = -1; if (!shopN || shopN < bays) entry = shopN ? bays - 1 : Math.floor(R() * bays);
    for (let q = 0; q < bays; q++) {
      const a = q * bw, z = a + bw; const isShop = q < shopN && q !== entry;
      if (isShop) {
        const kind = b.shops[q % b.shops.length], pool = signsOf(kind), sg = pool.length ? pool[Math.floor(R() * pool.length)] : signsOf('shop')[Math.floor(R() * 6)], up = R() < (kind === 'medical' || kind === 'cafe' || kind === 'food' || kind === 'kachori' || kind === 'mess' ? 0.75 : 0.42), s0 = a + 0.18, s1 = z - 0.18, y1 = 2.65;
        wall(a, s0, 0, G); wall(s1, z, 0, G); wall(s0, s1, y1, G); wall(s0, s1, 0, 0.22, GREY);
        far.shutter.quad(P(s0, 0.22, -0.12), P(s1, 0.22, -0.12), P(s1, up ? 0.22 : y1, -0.12), P(s0, up ? 0.22 : y1, -0.12), [0, 0, (s1 - s0) / 1.4, 1.7], TRIM[Math.floor(R() * TRIM.length)].map((v) => 0.25 + v * 0.7));
        if (up) { // lit room behind the shutter line
          const D = 2.1, i = INTERIOR[kind] ?? 11, uv = [(i % 4) / 4 + 0.004, 1 - ((i >> 2) + 1) / 4 + 0.004, ((i % 4) + 1) / 4 - 0.004, 1 - (i >> 2) / 4 - 0.004], mu = (uv[0] + uv[2]) / 2, w = [mu, uv[3] - 0.012, mu + 0.004, uv[3] - 0.006];
          const B = far.inner; B.quad(P(s0, 0.22, -D), P(s1, 0.22, -D), P(s1, y1, -D), P(s0, y1, -D), uv); const sl = [uv[0] + 0.085, uv[1], uv[0], uv[3]], sr = [uv[2], uv[1], uv[2] - 0.085, uv[3]]; B.quad(P(s0, 0.22, 0), P(s0, 0.22, -D), P(s0, y1, -D), P(s0, y1, 0), sl, [0.62, 0.6, 0.57]); B.quad(P(s1, 0.22, -D), P(s1, 0.22, 0), P(s1, y1, 0), P(s1, y1, -D), sr, [0.62, 0.6, 0.57]); B.quad(P(s0, 0.22, 0), P(s1, 0.22, 0), P(s1, 0.22, -D), P(s0, 0.22, -D), w, [0.42, 0.38, 0.35]); B.quad(P(s0, y1, -D), P(s1, y1, -D), P(s1, y1, 0), P(s0, y1, 0), w, [0.95, 0.95, 0.9]);
          near.flat.box(o, r, f, s0 + 0.3, s1 - 0.3, y1 - 0.09, y1 - 0.05, -1.1, -1.04, [4, 4, 3.6]);
          const c = P((s0 + s1) / 2, 0, 0.9); lamps.push({ x: c[0], y: 2.4, z: c[2], color: new THREE.Color(1, 0.86, 0.62), power: 0.95, radius: 6.5, dir: [f[0], f[1]], w: 1 });
        }
        if (!signs.includes(sg)) signs.push(sg);
        const c = sg % SIGN_COLS, rr = Math.floor(sg / SIGN_COLS), uv = [c / SIGN_COLS, 1 - (rr + 1) / SIGN_ROWS, (c + 1) / SIGN_COLS, 1 - rr / SIGN_ROWS];
        const sw = Math.min(s1 - s0 + 0.24, 4.2), sx = (s0 + s1) / 2; far.sign.quad(P(sx - sw / 2, 2.72, 0.2), P(sx + sw / 2, 2.72, 0.2), P(sx + sw / 2, 2.72 + sw / 4, 0.2), P(sx - sw / 2, 2.72 + sw / 4, 0.2), uv); near.flat.box(o, r, f, sx - sw / 2, sx + sw / 2, 2.72, 2.72 + sw / 4, 0.02, 0.19, DARK, 1, 2 | 4 | 8 | 16 | 32);
        if (signLit(sg) && !up) { const p = P(sx, 0, 0.8); lamps.push({ x: p[0], y: 3, z: p[2], color: new THREE.Color(1, 0.8, 0.55), power: 0.35, radius: 4.5, dir: [f[0], f[1]], w: 1, flicker: R() < 0.12 ? 0.6 + R() : 0 }); }
        if (R() < 0.5) { const yy = 2.68, d = 1.1 + R() * 0.5, cc = TRIM[Math.floor(R() * TRIM.length)]; near.tin.quad(P(s0 - 0.1, yy - 0.35, d), P(s1 + 0.1, yy - 0.35, d), P(s1 + 0.1, yy, 0.05), P(s0 - 0.1, yy, 0.05), [0, 0, (s1 - s0) / 1.2, 1], cc.map((v) => 0.3 + v * 0.7)); near.tin.quad(P(s0 - 0.1, yy, 0.04), P(s1 + 0.1, yy, 0.04), P(s1 + 0.1, yy - 0.36, d - 0.01), P(s0 - 0.1, yy - 0.36, d - 0.01), [0, 0, (s1 - s0) / 1.2, 1], [0.35, 0.33, 0.3]); near.flat.tube(P(s0, yy - 0.35, d - 0.05), P(s0, 1.5, 0.05), 0.02, DARK); near.flat.tube(P(s1, yy - 0.35, d - 0.05), P(s1, 1.5, 0.05), 0.02, DARK); }
        near.wall.box(o, r, f, s0, s1, 0, 0.22, 0, 0.35, GREY.map((v) => v * 1.0), 0.33, 1 | 4 | 8 | 16);
        const d = P((s0 + s1) / 2, 0, 0.6); b.doors.push({ x: d[0], z: d[2], nx: f[0], nz: f[1], kind, sign: sg, label: '' });
      } else if (q === entry) {
        const m = (a + z) / 2, dw = coach ? 1.3 : 0.7, y1 = coach ? 2.9 : 2.3; wall(a, m - dw, 0, G); wall(m + dw, z, 0, G); wall(m - dw, m + dw, y1, G);
        const lit = host || coach; if (lit) { const i = INTERIOR[coach ? 'coaching' : 'hostel'], uv = [(i % 4) / 4 + 0.004, 1 - ((i >> 2) + 1) / 4 + 0.004, ((i % 4) + 1) / 4 - 0.004, 1 - (i >> 2) / 4 - 0.004], w = [uv[0] + 0.12, uv[3] - 0.012, uv[0] + 0.124, uv[3] - 0.006], B = far.inner; B.quad(P(m - dw, 0.1, -1.6), P(m + dw, 0.1, -1.6), P(m + dw, y1, -1.6), P(m - dw, y1, -1.6), uv); const N = 0.22, c0 = [0.72, 0.69, 0.62], c1 = coach ? [0.1, 0.32, 0.5] : [0.42, 0.13, 0.08], frame = R; for (const q of [-1, 1]) { const x = m + q * dw, side = (y0: number, y2: number, z0: number, z1: number, cc: number[], off = 0) => { const X = x - q * off; q < 0 ? far.wall.quad(P(X, y0, z1), P(X, y0, z0), P(X, y2, z0), P(X, y2, z1), [0, 0, 0.4, 0.3], cc) : far.wall.quad(P(X, y0, z0), P(X, y0, z1), P(X, y2, z1), P(X, y2, z0), [0, 0, 0.4, 0.3], cc); }; side(0, 1.15, -1.6, 0, c1); side(1.15, 1.2, -1.6, 0, [0.05, 0.05, 0.05]); side(1.2, y1, -1.6, 0, c0); side(1.35, 1.95, -1.2, -0.5, frame() < 0.5 ? [0.75, 0.62, 0.12] : [0.1, 0.25, 0.4], 0.02); side(1.42, 1.88, -1.13, -0.57, [0.8, 0.8, 0.76], N * 0.12); } B.quad(P(m - dw, 0.1, 0), P(m + dw, 0.1, 0), P(m + dw, 0.1, -1.6), P(m - dw, 0.1, -1.6), w, [0.5, 0.45, 0.4]); B.quad(P(m - dw, y1, -1.6), P(m + dw, y1, -1.6), P(m + dw, y1, 0), P(m - dw, y1, 0), w, [0.6, 0.58, 0.55]); const p = P(m, 0, 0.8); lamps.push({ x: p[0], y: 2.6, z: p[2], color: new THREE.Color(0.95, 0.95, 1), power: 0.8, radius: 6, dir: [f[0], f[1]], w: 1 }); }
        else { far.rail.quad(P(m - dw, 0, -0.05), P(m + dw, 0, -0.05), P(m + dw, y1, -0.05), P(m - dw, y1, -0.05), railUV(5 + Math.floor(R() * 3), 1)); far.flat.quad(P(m - dw, 0, -0.35), P(m + dw, 0, -0.35), P(m + dw, y1, -0.35), P(m - dw, y1, -0.35), [0, 0, 1, 1], [0.03, 0.03, 0.035]); }
        near.wall.box(o, r, f, m - dw - 0.12, m + dw + 0.12, y1, y1 + 0.12, 0, 0.7, WHITE); near.wall.box(o, r, f, m - dw - 0.12, m - dw, 0, y1, 0, 0.12, tr); near.wall.box(o, r, f, m + dw, m + dw + 0.12, 0, y1, 0, 0.12, tr);
        const d = P(m, 0, 0.6); b.doors.push({ x: d[0], z: d[2], nx: f[0], nz: f[1], kind: b.kind, sign: -1, label: '' });
      } else {
        wall(a, z, 0, G); const m = (a + z) / 2, w = Math.min(0.75, bw * 0.3), c = cellW(R, 0.3); far.win.quad(P(m - w, 1, 0.02), P(m + w, 1, 0.02), P(m + w, 2.35, 0.02), P(m - w, 2.35, 0.02), c); near.wall.box(o, r, f, m - w - 0.15, m + w + 0.15, 2.4, 2.48, 0, 0.45, WHITE);
        if (R() < 0.3) { const px = a + 0.5 + R() * Math.max(0.1, bw - 1.2), k = Math.floor(R() * 8), py = 0.5 + R() * 0.3; near.banner.quad(P(px, py, 0.03), P(px + 0.95, py, 0.03), P(px + 0.95, py + 0.48, 0.03), P(px, py + 0.48, 0.03), [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2]); }
      }
    }
    // plinth and floor bands
    if (!shopN) near.wall.box(o, r, f, 0, L, 0, plinth, 0, 0.06, GREY, 0.33, 1 | 16);
    // upper floors
    const style = coach ? (R() < 0.6 ? 'glass' : 'fins') : host ? (R() < 0.7 ? 'gallery' : 'bays') : R() < 0.45 ? 'bays' : 'mixed', rail = Math.floor(R() * 8), ledge = 0.95 + R() * 0.25, solid = R() < 0.25;
    for (let k = 1; k < b.floors; k++) {
      const y = G + (k - 1) * FH;
      wall(0, L, y, y + FH, band && k % 2 ? wc.map((v) => v * 0.86) : wc);
      near.wall.box(o, r, f, 0, L, y - 0.1, y + 0.06, 0, style === 'gallery' ? ledge : 0.1, style === 'gallery' ? GREY.map((v) => v * 1.1) : tr);
      if (style === 'glass') {
        for (let q = 0; q < bays; q++) { const a = q * bw + 0.12, z = (q + 1) * bw - 0.12, on = R() < 0.2; far.win.quad(P(a, y + 0.55, 0.05), P(z, y + 0.55, 0.05), P(z, y + 2.75, 0.05), P(a, y + 2.75, 0.05), cell(on ? 10 : 6), on ? [1, 1, 1] : [0.6, 0.75, 0.95]); near.flat.box(o, r, f, z, z + 0.24, y, y + FH, 0, 0.16, tr); } continue;
      }
      if (style === 'gallery') railing(P, near, solid ? near.wall : null, 0.05, L - 0.05, y + 0.06, ledge, rail, tr, o, r, f);
      for (let q = 0; q < bays; q++) {
        const a = q * bw, m = a + bw / 2, on = 0.3, c = cellW(R, on);
        if (style === 'gallery') { // door and window behind a shared balcony
          const dc = cell(R() < 0.25 ? 11 : 3); far.win.quad(P(m - 1.1, y + 0.08, 0.02), P(m - 0.25, y + 0.08, 0.02), P(m - 0.25, y + 2.2, 0.02), P(m - 1.1, y + 2.2, 0.02), dc); far.win.quad(P(m + 0.05, y + 0.95, 0.02), P(m + 1.05, y + 0.95, 0.02), P(m + 1.05, y + 2.2, 0.02), P(m + 0.05, y + 2.2, 0.02), c);
          if (R() < 0.35) laundry(P, near, m - 1, m + 1, y + 1.75, ledge - 0.12, R); if (R() < 0.25) near.flat.box(o, r, f, m + 0.1, m + 0.8, y + 0.1, y + 0.75, 0.05, 0.55, hex('#cfd3cc'));
        } else {
          const balc = style === 'bays' ? q % 2 === 0 : R() < 0.3, w = Math.min(0.8, bw * 0.32);
          if (balc) { far.win.quad(P(m - w, y + 0.08, 0.02), P(m + w * 0.3, y + 0.08, 0.02), P(m + w * 0.3, y + 2.25, 0.02), P(m - w, y + 2.25, 0.02), cell(R() < 0.3 ? 14 : 6)); near.wall.box(o, r, f, a + 0.1, a + bw - 0.1, y - 0.12, y + 0.02, 0, 0.95, GREY); railing(P, near, solid ? near.wall : null, a + 0.12, a + bw - 0.12, y + 0.02, 0.93, rail, tr, o, r, f); if (R() < 0.45) laundry(P, near, a + 0.3, a + bw - 0.3, y + 1.8, 0.85, R); }
          else { far.win.quad(P(m - w, y + 0.95, 0.03), P(m + w, y + 0.95, 0.03), P(m + w, y + 2.3, 0.03), P(m - w, y + 2.3, 0.03), c); near.wall.box(o, r, f, m - w - 0.18, m + w + 0.18, y + 2.36, y + 2.45, 0, 0.5, WHITE); near.wall.box(o, r, f, m - w - 0.08, m + w + 0.08, y + 0.86, y + 0.95, 0, 0.12, tr);
            const t = R(); if (t < 0.22) ac(near, o, r, f, m - 0.4, y + 0.1, R); else if (t < 0.42) cooler(near, o, r, f, m - 0.42, y + 0.9); }
        }
      }
    }
    near.flat.tube(P(L - 0.14, 0, 0.09), P(L - 0.14, H, 0.09), 0.05, hex('#7d7a70'), 5);
    // big name board or hoarding
    if (first && (host || coach || b.kind === 'hospital' || b.kind === 'temple')) {
      const pool = signsOf(b.kind), s = pool[Math.floor(R() * pool.length)], c = s % SIGN_COLS, rr = Math.floor(s / SIGN_COLS), uv = [c / SIGN_COLS, 1 - (rr + 1) / SIGN_ROWS, (c + 1) / SIGN_COLS, 1 - rr / SIGN_ROWS], sw = Math.min(L * 0.92, coach ? 12 : 7), y = coach ? H - 0.2 : Math.min(H - 0.3, G + 0.15), zz = coach ? 0.4 : 1.32;
      far.sign.quad(P(L / 2 - sw / 2, y, zz), P(L / 2 + sw / 2, y, zz), P(L / 2 + sw / 2, y + sw / 4, zz), P(L / 2 - sw / 2, y + sw / 4, zz), uv); far.flat.box(o, r, f, L / 2 - sw / 2, L / 2 + sw / 2, y, y + sw / 4, zz - 0.16, zz - 0.01, DARK, 1, 2 | 4 | 8 | 16 | 32); b.doors.forEach((d) => { if (d.kind === b.kind && d.sign < 0) d.sign = s; });
      const p = P(L / 2, 0, 1.4); lamps.push({ x: p[0], y: 4.5, z: p[2], color: new THREE.Color(0.9, 0.95, 1), power: 0.5, radius: 8, dir: [f[0], f[1]], w: 1 });
    }
    if ((coach || (host && R() < 0.35)) && b.floors > 3 && L > 7) { const k = coach ? Math.floor(R() * 3) : Math.floor(R() * 8), w = Math.min(L * 0.7, 9), y = G + FH * 0.9, u = [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2], zz = style === 'gallery' ? ledge + 0.07 : 0.24; if (coach) far.banner.quad(P(L / 2 - w / 2, y, zz), P(L / 2 + w / 2, y, zz), P(L / 2 + w / 2, y + w / 2, zz), P(L / 2 - w / 2, y + w / 2, zz), u); }
    if (R() < 0.4) { const y = 4.6 + R() * 2; near.flat.tube(P(L * R(), y, 0.12), P(L * R(), y + 0.3, 0.12), 0.018, DARK); }
  }
  // ---------- roof
  const pts = Array.from({ length: n }, (_, k) => new THREE.Vector2(b.pts[k * 2], b.pts[k * 2 + 1])); const tri = THREE.ShapeUtils.triangulateShape(pts, []); const k0 = far.wall.verts, rc = GREY.map((v) => v * 0.8);
  for (const p of pts) { far.wall.p.push(p.x, H, p.y); far.wall.n.push(0, 1, 0); far.wall.u.push(p.x * 0.33, p.y * 0.33); far.wall.c.push(...rc); }
  for (const t of tri) { const a = pts[t[0]], bb = pts[t[1]], c = pts[t[2]], up = (bb.x - a.x) * (c.y - a.y) - (bb.y - a.y) * (c.x - a.x) < 0; far.wall.i.push(k0 + t[0], k0 + t[up ? 1 : 2], k0 + t[up ? 2 : 1]); }
  if (b.kind === 'shed') return;
  const ph = 0.9; for (let e = 0; e < n; e++) { const x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[((e + 1) % n) * 2], z1 = b.pts[((e + 1) % n) * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.4) continue; const r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]]; far.wall.box([x1, H, z1], r, f, 0, L, 0, ph, -0.14, 0.04, wc, 0.33, 1 | 2 | 16); }
  const rx = b.cx + (R() - 0.5) * b.r * 0.5, rz = b.cz + (R() - 0.5) * b.r * 0.5;
  if (b.r > 4.5) { const e = 0, x0 = b.pts[e * 2], z0 = b.pts[1], x1 = b.pts[2], z1 = b.pts[3], L = Math.hypot(x1 - x0, z1 - z0) || 1, r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]]; far.wall.box([b.cx, H, b.cz], r, f, -1.3, 1.3, 0, 2.5, -1.6, 1.6, wc); near.flat.quad(...([[0.4, 0], [1.1, 0]].map(([x]) => [b.cx + r[0] * x + f[0] * 1.62, H, b.cz + r[1] * x + f[1] * 1.62]) as [number[], number[]]), [b.cx + r[0] * 1.1 + f[0] * 1.62, H + 2, b.cz + r[1] * 1.1 + f[1] * 1.62], [b.cx + r[0] * 0.4 + f[0] * 1.62, H + 2, b.cz + r[1] * 0.4 + f[1] * 1.62], [0, 0, 1, 1], [0.05, 0.05, 0.06]);
    for (let k = 0; k < (host ? 3 : 1); k++) { const tx = b.cx + r[0] * (-0.7 + k * 1.3) , tz = b.cz + r[1] * (-0.7 + k * 1.3); far.flat.cyl(tx, H + 2.5, H + 3.7, tz, 0.55, 0.55, 10, k === 1 ? hex('#1a4d8c') : TANK, false); far.flat.cyl(tx, H + 3.7, H + 3.95, tz, 0.55, 0.16, 10, k === 1 ? hex('#1a4d8c') : TANK); } }
  if (R() < 0.35) near.flat.tube([rx, H, rz], [rx, H + 2.6, rz], 0.025, GREY, 4);
  if (R() < 0.5) { near.flat.cyl(rx + 1, H + 0.3, H + 0.34, rz, 0.02, 0.38, 10, hex('#c9c9c4')); }
}

const cell = (i: number) => { const c = i % 4, r = i >> 2; return [c / 4 + 0.003, 1 - (r + 1) / 4 + 0.003, (c + 1) / 4 - 0.003, 1 - r / 4 - 0.003]; };
function cellW(R: () => number, on: number) { const k = [0, 1, 2, 4, 5, 7][Math.floor(R() * 6)]; return cell(R() < on ? k + 8 : k); }
const railUV = (i: number, rep: number) => [(i % 4) / 4 + 0.002, 1 - ((i >> 2) + 1) / 2 + 0.002, (i % 4) / 4 + 0.25 * rep - 0.002, 1 - (i >> 2) / 2 - 0.002];
function railing(P: (x: number, y: number, z?: number) => number[], nb: Bufs, solid: Buf | null, x0: number, x1: number, y: number, d: number, rail: number, tr: number[], o: number[], r: number[], f: number[]) {
  const h = 0.95; if (solid) { solid.box(o, r, f, x0, x1, y, y + h * 0.8, d - 0.1, d, tr, 0.33); return; }
  const k = Math.max(1, Math.round((x1 - x0) / 1)); for (let i = 0; i < k; i++) { const a = x0 + ((x1 - x0) * i) / k, b = x0 + ((x1 - x0) * (i + 1)) / k; nb.rail.quad(P(a, y, d - 0.05), P(b, y, d - 0.05), P(b, y + h, d - 0.05), P(a, y + h, d - 0.05), railUV(rail, 1)); }
  nb.rail.quad(P(x0, y, 0), P(x0, y, d - 0.05), P(x0, y + h, d - 0.05), P(x0, y + h, 0), railUV(rail, 1)); nb.rail.quad(P(x1, y, d - 0.05), P(x1, y, 0), P(x1, y + h, 0), P(x1, y + h, d - 0.05), railUV(rail, 1));
  nb.flat.box(o, r, f, x0, x1, y + h, y + h + 0.05, d - 0.09, d - 0.02, tr);
}
const CLOTH = ['#0f7a3c', '#c62828', '#e0e0e0', '#1e4e8c', '#f0c040', '#6a3a7c', '#d9d2c0', '#2d2d30', '#e07b39'].map(hex);
function laundry(P: (x: number, y: number, z?: number) => number[], nb: Bufs, x0: number, x1: number, y: number, z: number, R: () => number) {
  nb.flat.tube(P(x0, y, z), P(x1, y, z), 0.008, DARK); for (let x = x0 + 0.08; x < x1 - 0.4;) { const w = 0.26 + R() * 0.3, h = 0.4 + R() * 0.45, c = CLOTH[Math.floor(R() * CLOTH.length)]; if (R() < 0.75) { nb.flat.quad(P(x, y - h, z + 0.03), P(x + w, y - h, z - 0.02), P(x + w, y, z), P(x, y, z), [0, 0, 1, 1], c); nb.flat.quad(P(x + w, y - h, z - 0.021), P(x, y - h, z + 0.029), P(x, y, z - 0.001), P(x + w, y, z - 0.001), [0, 0, 1, 1], c); } x += w + 0.05; }
}
function ac(nb: Bufs, o: number[], r: number[], f: number[], x: number, y: number, R: () => number) { nb.flat.box(o, r, f, x, x + 0.8, y, y + 0.55, 0.08, 0.36, hex('#d8d6cc')); nb.flat.box(o, r, f, x + 0.08, x + 0.52, y + 0.06, y + 0.49, 0.36, 0.37, hex('#33353a'), 1, 1); if (R() < 0.6) nb.flat.tube([o[0] + r[0] * x + f[0] * 0.1, y + 0.1, o[2] + r[1] * x + f[1] * 0.1], [o[0] + r[0] * (x - 0.1) + f[0] * 0.06, Math.max(0, y - 2.4), o[2] + r[1] * (x - 0.1) + f[1] * 0.06], 0.02, hex('#bdbdb5')); }
function cooler(nb: Bufs, o: number[], r: number[], f: number[], x: number, y: number) { nb.flat.box(o, r, f, x, x + 0.84, y - 0.1, y + 0.8, 0.06, 0.7, hex('#b9bcb4')); nb.flat.box(o, r, f, x + 0.08, x + 0.76, y, y + 0.68, 0.7, 0.72, hex('#8c7a4a'), 1, 1); nb.flat.tube([o[0] + r[0] * x + f[0] * 0.6, y - 0.1, o[2] + r[1] * x + f[1] * 0.6], [o[0] + r[0] * x + f[0] * 0.02, y - 0.75, o[2] + r[1] * x + f[1] * 0.02], 0.02, DARK); nb.flat.tube([o[0] + r[0] * (x + 0.84) + f[0] * 0.6, y - 0.1, o[2] + r[1] * (x + 0.84) + f[1] * 0.6], [o[0] + r[0] * (x + 0.84) + f[0] * 0.02, y - 0.75, o[2] + r[1] * (x + 0.84) + f[1] * 0.02], 0.02, DARK); }
