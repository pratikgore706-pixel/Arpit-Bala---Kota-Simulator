import { Buf, hex, rng } from './geo';
import { cityMall } from './famous';
import { INTERIOR, SIGN_COLS, SIGN_ROWS, signNamed, signsOf, signLit } from './atlas';
import { BOARD, NameBuf } from './boards';
import { mandir } from './mandir';
import type { Lamp } from '../gfx/lightgrid';
import * as THREE from 'three';

export type Bld = { id: number; kind: string; floors: number; shops: string[]; fr: number; pts: Float32Array; name?: string; /** real names on the ground floor, in the order of `shops` */ shopNames?: string[]; /** carries a real name, so nothing bad may happen here */ real?: boolean; /** a made-up place of the story, with its own board */ story?: boolean; /** school or coaching, or whose temple */ sub?: string; /** which way the street is */ face?: number[]; cx: number; cz: number; r: number; h: number; keep?: { x: number; z: number; ry: number; kind: string }[]; doors: { x: number; z: number; nx: number; nz: number; kind: string; sign: number; label: string }[] };
export type Bufs = Record<'wall' | 'flat' | 'win' | 'rail' | 'sign' | 'shutter' | 'inner' | 'tin' | 'brick' | 'banner' | 'ad' | 'name', Buf>;
/** Well-known buildings in their real colours: walls, trim, accent and whether the front is the modern kind. */
const REAL: Record<string, [string, string, string, boolean]> = { 'Ninja Hostel': ['#d8b68c', '#6d5140', '#7d5f4d', true], 'AILAAN · SAAKAR': ['#d2ab84', '#8d3a30', '#3c84b4', true], 'Country Inn & Suites by Radisson': ['#efe5d0', '#c9b48e', '#5a7c98', true], 'CITY MALL': ['#9a9fa5', '#4a5560', '#1f5fa8', true], 'Sobhagya Girls Hostel': ['#ead6b4', '#9b3a4c', '#a8485a', false], 'Hotel Hallmark': ['#df7f35', '#a83224', '#3f7fae', true], 'SRS Villa': ['#efe9dd', '#6b4a3a', '#7a4636', true] };
export const newBufs = (): Bufs => ({ wall: new Buf(), flat: new Buf(), win: new Buf(), rail: new Buf(), sign: new Buf(), shutter: new Buf(), inner: new Buf(), tin: new Buf(), brick: new Buf(), banner: new Buf(), ad: new Buf(), name: new NameBuf() });

const PAINT = ['#e8dcc0', '#e6e0d2', '#dcc9a6', '#d9a66b', '#dfc3ae', '#c4d0c6', '#bccbd4', '#e9e3d2', '#cf9a84', '#ddd3bd', '#e6d199', '#b7c6b2', '#d2d4d0', '#d8a06c', '#9db7b6', '#efe6d2', '#b8715a', '#d8c6a5'].map(hex);
const TRIM = ['#8a2f22', '#ffffff', '#2c5e6e', '#6b3f22', '#b5531f', '#31506e', '#4d6b3a', '#f7f0dc'].map(hex);
/** Newer hostels: pale walls with one strong strip of tile or metal panel. */
const PALE = ['#e9e6dd', '#ded6c6', '#d6d8d6', '#e8dcc6', '#cfc6b8', '#eceae4', '#d9cdb9'].map(hex), ACCENT = ['#7c3326', '#3c4148', '#8a5a34', '#1f5563', '#a9502c', '#2f3b57', '#5a5f2f', '#8f2d2d'].map(hex);
const GREY = hex('#9b978f'), DARK = hex('#2b2a2c'), TANK = hex('#141416'), WHITE = hex('#e6e2d8');
export const FH = 3.1;

const S0 = (k: number) => { const v = Math.sin(k * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
/** The main colour of a building, the same one `building` paints it with. */
export function tint(b: Bld): number[] { const col = PAINT[Math.floor(rng(b.id + 11)() * PAINT.length)]; if (b.kind === 'plain') return col.map((v) => v * 0.92); if (b.kind === 'coaching') return hex(signNamed(b.name) >= 0 ? '#eceeea' : '#e2ddd0'); return (b.kind === 'hostel' || b.kind === 'hotel') && b.floors > 3 && S0(b.id) < 0.68 ? PALE[Math.floor(S0(b.id + 9) * PALE.length)] : col; }
/** Builds one house, hostel or institute from its footprint. `near` collects detail that is only drawn close by. */
export function building(b: Bld, far: Bufs, near: Bufs, lamps: Lamp[]) {
  if (b.kind === 'plain') return plain(b, far);
  if (b.kind === 'temple') return mandir(b, far, near, lamps); if (b.name === 'CITY MALL') return cityMall(b, far, near, lamps);
  const names = far.name as NameBuf, sheet = (s: number) => (s >= BOARD ? names : far.sign), uvOf = (s: number) => { if (s >= BOARD) return names.uv(s); const c = s % SIGN_COLS, q = Math.floor(s / SIGN_COLS); return [c / SIGN_COLS, 1 - (q + 1) / SIGN_ROWS, (c + 1) / SIGN_COLS, 1 - q / SIGN_ROWS]; }, shine = (s: number) => s >= BOARD || signLit(s);
  const R = rng(b.id + 11), n = b.pts.length / 2, col = PAINT[Math.floor(R() * PAINT.length)]; let tr = TRIM[Math.floor(R() * TRIM.length)]; const unpainted = b.kind === 'house' && R() < 0.12;
  const coach = b.kind === 'coaching', host = b.kind === 'hostel' || b.kind === 'hotel', G = b.kind === 'hospital' ? 3.8 : coach ? 4 : 3.3, H = b.h, own = (b.real || b.story) && b.name && !b.name.startsWith('AILAAN') && signNamed(b.name) < 0 ? names.put(b.sub ?? b.kind, b.name, b.id, b.cx, b.cz) : signNamed(b.name); let modern = host && b.floors > 3 && S0(b.id) < 0.68, acc = b.name?.startsWith('AILAAN') ? hex('#12693a') : b.name === 'CITY MALL' ? hex('#8f1d2c') : ACCENT[Math.floor(S0(b.id + 5) * ACCENT.length)], body = coach ? (own >= 0 ? hex('#eceeea') : R() < 0.75 ? hex('#e2ddd0') : PALE[b.id % PALE.length]) : modern ? PALE[Math.floor(S0(b.id + 9) * PALE.length)] : col;
  const real = REAL[b.name ?? '']; if (real) { body = hex(real[0]); tr = hex(real[1]); acc = hex(real[2]); if (host) modern = real[3]; }
  const wallB = unpainted ? far.brick : far.wall; const wc = unpainted ? [0.85, 0.8, 0.78] : body; const band = R() < 0.45, plinth = 0.45;
  const S2 = rng(b.id + 7351); b.keep = [];
  const streets: number[] = [];
  for (let e = 0; e < n; e++) {
    const x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[((e + 1) % n) * 2], z1 = b.pts[((e + 1) % n) * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) continue;
    // footprints run counter-clockwise in (x, z), so walk the edge backwards to keep faces pointing out
    const r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]], o = [x1, 0, z1], st = (b.fr >> (2 * e)) & 3; if (st === 1) streets.push(e);
    const P = (x: number, y: number, z = 0) => [o[0] + r[0] * x + f[0] * z, y, o[2] + r[1] * x + f[1] * z];
    const wall = (xa: number, xb: number, ya: number, yb: number, c = wc, bu = wallB) => { if (xb - xa > 0.01 && yb - ya > 0.01) bu.quad(P(xa, ya), P(xb, ya), P(xb, yb), P(xa, yb), [xa * 0.33, ya * 0.33, xb * 0.33, yb * 0.33], c); };
    if (st !== 1 || b.kind === 'shed' || L < 2.4) {
      wall(0, L, 0, H);
      if (st === 3 && L > 3) { const m = Math.floor(L / 3.2); for (let k = 2; k < b.floors; k++) for (let q = 0; q < m; q++) if (S2() < 0.75) { const x = ((q + 0.5) * L) / m, y = G + (k - 1) * FH + 1; far.win.quad(P(x - 0.45, y, 0.02), P(x + 0.45, y, 0.02), P(x + 0.45, y + 1.15, 0.02), P(x - 0.45, y + 1.15, 0.02), cellW(S2, 0.2)); } }
      if ((st === 0 || st === 3) && coach && L > 4) { glassSide(b, L, G, P, o, r, f, acc, far, near); continue; }
      const paint = st === 0 && b.kind !== 'shed' && L > 5.5 && R() < 0.42; if (paint) { const w = Math.min(L * 0.72, 6.4), x = L * (0.3 + R() * 0.4), y = 0.55 + R() * 0.3, x0 = Math.max(0.3, Math.min(L - w - 0.3, x - w / 2)), i = Math.floor(R() * 8), u = (i % 2) / 2, v = 1 - ((i >> 1) + 1) / 4; far.ad.quad(P(x0, y, 0.02), P(x0 + w, y, 0.02), P(x0 + w, y + w / 2, 0.02), P(x0, y + w / 2, 0.02), [u + 0.002, v + 0.002, u + 0.498, v + 0.248]); }
      if (st === 0 && b.kind !== 'shed' && L > 1.6) sideWall(b, L, H, G, paint, P, o, r, f, wc, tr, far, near, unpainted);
      continue;
    }
    // ---------- street front
    const bays = Math.max(1, Math.round(L / (coach ? 3.4 : 3))), bw = L / bays, shopN = b.shopNames?.length ? Math.min(bays, b.shops.length) : b.shops.length ? Math.min(bays, Math.max(b.shops.length, Math.round(bays * 0.7))) : 0, first = streets.length === 1;
    const signs: number[] = [];
    // ground floor
    const open = R() < 0.75; let entry = -1; if (!shopN || shopN < bays) entry = shopN ? bays - 1 : Math.floor(R() * bays);
    for (let q = 0; q < bays; q++) {
      const a = q * bw, z = a + bw; const isShop = q < shopN && q !== entry;
      if (isShop) {
        const kind = b.shops[q % b.shops.length], pool = signsOf(kind), nm = b.shopNames?.[q % b.shops.length], sg = nm ? names.put(kind, nm, b.id + q * 7, b.cx, b.cz) : own >= 0 && own < BOARD && !coach ? own : pool.length ? pool[Math.floor(R() * pool.length)] : signsOf('shop')[Math.floor(R() * 6)], up = (!!nm && !!R()) || own >= 0 || R() < (kind === 'medical' || kind === 'cafe' || kind === 'food' || kind === 'kachori' || kind === 'mess' ? 0.75 : 0.42), s0 = a + 0.18, s1 = z - 0.18, y1 = 2.65;
        wall(a, s0, 0, G); wall(s1, z, 0, G); wall(s0, s1, y1, G); wall(s0, s1, 0, 0.22, GREY);
        far.shutter.quad(P(s0, 0.22, -0.12), P(s1, 0.22, -0.12), P(s1, up ? 0.22 : y1, -0.12), P(s0, up ? 0.22 : y1, -0.12), [0, 0, (s1 - s0) / 1.4, 1.7], TRIM[Math.floor(R() * TRIM.length)].map((v) => 0.25 + v * 0.7));
        if (up) { // lit room behind the shutter line
          const D = 2.1, i = INTERIOR[kind] ?? 11, uv = [(i % 4) / 4 + 0.004, 1 - ((i >> 2) + 1) / 4 + 0.004, ((i % 4) + 1) / 4 - 0.004, 1 - (i >> 2) / 4 - 0.004], mu = (uv[0] + uv[2]) / 2, w = [mu, uv[3] - 0.012, mu + 0.004, uv[3] - 0.006];
          const B = far.inner; B.quad(P(s0, 0.22, -D), P(s1, 0.22, -D), P(s1, y1, -D), P(s0, y1, -D), uv); const sl = [uv[0] + 0.085, uv[1], uv[0], uv[3]], sr = [uv[2], uv[1], uv[2] - 0.085, uv[3]]; B.quad(P(s0, 0.22, 0), P(s0, 0.22, -D), P(s0, y1, -D), P(s0, y1, 0), sl, [0.62, 0.6, 0.57]); B.quad(P(s1, 0.22, -D), P(s1, 0.22, 0), P(s1, y1, 0), P(s1, y1, -D), sr, [0.62, 0.6, 0.57]); B.quad(P(s0, 0.22, 0), P(s1, 0.22, 0), P(s1, 0.22, -D), P(s0, 0.22, -D), w, [0.42, 0.38, 0.35]); B.quad(P(s0, y1, -D), P(s1, y1, -D), P(s1, y1, 0), P(s0, y1, 0), w, [0.95, 0.95, 0.9]);
          if (kind !== 'gym' && kind !== 'salon') { // a counter with somebody behind it; the person is added by People when you come close
            const top = TRIM[Math.floor(S2() * TRIM.length)].map((v) => 0.12 + v * 0.55), a0 = s0 + 0.12, a1 = s1 - 0.55; near.flat.box(o, r, f, a0, a1, 0.22, 1.12, -0.95, -0.6, top, 1, 1 | 4 | 16); near.flat.box(o, r, f, a0 - 0.04, a1 + 0.04, 1.12, 1.17, -1.0, -0.55, [0.55, 0.5, 0.44], 1, 1 | 4 | 16 | 32);
            for (let q = a0 + 0.1; q < a1 - 0.25; q += 0.3 + S2() * 0.25) if (S2() < 0.5) near.flat.box(o, r, f, q, q + 0.12 + S2() * 0.12, 1.17, 1.24 + S2() * 0.2, -0.9, -0.72, CLOTH[Math.floor(S2() * CLOTH.length)], 1, 1 | 4 | 8 | 16);
            if (kind !== 'xerox') { const m = P(a0 + (a1 - a0) * (0.35 + S2() * 0.4), 0, -1.3); b.keep!.push({ x: m[0], z: m[2], ry: Math.atan2(f[0], f[1]), kind }); } }
          near.flat.box(o, r, f, s0 + 0.3, s1 - 0.3, y1 - 0.09, y1 - 0.05, -1.1, -1.04, [4, 4, 3.6]);
          const c = P((s0 + s1) / 2, 0, 0.9); lamps.push({ x: c[0], y: 2.4, z: c[2], color: new THREE.Color(1, 0.86, 0.62), power: 0.95, radius: 6.5, dir: [f[0], f[1]], w: 1 });
        }
        if (!signs.includes(sg)) signs.push(sg);
        const uv = uvOf(sg);
        const sw = Math.min(s1 - s0 + 0.24, 3.5), sy = 2.47, sh = Math.min(sw / 4, 0.72), sx = (s0 + s1) / 2; sheet(sg).quad(P(sx - sw / 2, sy, 0.27), P(sx + sw / 2, sy, 0.27), P(sx + sw / 2, sy + sh, 0.27), P(sx - sw / 2, sy + sh, 0.27), uv); near.flat.box(o, r, f, sx - sw / 2, sx + sw / 2, sy, sy + sh, 0.02, 0.26, DARK, 1, 2 | 4 | 8 | 16 | 32);
        if (shine(sg) && !up) { const p = P(sx, 0, 0.8); lamps.push({ x: p[0], y: 3, z: p[2], color: new THREE.Color(1, 0.8, 0.55), power: 0.35, radius: 4.5, dir: [f[0], f[1]], w: 1, flicker: R() < 0.12 ? 0.6 + R() : 0 }); }
        if (R() < 0.5) { const yy = 2.45, d = 1.1 + R() * 0.5, cc = TRIM[Math.floor(R() * TRIM.length)]; near.tin.quad(P(s0 - 0.1, yy - 0.35, d), P(s1 + 0.1, yy - 0.35, d), P(s1 + 0.1, yy, 0.05), P(s0 - 0.1, yy, 0.05), [0, 0, (s1 - s0) / 1.2, 1], cc.map((v) => 0.3 + v * 0.7)); near.tin.quad(P(s0 - 0.1, yy, 0.04), P(s1 + 0.1, yy, 0.04), P(s1 + 0.1, yy - 0.36, d - 0.01), P(s0 - 0.1, yy - 0.36, d - 0.01), [0, 0, (s1 - s0) / 1.2, 1], [0.35, 0.33, 0.3]); near.flat.tube(P(s0, yy - 0.35, d - 0.05), P(s0, 1.5, 0.05), 0.02, DARK); near.flat.tube(P(s1, yy - 0.35, d - 0.05), P(s1, 1.5, 0.05), 0.02, DARK); }
        near.wall.box(o, r, f, s0, s1, 0, 0.22, 0, 0.35, GREY.map((v) => v * 1.0), 0.33, 1 | 4 | 8 | 16);
        const d = P((s0 + s1) / 2, 0, 0.6); b.doors.push({ x: d[0], z: d[2], nx: f[0], nz: f[1], kind, sign: sg, label: nm ?? (own >= BOARD ? b.name! : '') });
      } else if (q === entry) {
        const m = (a + z) / 2, dw = coach ? 1.3 : 0.7, y1 = coach ? 2.9 : 2.3; wall(a, m - dw, 0, G); wall(m + dw, z, 0, G); wall(m - dw, m + dw, y1, G);
        const lit = host || coach; if (lit) { const i = INTERIOR[coach ? 'coaching' : 'hostel'], uv = [(i % 4) / 4 + 0.004, 1 - ((i >> 2) + 1) / 4 + 0.004, ((i % 4) + 1) / 4 - 0.004, 1 - (i >> 2) / 4 - 0.004], w = [uv[0] + 0.12, uv[3] - 0.012, uv[0] + 0.124, uv[3] - 0.006], B = far.inner; B.quad(P(m - dw, 0.1, -1.6), P(m + dw, 0.1, -1.6), P(m + dw, y1, -1.6), P(m - dw, y1, -1.6), uv); const N = 0.22, c0 = [0.72, 0.69, 0.62], c1 = coach ? [0.1, 0.32, 0.5] : [0.42, 0.13, 0.08], frame = R; for (const q of [-1, 1]) { const x = m + q * dw, side = (y0: number, y2: number, z0: number, z1: number, cc: number[], off = 0) => { const X = x - q * off; q < 0 ? far.wall.quad(P(X, y0, z1), P(X, y0, z0), P(X, y2, z0), P(X, y2, z1), [0, 0, 0.4, 0.3], cc) : far.wall.quad(P(X, y0, z0), P(X, y0, z1), P(X, y2, z1), P(X, y2, z0), [0, 0, 0.4, 0.3], cc); }; side(0, 1.15, -1.6, 0, c1); side(1.15, 1.2, -1.6, 0, [0.05, 0.05, 0.05]); side(1.2, y1, -1.6, 0, c0); side(1.35, 1.95, -1.2, -0.5, frame() < 0.5 ? [0.75, 0.62, 0.12] : [0.1, 0.25, 0.4], 0.02); side(1.42, 1.88, -1.13, -0.57, [0.8, 0.8, 0.76], N * 0.12); } B.quad(P(m - dw, 0.1, 0), P(m + dw, 0.1, 0), P(m + dw, 0.1, -1.6), P(m - dw, 0.1, -1.6), w, [0.5, 0.45, 0.4]); B.quad(P(m - dw, y1, -1.6), P(m + dw, y1, -1.6), P(m + dw, y1, 0), P(m - dw, y1, 0), w, [0.6, 0.58, 0.55]); const p = P(m, 0, 0.8); lamps.push({ x: p[0], y: 2.6, z: p[2], color: new THREE.Color(0.95, 0.95, 1), power: 0.8, radius: 6, dir: [f[0], f[1]], w: 1 }); }
        else { far.rail.quad(P(m - dw, 0, -0.05), P(m + dw, 0, -0.05), P(m + dw, y1, -0.05), P(m - dw, y1, -0.05), railUV(5 + Math.floor(R() * 3), 1)); far.flat.quad(P(m - dw, 0, -0.35), P(m + dw, 0, -0.35), P(m + dw, y1, -0.35), P(m - dw, y1, -0.35), [0, 0, 1, 1], [0.03, 0.03, 0.035]); }
        near.wall.box(o, r, f, m - dw - 0.12, m + dw + 0.12, y1, y1 + 0.12, 0, 0.7, WHITE); near.wall.box(o, r, f, m - dw - 0.12, m - dw, 0, y1, 0, 0.12, tr); near.wall.box(o, r, f, m + dw, m + dw + 0.12, 0, y1, 0, 0.12, tr);
        const d = P(m, 0, 0.6); b.doors.push({ x: d[0], z: d[2], nx: f[0], nz: f[1], kind: b.kind, sign: -1, label: own >= BOARD ? b.name! : '' });
      } else {
        wall(a, z, 0, G); const m = (a + z) / 2, w = Math.min(0.75, bw * 0.3), c = cellW(R, 0.3); far.win.quad(P(m - w, 1, 0.02), P(m + w, 1, 0.02), P(m + w, 2.35, 0.02), P(m - w, 2.35, 0.02), c); near.wall.box(o, r, f, m - w - 0.15, m + w + 0.15, 2.4, 2.48, 0, 0.45, WHITE);
        if (R() < 0.3) { const px = a + 0.5 + R() * Math.max(0.1, bw - 1.2), k = Math.floor(R() * 8), py = 0.5 + R() * 0.3; near.banner.quad(P(px, py, 0.03), P(px + 0.95, py, 0.03), P(px + 0.95, py + 0.48, 0.03), P(px, py + 0.48, 0.03), [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2]); }
      }
    }
    // plinth and floor bands
    if (!shopN) near.wall.box(o, r, f, 0, L, 0, plinth, 0, 0.06, GREY, 0.33, 1 | 16);
    // upper floors
    const style = coach ? (own >= 0 || R() < 0.6 ? 'glass' : 'fins') : modern ? 'tower' : host ? (R() < 0.7 ? 'gallery' : 'bays') : R() < 0.45 ? 'bays' : 'mixed', rail = Math.floor(R() * 8), ledge = 0.95 + R() * 0.25, solid = R() < 0.25;
    for (let k = 1; k < b.floors; k++) {
      const y = G + (k - 1) * FH;
      wall(0, L, y, y + FH, band && k % 2 ? wc.map((v) => v * 0.86) : wc);
      near.wall.box(o, r, f, 0, L, y - 0.1, y + 0.06, 0, style === 'gallery' ? ledge : 0.1, style === 'gallery' ? GREY.map((v) => v * 1.1) : tr);
      if (style === 'glass') {
        for (let q = 0; q < bays; q++) { const a = q * bw + 0.12, z = (q + 1) * bw - 0.12, on = R() < 0.2; far.win.quad(P(a, y + 0.55, 0.05), P(z, y + 0.55, 0.05), P(z, y + 2.75, 0.05), P(a, y + 2.75, 0.05), cell(on ? 10 : 6), on ? [1, 1, 1] : [0.6, 0.75, 0.95]); (own >= 0 ? far : near).flat.box(o, r, f, z, z + 0.24, y, y + FH, 0, own >= 0 ? 0.35 : 0.16, own >= 0 && q % 3 === 1 ? acc : tr, 1, 1 | 4 | 8); } continue;
      }
      if (style === 'tower') { const ai = bays > 2 ? 1 + (b.id % (bays - 2)) : bays - 1; for (let q = 0; q < bays; q++) { const a = q * bw, m = a + bw / 2, on = R() < 0.28;
        if (q === ai) { far.wall.box(o, r, f, a, a + bw, y, y + FH, 0, 0.22, acc, 0.33, 1 | 4 | 8); far.win.quad(P(m - bw * 0.3, y + 0.35, 0.24), P(m + bw * 0.3, y + 0.35, 0.24), P(m + bw * 0.3, y + 2.75, 0.24), P(m - bw * 0.3, y + 2.75, 0.24), cell(on ? 10 : 6), on ? [1, 1, 1] : [0.62, 0.72, 0.85]); continue; }
        if ((q + b.id) % 2) { far.win.quad(P(m - 0.95, y + 0.08, 0.02), P(m + 0.95, y + 0.08, 0.02), P(m + 0.95, y + 2.3, 0.02), P(m - 0.95, y + 2.3, 0.02), cell(on ? 14 : 6), [0.85, 0.88, 0.92]); far.wall.box(o, r, f, a + 0.15, a + bw - 0.15, y - 0.12, y + 0.03, 0, 1.0, wc, 0.33, 1 | 4 | 8 | 16 | 32); railing(P, near, solid ? near.wall : null, a + 0.17, a + bw - 0.17, y + 0.03, 0.98, rail, solid ? acc : [0.7, 0.71, 0.72], o, r, f); if (S2() < 0.35) laundry(P, near, a + 0.4, a + bw - 0.4, y + 1.8, 0.88, S2); }
        else { far.win.quad(P(m - 0.85, y + 0.8, 0.03), P(m + 0.85, y + 0.8, 0.03), P(m + 0.85, y + 2.3, 0.03), P(m - 0.85, y + 2.3, 0.03), cellW(R, 0.3)); near.wall.box(o, r, f, m - 1.0, m + 1.0, y + 2.3, y + 2.4, 0, 0.42, acc); near.wall.box(o, r, f, m - 1.0, m + 1.0, y + 0.7, y + 0.8, 0, 0.42, acc); for (const s of [-1, 0.9]) near.wall.box(o, r, f, m + s, m + s + 0.1, y + 0.8, y + 2.3, 0, 0.42, acc); if (S2() < 0.5) ac(near, o, r, f, m - 0.4, y + 0.05, S2); } } continue; }
      if (style === 'gallery') railing(P, near, solid ? near.wall : null, 0.05, L - 0.05, y + 0.06, ledge, rail, tr, o, r, f);
      for (let q = 0; q < bays; q++) {
        const a = q * bw, m = a + bw / 2, on = 0.3, c = cellW(R, on);
        if (style === 'gallery') { // door and window behind a shared balcony
          const dc = cell(R() < 0.25 ? 11 : 3); far.win.quad(P(m - 1.1, y + 0.08, 0.02), P(m - 0.25, y + 0.08, 0.02), P(m - 0.25, y + 2.2, 0.02), P(m - 1.1, y + 2.2, 0.02), dc); far.win.quad(P(m + 0.05, y + 0.95, 0.02), P(m + 1.05, y + 0.95, 0.02), P(m + 1.05, y + 2.2, 0.02), P(m + 0.05, y + 2.2, 0.02), c);
          if (R() < 0.35) laundry(P, near, m - 1, m + 1, y + 1.75, ledge - 0.12, R); if (R() < 0.25) near.flat.box(o, r, f, m + 0.1, m + 0.8, y + 0.1, y + 0.75, 0.05, 0.55, hex('#cfd3cc')); if (S2() < 0.2) net(P, near, a + 0.06, a + bw - 0.06, y + 1, y + FH - 0.1, ledge - 0.05);
        } else {
          const balc = style === 'bays' ? q % 2 === 0 : R() < 0.3, w = Math.min(0.8, bw * 0.32);
          if (balc) { far.win.quad(P(m - w, y + 0.08, 0.02), P(m + w * 0.3, y + 0.08, 0.02), P(m + w * 0.3, y + 2.25, 0.02), P(m - w, y + 2.25, 0.02), cell(R() < 0.3 ? 14 : 6)); near.wall.box(o, r, f, a + 0.1, a + bw - 0.1, y - 0.12, y + 0.02, 0, 0.95, GREY); railing(P, near, solid ? near.wall : null, a + 0.12, a + bw - 0.12, y + 0.02, 0.93, rail, tr, o, r, f); if (R() < 0.45) laundry(P, near, a + 0.3, a + bw - 0.3, y + 1.8, 0.85, R); if (S2() < 0.28) net(P, near, a + 0.12, a + bw - 0.12, y + 0.97, y + FH - 0.12, 0.88); }
          else { if (S2() < 0.35) drip(P, unpainted ? near.brick : near.wall, m - w - 0.1 + S2() * w, y + 0.86, 0.12 + S2() * 0.3, 0.7 + S2() * 1.2, wc); far.win.quad(P(m - w, y + 0.95, 0.03), P(m + w, y + 0.95, 0.03), P(m + w, y + 2.3, 0.03), P(m - w, y + 2.3, 0.03), c); near.wall.box(o, r, f, m - w - 0.18, m + w + 0.18, y + 2.36, y + 2.45, 0, 0.5, WHITE); near.wall.box(o, r, f, m - w - 0.08, m + w + 0.08, y + 0.86, y + 0.95, 0, 0.12, tr);
            const t = R(); if (t < 0.22) ac(near, o, r, f, m - 0.4, y + 0.1, R); else if (t < 0.42) cooler(near, o, r, f, m - 0.42, y + 0.9); }
        }
      }
    }
    if (style === 'tower' && first) { // name board standing upright on the coloured strip, and a frame on the roof
      const pool = signsOf(b.kind), s = own >= 0 ? own : pool[b.id % pool.length], uv = uvOf(s), S1 = sheet(s), hh = Math.min((b.floors - 1.4) * FH, 11), ww = hh / 4, x = L - ww - 0.3, y = G + FH * 0.6, z = 0.62, k = S1.verts; if (L > 6 && hh > 5) { S1.quad(P(x, y, z), P(x + ww, y, z), P(x + ww, y + hh, z), P(x, y + hh, z)); const [u0, v0, u1, v1] = uv; [u0, v1, u0, v0, u1, v0, u1, v1].forEach((v, i) => (S1.u[k * 2 + i] = v)); far.flat.box(o, r, f, x - 0.06, x + ww + 0.06, y - 0.06, y + hh + 0.06, 0, z - 0.02, DARK, 1, 2 | 4 | 8 | 16 | 32); }
      if (S0(b.id + 21) < 0.6) { for (let q = 0; q <= bays; q++) far.wall.box(o, r, f, Math.min(L - 0.25, q * bw), Math.min(L - 0.25, q * bw) + 0.25, H + 0.9, H + 2.5, -0.3, -0.05, acc, 0.33, 1 | 2 | 4 | 8); far.wall.box(o, r, f, 0, L, H + 2.5, H + 2.75, -0.6, 0.35, acc, 0.33); }
    }
    near.flat.tube(P(L - 0.14, 0, 0.09), P(L - 0.14, H, 0.09), 0.05, hex('#7d7a70'), 5);
    // big name board or hoarding
    if (first && (host || coach || b.kind === 'hospital' || b.kind === 'temple')) {
      const pool = signsOf(b.kind), s = own >= 0 ? own : pool[Math.floor(R() * pool.length)], uv = uvOf(s), sw = Math.min(L * 0.92, coach ? (own >= BOARD ? 12 : 19) : own >= BOARD ? 8 : 7), y = coach ? H - 0.2 : Math.min(H - 0.3, G + 0.15), zz = coach ? 0.4 : 1.32;
      sheet(s).quad(P(L / 2 - sw / 2, y, zz), P(L / 2 + sw / 2, y, zz), P(L / 2 + sw / 2, y + sw / 4, zz), P(L / 2 - sw / 2, y + sw / 4, zz), uv); far.flat.box(o, r, f, L / 2 - sw / 2, L / 2 + sw / 2, y, y + sw / 4, zz - 0.16, zz - 0.01, DARK, 1, 2 | 4 | 8 | 16 | 32); b.doors.forEach((d) => { if (d.kind === b.kind && d.sign < 0) d.sign = s; });
      const p = P(L / 2, 0, 1.4); lamps.push({ x: p[0], y: 4.5, z: p[2], color: new THREE.Color(0.9, 0.95, 1), power: 0.5, radius: 8, dir: [f[0], f[1]], w: 1 });
    }
    if ((coach || (host && R() < 0.35)) && b.floors > 3 && L > 7) { const k = coach ? Math.floor(R() * 3) : Math.floor(R() * 8), w = Math.min(L * 0.7, coach && b.floors > 5 ? 13 : 9), y = G + FH * 0.9, u = [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2], zz = style === 'gallery' ? ledge + 0.07 : 0.24; if (coach) far.banner.quad(P(L / 2 - w / 2, y, zz), P(L / 2 + w / 2, y, zz), P(L / 2 + w / 2, y + w / 2, zz), P(L / 2 - w / 2, y + w / 2, zz), u); }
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

/** The plain row behind the student streets: walls, windows and a roof, nothing else. */
function plain(b: Bld, far: Bufs) {
  const R = rng(b.id + 11), n = b.pts.length / 2, col = PAINT[Math.floor(R() * PAINT.length)].map((v) => v * 0.92), H = b.h, pts: THREE.Vector2[] = [];
  for (let e = 0; e < n; e++) { const x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[((e + 1) % n) * 2], z1 = b.pts[((e + 1) % n) * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); pts.push(new THREE.Vector2(x0, z0)); if (L < 0.3) continue; const r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]], P = (x: number, y: number, z = 0) => [x1 + r[0] * x + f[0] * z, y, z1 + r[1] * x + f[1] * z];
    far.wall.quad(P(0, 0), P(L, 0), P(L, H + 0.9), P(0, H + 0.9), [0, 0, L * 0.33, (H + 0.9) * 0.33], col); const m = Math.floor(L / 3.6); if (m) for (let k = 0; k < b.floors; k++) for (let q = 0; q < m; q++) { const x = ((q + 0.5) * L) / m, y = (k ? 3.3 + (k - 1) * FH : 0) + 1; if (R() < 0.8) far.win.quad(P(x - 0.6, y, 0.03), P(x + 0.6, y, 0.03), P(x + 0.6, y + 1.25, 0.03), P(x - 0.6, y + 1.25, 0.03), cellW(R, 0.25)); } }
  const k0 = far.wall.verts, rc = GREY.map((v) => v * 0.8); for (const p of pts) { far.wall.p.push(p.x, H, p.y); far.wall.n.push(0, 1, 0); far.wall.u.push(p.x * 0.33, p.y * 0.33); far.wall.c.push(...rc); }
  for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) { const a = pts[t[0]], c = pts[t[1]], d = pts[t[2]], up = (c.x - a.x) * (d.y - a.y) - (c.y - a.y) * (d.x - a.x) < 0; far.wall.i.push(k0 + t[0], k0 + t[up ? 1 : 2], k0 + t[up ? 2 : 1]); }
  if (R() < 0.6) { far.flat.cyl(b.cx, H, H + 1.4, b.cz, 0.55, 0.55, 8, TANK); }
}

/** Side of a coaching tower: ribbons of tinted glass between white bands, and one coloured shaft. */
function glassSide(b: Bld, L: number, G: number, P: (x: number, y: number, z?: number) => number[], o: number[], r: number[], f: number[], acc: number[], far: Bufs, near: Bufs) {
  const m = Math.max(1, Math.round(L / 3.4)), bw = L / m, sh = m > 3 ? 1 + (b.id % (m - 2)) : -1, S = rng(b.id * 3 + Math.round(L)); if (sh > 0) far.wall.box(o, r, f, sh * bw, sh * bw + bw, 0, b.h + 1.6, 0, 0.35, acc, 0.33, 1 | 4 | 8 | 16);
  for (let k = 0; k < b.floors; k++) { const y = k ? G + (k - 1) * FH : 0; if (k) near.wall.box(o, r, f, 0, L, y - 0.12, y + 0.1, 0, 0.14, WHITE); for (let q = 0; q < m; q++) { const z = q === sh ? 0.37 : 0.03, on = S() < 0.15, i = q === sh ? bw * 0.3 : 0.14; if (!k && S() < 0.4) continue; far.win.quad(P(q * bw + i, y + 0.75, z), P((q + 1) * bw - i, y + 0.75, z), P((q + 1) * bw - i, y + 2.55, z), P(q * bw + i, y + 2.55, z), cell(on ? 10 : 6), on ? [1, 1, 1] : [0.55, 0.72, 0.92]); } }
  if (L > 11 && b.floors > 3 && signNamed(b.name) >= 0) { const s = signNamed(b.name), c = s % SIGN_COLS, q = Math.floor(s / SIGN_COLS), w = Math.min(L * 0.8, 20), x = (L - w) / 2, y = b.h + 0.2; far.sign.quad(P(x, y, 0.4), P(x + w, y, 0.4), P(x + w, y + w / 4, 0.4), P(x, y + w / 4, 0.4), [c / SIGN_COLS, 1 - (q + 1) / SIGN_ROWS, (c + 1) / SIGN_COLS, 1 - q / SIGN_ROWS]); far.flat.box(o, r, f, x, x + w, y, y + w / 4, 0.2, 0.39, DARK, 1, 2 | 4 | 8 | 16 | 32); }
  if (L > 11 && b.floors > 3 && b.name !== 'CITY MALL') { const w = Math.min(L * 0.6, 13), k = b.id % 3, x = (L - w) / 2, y = G + FH * (b.floors > 5 ? 2.2 : 0.9); far.banner.quad(P(x, y, 0.42), P(x + w, y, 0.42), P(x + w, y + w / 2, 0.42), P(x, y + w / 2, 0.42), [k / 4, 0.5, (k + 1) / 4, 1]); near.flat.box(o, r, f, x - 0.06, x + w + 0.06, y - 0.06, y + w / 2 + 0.06, 0.1, 0.41, DARK, 1, 4 | 8 | 16 | 32); }
}

/** Rain streak: dark where the water starts, fading into the paint below. */
function drip(P: (x: number, y: number, z?: number) => number[], bu: Buf, x: number, y: number, w: number, h: number, wc: number[], k = 0.62) {
  bu.quad(P(x, y - h, 0.012), P(x + w, y - h, 0.012), P(x + w, y, 0.012), P(x, y, 0.012), [x * 0.33, (y - h) * 0.33, (x + w) * 0.33, y * 0.33], wc); const n = bu.c.length; for (let q = 6; q > 0; q--) bu.c[n - q] *= k;
}
/** Pigeon net from the railing up to the slab above. */
function net(P: (x: number, y: number, z?: number) => number[], nb: Bufs, x0: number, x1: number, y0: number, y1: number, z: number) {
  const c = [0.09, 0.2, 0.12]; for (const x of [x0, (x0 + x1) / 2, x1]) strand(P, nb, x, y0, x, y1, z, 0.022, DARK); for (let y = y0 + 0.28; y < y1; y += 0.28) strand(P, nb, x0, y, x1, y, z, 0.007, c); const n = Math.round((x1 - x0) / 0.3); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; strand(P, nb, x, y0, x, y1, z, 0.007, c); }
}
/** Flat strip seen from the street, a third of the cost of a tube. */
function strand(P: (x: number, y: number, z?: number) => number[], nb: Bufs, xa: number, ya: number, xb: number, yb: number, z: number, w: number, c: number[]) {
  if (Math.abs(yb - ya) > Math.abs(xb - xa)) nb.flat.quad(P(xa - w / 2, ya, z), P(xa + w / 2, ya, z), P(xb + w / 2, yb, z), P(xb - w / 2, yb, z), [0, 0, 1, 1], c); else nb.flat.quad(P(xa, ya - w / 2, z), P(xb, yb - w / 2, z), P(xb, yb + w / 2, z), P(xa, ya + w / 2, z), [0, 0, 1, 1], c);
}
/** The sides and backs that face open ground: small windows, bathroom vents, balconies, coolers, pipes, cables, damp and hoardings. */
function sideWall(b: Bld, L: number, H: number, G: number, paint: boolean, P: (x: number, y: number, z?: number) => number[], o: number[], r: number[], f: number[], wc: number[], tr: number[], far: Bufs, near: Bufs, raw: boolean) {
  const skin = raw ? near.brick : near.wall;
  const S = rng(b.id * 7 + Math.round(L * 10) + Math.round(o[0]) * 3 + Math.round(o[2])), m = Math.max(1, Math.round(L / 2.6)), bw = L / m, big = b.floors > 2 && L > 6.5 && S() < 0.38, bk = big ? 1 + Math.floor(S() * Math.max(1, b.floors - 3)) : -9, balcony = b.floors > 1 && L > 5 && S() < 0.6 ? Math.floor(S() * m) : -1, rail = Math.floor(S() * 8), vent = Math.floor(S() * m);
  // damp rising from the ground, and a painted dado
  { const y = 0.9 + S() * 0.9, bu = raw ? far.brick : far.wall; bu.quad(P(0, 0, 0.008), P(L, 0, 0.008), P(L, y, 0.008), P(0, y, 0.008), [0, 0, L * 0.33, y * 0.33], wc); const n = bu.c.length; for (let q = 12; q > 6; q--) bu.c[n - q] *= 0.56; }
  if (big) { const w = Math.min(L * 0.8, 8.5), h = w / 2, y = G + (bk - 1) * FH + 0.5, x = (L - w) / 2, k = Math.floor(S() * 8); if (y + h < H + 0.6) { far.banner.quad(P(x, y, 0.16), P(x + w, y, 0.16), P(x + w, y + h, 0.16), P(x, y + h, 0.16), [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2]); near.flat.box(o, r, f, x - 0.05, x + w + 0.05, y - 0.05, y + h + 0.05, 0.03, 0.15, DARK, 1, 4 | 8 | 16 | 32); } else drip(P, skin, L * 0.3, H, 0.8, 2.2, wc); }
  const y0 = G + (bk - 1) * FH, y1 = y0 + 0.5 + Math.min(L * 0.8, 8.5) / 2;
  for (let k = 0; k < b.floors; k++) { const y = k ? G + (k - 1) * FH : 0;
    if (k) near.wall.box(o, r, f, 0, L, y - 0.08, y + 0.03, 0, 0.05, wc.map((v) => v * 0.8), 0.33, 1 | 16 | 32);
    for (let q = 0; q < m; q++) { const x = (q + 0.5) * bw, t = S(), u = S(); if (big && y + 2.4 > y0 + 0.4 && y + 0.8 < y1) continue; if (!k && (paint || t < 0.3)) { if (!paint && t < 0.14) { const c = Math.floor(u * 8), w = Math.min(1.3, bw * 0.8); near.banner.quad(P(x - w / 2, 1.1, 0.03), P(x + w / 2, 1.1, 0.03), P(x + w / 2, 1.1 + w / 2, 0.03), P(x - w / 2, 1.1 + w / 2, 0.03), [(c % 4) / 4, 1 - ((c >> 2) + 1) / 2, ((c % 4) + 1) / 4, 1 - (c >> 2) / 2]); } continue; }
      if (q === balcony && k) { const a = Math.max(0.1, x - 1.3), z = Math.min(L - 0.1, x + 1.3); far.win.quad(P(x - 0.75, y + 0.06, 0.02), P(x + 0.1, y + 0.06, 0.02), P(x + 0.1, y + 2.2, 0.02), P(x - 0.75, y + 2.2, 0.02), cell(u < 0.3 ? 14 : 6)); near.wall.box(o, r, f, a, z, y - 0.12, y + 0.02, 0, 0.95, GREY); railing(P, near, rail > 5 ? near.wall : null, a + 0.02, z - 0.02, y + 0.02, 0.93, rail, tr, o, r, f); if (t < 0.5) net(P, near, a + 0.02, z - 0.02, y + 0.97, y + FH - 0.12, 0.88); if (u < 0.6) laundry(P, near, a + 0.2, z - 0.2, y + 1.85, 0.8, S); continue; }
      if (q === vent) { near.flat.quad(P(x - 0.28, y + 1.75, 0.02), P(x + 0.28, y + 1.75, 0.02), P(x + 0.28, y + 2.25, 0.02), P(x - 0.28, y + 2.25, 0.02), [0, 0, 1, 1], [0.05, 0.055, 0.06]); for (let g = 0; g < 4; g++) near.flat.box(o, r, f, x - 0.28, x + 0.28, y + 1.78 + g * 0.12, y + 1.82 + g * 0.12, 0.02, 0.05, WHITE, 1, 1 | 16 | 32); near.flat.tube(P(x + 0.1, y + 0.35, 0.07), P(Math.min(L - 0.15, (q + 1) * bw), y + 0.1, 0.07), 0.04, hex('#8b8a80'), 5); drip(P, skin, x - 0.1, y + 0.35, 0.5, 0.9 + u, wc, 0.5); continue; }
      if (t > 0.9) { drip(P, skin, x - 0.4, y + FH - 0.2, 0.3 + u * 0.5, 1.6, wc); continue; }
      const w = 0.42 + (u < 0.4 ? 0.22 : 0), h = 1.2, c = cellW(S, 0.22), yy = y + 1; far.win.quad(P(x - w, yy, 0.03), P(x + w, yy, 0.03), P(x + w, yy + h, 0.03), P(x - w, yy + h, 0.03), c); near.wall.box(o, r, f, x - w - 0.16, x + w + 0.16, yy + h + 0.04, yy + h + 0.12, 0, 0.42, WHITE); near.wall.box(o, r, f, x - w - 0.07, x + w + 0.07, yy - 0.08, yy, 0, 0.1, tr); if (u < 0.6) drip(P, skin, x - w + u * 0.5, yy - 0.08, 0.1 + u * 0.4, 0.6 + t, wc);
      const s = S(); if (k && s < 0.15) ac(near, o, r, f, x - 0.4, y + 0.22, S); else if (k && s < 0.36) cooler(near, o, r, f, x - 0.42, yy - 0.04); else if (s < 0.6) for (let g = -1; g < 2; g += 1) { strand(P, near, x + g * w * 0.7, yy, x + g * w * 0.7, yy + h, 0.07, 0.022, DARK); strand(P, near, x - w, yy + h * (0.5 + g * 0.3), x + w, yy + h * (0.5 + g * 0.3), 0.07, 0.022, DARK); }
    } }
  // drain pipes with branches, and cables somebody stapled up
  for (let q = 0; q < (L > 8 ? 2 : 1); q++) { const x = q ? L - 0.25 : 0.22, c = q ? hex('#6f6a5d') : hex('#a19e92'); near.flat.tube(P(x, 0, 0.09), P(x, H + 0.3, 0.09), 0.055, c, 5); for (let k = 1; k < b.floors; k++) near.flat.box(o, r, f, x - 0.08, x + 0.08, G + (k - 1) * FH + 0.4, G + (k - 1) * FH + 0.48, 0, 0.16, c); drip(P, skin, Math.max(0.02, x - 0.2), H, 0.4, 1.5 + S() * 3, wc, 0.55); }
  if (L > 3.5) for (let q = 0; q < 2; q++) { const ya = 2.8 + S() * Math.max(1, H - 4), yb = ya + (S() - 0.5) * 1.2; let p: number[] | null = null; for (let k = 0; k <= 6; k++) { const t = k / 6, c = [0.1 + t * (L - 0.2), ya + (yb - ya) * t - Math.sin(t * Math.PI) * (0.15 + 0.35 * q)]; if (p) strand(P, near, p[0], p[1], c[0], c[1], 0.05, 0.022, DARK); p = c; } }
  for (let q = 0; q < L / 4; q++) drip(P, skin, S() * (L - 0.9), H, 0.2 + S() * 0.6, 0.8 + S() * 2.4, wc, 0.6);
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
