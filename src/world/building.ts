import { Buf, hex, Nowhere, rng } from './geo';
import { cityMall } from './famous';
import { INTERIOR, SIGN_COLS, SIGN_ROWS, signNamed, signsOf, signLit, StockBuf } from './atlas';
import { ac, cell, CLOTH, cooler, front, laundry, lookOf, net, railing, reach, type Front } from './facade';
import { entrance, roofTop, shopTrim } from './porch';
import { FLEX, LETTERS, BOX, PANEL } from '../gfx/board';
import { BOARD, NameBuf } from './boards';
import { mandir } from './mandir';
import { WinBuf } from '../gfx/window';
import { GLASS, ROOM, SHELF } from '../gfx/rooms';
import { SHEETS, SkinBuf, views, type SheetName } from '../gfx/skin';
import type { Lamp } from '../gfx/lightgrid';
import type { Steps } from '../gfx/slices';
import * as THREE from 'three';

export type Bld = { id: number; kind: string; floors: number; shops: string[]; fr: number; pts: Float32Array; name?: string; /** real names on the ground floor, in the order of `shops` */ shopNames?: string[]; /** carries a real name, so nothing bad may happen here */ real?: boolean; /** a made-up place of the story, with its own board */ story?: boolean; /** school or coaching, or whose temple */ sub?: string; /** classes, libraries, gyms and clinics on the upper floors: kind and name */ up?: [string, string][]; /** which way the street is */ face?: number[]; cx: number; cz: number; r: number; h: number; keep?: { x: number; z: number; ry: number; kind: string }[]; doors: { x: number; z: number; nx: number; nz: number; kind: string; sign: number; label: string }[] };
/** What a block of the city is drawn with. Wall, stone, tin and so on are sheets of one buffer, `skin`. */
export type Bufs = Record<SheetName, Buf> & Record<'win' | 'sign' | 'inner' | 'banner' | 'ad' | 'name', Buf> & { skin: SkinBuf };
export const MESHES = ['skin', 'win', 'sign', 'inner', 'banner', 'ad', 'name'] as const;
export const newBufs = (): Bufs => { const skin = new SkinBuf(); return { ...views(skin), skin, win: new WinBuf(), sign: new StockBuf(), inner: new Buf(), banner: new Buf(), ad: new Buf(), name: new NameBuf() }; };
const nowhere = new Nowhere(), none = Object.fromEntries([...Object.keys(SHEETS), 'skin', 'win', 'sign', 'inner', 'banner', 'ad'].map((k) => [k, nowhere])) as unknown as Omit<Bufs, 'name'>;
/** For a part of a block that is not wanted now. Only the names are still written down, because their colours go on to the doors. */
export const noBufs = (): Bufs => ({ ...none, name: new NameBuf() } as Bufs);
/** Buffers for another corner of the block. The name boards all go on one sheet. */
export const corner = (b: Bufs): Bufs => ({ ...newBufs(), name: b.name });

/** Shutters, counters and awnings. */
const SHOP = ['#8a2f22', '#5c6a70', '#2c5e6e', '#6b3f22', '#b5531f', '#31506e', '#4d6b3a', '#8d8a80'].map(hex);
const GREY = hex('#9b978f'), DARK = hex('#2b2a2c'), TANK = hex('#141416'), WHITE = hex('#e6e2d8');
export const FH = 3.1;

const S0 = (k: number) => { const v = Math.sin(k * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
/** The main colour of a building, the same one `building` paints it with. */
export const tint = (b: Bld): number[] => (home(b) && raw(b) ? BRICK.map((v) => v * 0.5) : lookOf(b).body);
const home = (b: Bld) => b.kind === 'house' || (b.kind === 'plain' && b.floors < 5);
/** Some houses never got plaster. */
const raw = (b: Bld) => S0(b.id + 71) < 0.1, BRICK = [0.85, 0.8, 0.78], CEMENT = [0.56, 0.54, 0.5];
/** The board of a hostel goes with the building: metal panels and light boxes on new ones, printed flex and paint on old ones. */
function boardOf(b: Bld, acc: number[]) { const h = S0(b.id + 61), d = '#' + new THREE.Color().setRGB(...(acc.map((v) => v * 0.55) as [number, number, number])).getHexString(), a = '#' + new THREE.Color().setRGB(...(acc as [number, number, number])).getHexString(); if (b.floors < 4) return undefined; return h < 0.3 ? { bg: d, ink: h < 0.12 ? '#e9c36c' : '#f3f0e6', st: PANEL } : h < 0.45 ? { bg: '#efece4', ink: a, st: PANEL } : h < 0.6 ? { bg: '#f6f4ee', ink: a, st: BOX } : h < 0.72 ? { bg: a, ink: '#ffffff', st: BOX } : h < 0.82 ? { bg: a, ink: '#ffffff', st: FLEX } : undefined; }
/** Builds one house, hostel or institute from its footprint. `near` collects detail that is only drawn close by. */
/** Only the doors of a house, for one that nobody has come near yet. */
export function doorsOf(b: Bld) { if (!b.doors.length) for (const _ of building(b, noBufs(), noBufs(), [])) void _; return b.doors; }
/** One house. It stops after every wall and every other floor, because a large hostel takes longer than a frame may on a weak phone. */
export function* building(b: Bld, far: Bufs, near: Bufs, lamps: Lamp[]): Steps {
  if (b.kind === 'temple') return mandir(b, far, near, lamps); if (b.name === 'CITY MALL') return cityMall(b, far, near, lamps);
  const names = far.name as NameBuf, sheet = (s: number) => (s >= BOARD ? names : far.sign), uvOf = (s: number) => { if (s >= BOARD) return names.uv(s); const c = s % SIGN_COLS, q = Math.floor(s / SIGN_COLS); return [c / SIGN_COLS, 1 - (q + 1) / SIGN_ROWS, (c + 1) / SIGN_COLS, 1 - q / SIGN_ROWS]; }, shine = (s: number) => s >= BOARD || signLit(s);
  const coach = b.kind === 'coaching', host = b.kind === 'hostel' || b.kind === 'hotel', G = b.kind === 'hospital' ? 3.8 : coach ? 4 : 3.3, H = b.h, look = lookOf(b), body = look.body, acc = look.acc, tr = look.trim, bare = home(b) && raw(b), own = (b.real || b.story) && b.name && !b.name.startsWith('AILAAN') && signNamed(b.name) < 0 ? names.put(b.sub ?? b.kind, b.name, b.id, b.cx, b.cz, { ar: host ? 5 : 4, style: host ? boardOf(b, acc) : undefined }) : signNamed(b.name);
  // the dice decide where doors and shops are, so they are always thrown in the same order
  const R = rng(b.id + 11), n = b.pts.length / 2; R(); R(); if (b.kind === 'house') R(); if (coach && own < 0) R(); R(); const plinth = 0.45;
  // the money goes into the front: many sides are bare cement or brick
  const side: SheetName = coach ? 'wall' : bare ? 'brick' : S0(b.id + 77) < 0.3 ? 'cemen' : S0(b.id + 77) < 0.36 ? 'brick' : 'wall', sc = bare || side === 'brick' ? BRICK : side === 'cemen' ? CEMENT : body.map((v) => v * 0.94);
  const S2 = rng(b.id + 7351); b.keep = [];
  const streets: number[] = []; let board = -1;
  // the name goes on the widest side that faces a street, and a smaller one on the other street of a corner plot
  let wide = -1; for (let e = 0, m = 2.4; e < n; e++) { const L = Math.hypot(b.pts[((e + 1) % n) * 2] - b.pts[e * 2], b.pts[((e + 1) % n) * 2 + 1] - b.pts[e * 2 + 1]); if (((b.fr >> (2 * e)) & 3) === 1 && L >= m) { m = L; wide = e; } }
  for (let e = 0; e < n; e++) {
    const x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[((e + 1) % n) * 2], z1 = b.pts[((e + 1) % n) * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) continue; if (e) yield;
    // footprints run counter-clockwise in (x, z), so walk the edge backwards to keep faces pointing out
    const r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]], o = [x1, 0, z1], st = (b.fr >> (2 * e)) & 3; if (st === 1) streets.push(e);
    const P = (x: number, y: number, z = 0) => [o[0] + r[0] * x + f[0] * z, y, o[2] + r[1] * x + f[1] * z];
    const street = st === 1 && b.kind !== 'shed' && L >= 2.4, wc = street && !bare ? body : sc, wallB = far[street && !bare ? 'wall' : side]; const wall = (xa: number, xb: number, ya: number, yb: number, c = wc, bu = wallB) => { if (xb - xa > 0.01 && yb - ya > 0.01) bu.quad(P(xa, ya), P(xb, ya), P(xb, yb), P(xa, yb), [xa * 0.33, ya * 0.33, xb * 0.33, yb * 0.33], c); };
    if (st !== 1 || b.kind === 'shed' || L < 2.4) {
      wall(0, L, 0, H);
      if (st === 3 && L > 3) { const m = Math.floor(L / 3.2); for (let k = 2; k < b.floors; k++) for (let q = 0; q < m; q++) if (S2() < 0.75) { const x = ((q + 0.5) * L) / m, y = G + (k - 1) * FH + 1; far.win.quad(P(x - 0.45, y, 0.02), P(x + 0.45, y, 0.02), P(x + 0.45, y + 1.15, 0.02), P(x - 0.45, y + 1.15, 0.02), cellW(S2, 0.2)); } }
      if ((st === 0 || st === 3) && coach && L > 4) { glassSide(b, L, G, P, o, r, f, acc, far, near); continue; }
      const paint = st === 0 && b.kind !== 'shed' && L > 5.5 && R() < 0.42; if (paint) { const w = Math.min(L * 0.72, 6.4), x = L * (0.3 + R() * 0.4), y = 0.55 + R() * 0.3, x0 = Math.max(0.3, Math.min(L - w - 0.3, x - w / 2)), i = Math.floor(R() * 8), u = (i % 2) / 2, v = 1 - ((i >> 1) + 1) / 4; far.ad.quad(P(x0, y, 0.02), P(x0 + w, y, 0.02), P(x0 + w, y + w / 2, 0.02), P(x0, y + w / 2, 0.02), [u + 0.002, v + 0.002, u + 0.498, v + 0.248]); }
      if (st === 0 && b.kind !== 'shed' && L > 1.6) yield* sideWall(b, L, H, G, paint, P, o, r, f, sc, tr, far, near, side);
      continue;
    }
    // ---------- street front
    const bays = Math.max(1, Math.round(L / (coach ? 3.4 : 3))), bw = L / bays, shopN = b.shopNames?.length ? Math.min(bays, b.shops.length) : b.shops.length ? Math.min(bays, Math.max(b.shops.length, Math.round(bays * 0.7))) : 0, first = streets.length === 1;
    const signs: number[] = [], T0 = { P, o, r, f, far, near, look, R: S2 };
    // ground floor
    const open = R() < 0.75; let entry = -1; if (!shopN || shopN < bays) entry = shopN ? bays - 1 : Math.floor(R() * bays);
    for (let q = 0; q < bays; q++) {
      const a = q * bw, z = a + bw; const isShop = q < shopN && q !== entry;
      if (isShop) {
        const kind = b.shops[q % b.shops.length], pool = signsOf(kind), nm = b.shopNames?.[q % b.shops.length], sg = nm ? names.put(kind, nm, b.id + q * 7, b.cx, b.cz) : own >= 0 && own < BOARD && !coach ? own : pool.length ? pool[Math.floor(R() * pool.length)] : signsOf('shop')[Math.floor(R() * 6)], up = (!!nm && !!R()) || own >= 0 || R() < (kind === 'medical' || kind === 'cafe' || kind === 'food' || kind === 'kachori' || kind === 'mess' ? 0.75 : 0.42), s0 = a + 0.18, s1 = z - 0.18, y1 = 2.65;
        wall(a, s0, 0, G); wall(s1, z, 0, G); wall(s0, s1, y1, G); wall(s0, s1, 0, 0.22, GREY);
        far.shutter.quad(P(s0, 0.22, -0.12), P(s1, 0.22, -0.12), P(s1, up ? 0.22 : y1, -0.12), P(s0, up ? 0.22 : y1, -0.12), [0, 0, (s1 - s0) / 1.4, 1.7], SHOP[Math.floor(R() * SHOP.length)].map((v) => 0.25 + v * 0.7));
        // some shops have a glass front, the rest stand open behind a rolled-up shutter
        const gl = GLASS[kind], glass = up && !!gl && S0(b.id * 3.7 + q * 17.3) < gl[1], ink = sg >= BOARD ? names.colour(sg) : acc;
        if (glass) { far.win.quad(P(s0, 0.225, -0.1), P(s1, 0.225, -0.1), P(s1, y1, -0.1), P(s0, y1, -0.1), cell(gl[0]), ink); reveal(P, far, s0, s1, 0.225, y1, 0.1, wc); const c = P((s0 + s1) / 2, 0, 0.9); lamps.push({ x: c[0], y: 2.4, z: c[2], color: new THREE.Color(1, 0.93, 0.82), power: 0.8, radius: 6.5, dir: [f[0], f[1]], w: 1 }); }
        else if (up) { // lit room behind the shutter line, shelves on three sides
          const D = 2.1, i = INTERIOR[kind] ?? 11, uv = [(i % 4) / 4 + 0.004, 1 - ((i >> 2) + 1) / 4 + 0.004, ((i % 4) + 1) / 4 - 0.004, 1 - (i >> 2) / 4 - 0.004], mu = (uv[0] + uv[2]) / 2, w = [mu, uv[3] - 0.012, mu + 0.004, uv[3] - 0.006];
          const B = far.inner, W = far.win, k = cell(SHELF[kind] ?? 25), sd = [0.86, 0.84, 0.8]; W.quad(P(s0, 0.22, -D), P(s1, 0.22, -D), P(s1, y1, -D), P(s0, y1, -D), k); W.quad(P(s0, 0.22, 0), P(s0, 0.22, -D), P(s0, y1, -D), P(s0, y1, 0), k, sd); W.quad(P(s1, 0.22, -D), P(s1, 0.22, 0), P(s1, y1, 0), P(s1, y1, -D), k, sd); B.quad(P(s0, 0.22, 0), P(s1, 0.22, 0), P(s1, 0.22, -D), P(s0, 0.22, -D), w, [0.42, 0.38, 0.35]); B.quad(P(s0, y1, -D), P(s1, y1, -D), P(s1, y1, 0), P(s0, y1, 0), w, [0.95, 0.95, 0.9]);
          // the board with today's prices or today's vegetable
          const mb = kind === 'cafe' ? [10, 8, 246, 52] : kind === 'mess' ? [82, 42, 176, 100] : undefined; if (mb) { const U = (x: number) => (i % 4) / 4 + x / 1024, V = (y: number) => 1 - (i >> 2) / 4 - y / 1024, bw2 = Math.min(1.7, (s1 - s0) * 0.72), bh = (bw2 * (mb[3] - mb[1])) / (mb[2] - mb[0]), xm = (s0 + s1) / 2; near.inner.quad(P(xm - bw2 / 2, 2.05 - bh / 2, -D + 0.06), P(xm + bw2 / 2, 2.05 - bh / 2, -D + 0.06), P(xm + bw2 / 2, 2.05 + bh / 2, -D + 0.06), P(xm - bw2 / 2, 2.05 + bh / 2, -D + 0.06), [U(mb[0]), V(mb[3]), U(mb[2]), V(mb[1])]); near.flat.box(o, r, f, xm - bw2 / 2 - 0.03, xm + bw2 / 2 + 0.03, 2.02 - bh / 2, 2.08 + bh / 2, -D + 0.01, -D + 0.05, DARK, 1); }
          if (kind !== 'gym' && kind !== 'salon') { // a counter with somebody behind it; the person is added by People when you come close
            const top = SHOP[Math.floor(S2() * SHOP.length)].map((v) => 0.12 + v * 0.55), a0 = s0 + 0.12, a1 = s1 - 0.55; far.flat.box(o, r, f, a0, a1, 0.22, 1.12, -0.95, -0.6, top, 1, 1 | 4 | 16); far.flat.box(o, r, f, a0 - 0.04, a1 + 0.04, 1.12, 1.17, -1.0, -0.55, [0.55, 0.5, 0.44], 1, 1 | 4 | 16 | 32);
            for (let q = a0 + 0.1; q < a1 - 0.25; q += 0.3 + S2() * 0.25) if (S2() < 0.5) near.flat.box(o, r, f, q, q + 0.12 + S2() * 0.12, 1.17, 1.24 + S2() * 0.2, -0.9, -0.72, CLOTH[Math.floor(S2() * CLOTH.length)], 1, 1 | 4 | 8 | 16);
            if (kind !== 'xerox') { const m = P(a0 + (a1 - a0) * (0.35 + S2() * 0.4), 0, -1.3); b.keep!.push({ x: m[0], z: m[2], ry: Math.atan2(f[0], f[1]), kind }); } }
          near.flat.box(o, r, f, s0 + 0.3, s1 - 0.3, y1 - 0.09, y1 - 0.05, -1.1, -1.04, [4, 4, 3.6]);
          const c = P((s0 + s1) / 2, 0, 0.9); lamps.push({ x: c[0], y: 2.4, z: c[2], color: new THREE.Color(1, 0.86, 0.62), power: 0.95, radius: 6.5, dir: [f[0], f[1]], w: 1 });
        }
        shopTrim(T0, a, z, s0, s1, y1, up, kind, glass); if (!signs.includes(sg)) signs.push(sg);
        const uv = uvOf(sg);
        const sw = Math.min(s1 - s0 + 0.24, 3.5), sy = 2.47, sh = Math.min(sw / 4, 0.72), sx = (s0 + s1) / 2; sheet(sg).quad(P(sx - sw / 2, sy, 0.27), P(sx + sw / 2, sy, 0.27), P(sx + sw / 2, sy + sh, 0.27), P(sx - sw / 2, sy + sh, 0.27), uv); near.flat.box(o, r, f, sx - sw / 2, sx + sw / 2, sy, sy + sh, 0.02, 0.26, DARK, 1, 2 | 4 | 8 | 16 | 32);
        if (shine(sg) && !up) { const p = P(sx, 0, 0.8); lamps.push({ x: p[0], y: 3, z: p[2], color: new THREE.Color(1, 0.8, 0.55), power: 0.35, radius: 4.5, dir: [f[0], f[1]], w: 1, flicker: R() < 0.12 ? 0.6 + R() : 0 }); }
        if (R() < 0.5) { const yy = 2.45, d = 1.1 + R() * 0.5, cc = SHOP[Math.floor(R() * SHOP.length)]; if (!glass) { near.tin.quad(P(s0 - 0.1, yy - 0.35, d), P(s1 + 0.1, yy - 0.35, d), P(s1 + 0.1, yy, 0.05), P(s0 - 0.1, yy, 0.05), [0, 0, (s1 - s0) / 1.2, 1], cc.map((v) => 0.3 + v * 0.7)); near.tin.quad(P(s0 - 0.1, yy, 0.04), P(s1 + 0.1, yy, 0.04), P(s1 + 0.1, yy - 0.36, d - 0.01), P(s0 - 0.1, yy - 0.36, d - 0.01), [0, 0, (s1 - s0) / 1.2, 1], [0.35, 0.33, 0.3]); near.flat.tube(P(s0, yy - 0.35, d - 0.05), P(s0, 1.5, 0.05), 0.02, DARK); near.flat.tube(P(s1, yy - 0.35, d - 0.05), P(s1, 1.5, 0.05), 0.02, DARK); } }
        const d = P((s0 + s1) / 2, 0, 0.6); b.doors.push({ x: d[0], z: d[2], nx: f[0], nz: f[1], kind, sign: sg, label: nm ?? (own >= BOARD ? b.name! : '') });
      } else if (q === entry) {
        const m = (a + z) / 2, dw = coach ? 1.3 : host ? 0.95 : 0.55, y1 = coach ? 2.9 : 2.3; wall(a, m - dw, 0, G); wall(m + dw, z, 0, G); wall(m - dw, m + dw, y1, G);
        const lit = host || coach; if (lit) { R(); R(); far.win.quad(P(m - dw, 0.19, -0.13), P(m + dw, 0.19, -0.13), P(m + dw, y1, -0.13), P(m - dw, y1, -0.13), cell(coach ? ROOM.institute : ROOM.hostel), acc); reveal(P, far, m - dw, m + dw, 0.19, y1, 0.13, wc); const p = P(m, 0, 0.8); lamps.push({ x: p[0], y: 2.6, z: p[2], color: new THREE.Color(0.95, 0.95, 1), power: 0.8, radius: 6, dir: [f[0], f[1]], w: 1 }); }
        else { far.win.quad(P(m - dw, 0.19, -0.14), P(m + dw, 0.19, -0.14), P(m + dw, y1, -0.14), P(m - dw, y1, -0.14), cell(3)); for (const q of [-1, 1]) far.wall.quad(...((q < 0 ? [P(m - dw, 0, 0), P(m - dw, 0, -0.14), P(m - dw, y1, -0.14), P(m - dw, y1, 0)] : [P(m + dw, 0, -0.14), P(m + dw, 0, 0), P(m + dw, y1, 0), P(m + dw, y1, -0.14)]) as [number[], number[], number[], number[]]), [0, 0, 0.05, 0.7], wc.map((v) => v * 0.8)); }
        entrance(T0, m, dw, y1, host || coach, b.id);
        const d = P(m, 0, 0.6); b.doors.push({ x: d[0], z: d[2], nx: f[0], nz: f[1], kind: b.kind, sign: -1, label: own >= BOARD ? b.name! : '' });
      } else {
        const m = (a + z) / 2, w = Math.min(0.75, bw * 0.3), c = cellW(R, 0.3); if (coach) { wall(a, z, 0, 0.42); wall(a, z, 3.35, G); wall(a, a + 0.14, 0.42, 3.35); wall(z - 0.14, z, 0.42, 3.35); far.win.quad(P(a + 0.14, 0.42, -0.02), P(z - 0.14, 0.42, -0.02), P(z - 0.14, 3.35, -0.02), P(a + 0.14, 3.35, -0.02), cell(S0(b.id + q * 5) < 0.5 ? 14 : 6), [0.4, 0.5, 0.56]); near.granite.box(o, r, f, a, z, 0, 0.42, 0, 0.12, [0.3, 0.28, 0.27], 0.33, 1 | 4 | 8 | 16); } else { wall(a, z, 0, G); far.win.quad(P(m - w, 1, 0.02), P(m + w, 1, 0.02), P(m + w, 2.35, 0.02), P(m - w, 2.35, 0.02), c); near.wall.box(o, r, f, m - w - 0.15, m + w + 0.15, 2.4, 2.48, 0, 0.45, look.trim, 0.33, 61); near.granite.box(o, r, f, m - w - 0.08, m + w + 0.08, 0.94, 1, 0, 0.1, GREY, 0.33, 61); } if (host) { far[S0(b.id + 81) < 0.6 ? look.sheet : 'granite'].quad(P(a, 0, 0.012), P(z, 0, 0.012), P(z, 0.92, 0.012), P(a, 0.92, 0.012), [a * 0.33, 0, z * 0.33, 0.3], S0(b.id + 81) < 0.6 ? acc : [0.4, 0.37, 0.35]); if (S2() < 0.5) ac(T0, m - 0.4, 2.56); }
        if (R() < 0.3) { const px = a + 0.5 + R() * Math.max(0.1, bw - 1.2), k = Math.floor(R() * 8), py = 0.5 + R() * 0.3; near.banner.quad(P(px, py, 0.03), P(px + 0.95, py, 0.03), P(px + 0.95, py + 0.48, 0.03), P(px, py + 0.48, 0.03), [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2]); }
      }
    }
    if (!shopN && !host) near.wall.box(o, r, f, 0, L, 0, plinth, 0, 0.06, GREY, 0.33, 1 | 16);
    // ---------- upper floors
    const F: Front = { b, L, H, G, FH, bays, bw, P, o, r, f, far, near, look, R: S2, first, door: entry }; yield* front(F); yield;
    near.flat.tube(P(L - 0.14, 0, 0.09), P(L - 0.14, H, 0.09), 0.05, hex('#7d7a70'), 5);
    const put = (s: number, x: number, y: number, w: number, h: number, z: number, d = 0.12) => { sheet(s).quad(P(x, y, z), P(x + w, y, z), P(x + w, y + h, z), P(x, y + h, z), uvOf(s)); far.flat.box(o, r, f, x - 0.04, x + w + 0.04, y - 0.04, y + h + 0.04, z - d, z - 0.006, DARK, 1, 1 | 4 | 8 | 16 | 32); };
    // ---------- name boards
    if (host || coach || b.kind === 'hospital') {
      if (first) { const pool = signsOf(b.kind); board = own >= 0 ? own : pool[Math.floor(R() * pool.length)]; b.doors.forEach((d) => { if (d.kind === b.kind && d.sign < 0) d.sign = board; }); }
      const s = board, z = reach(look), real = own >= BOARD, main = e === wide;
      if (host && (main || L > 4.4)) {
        const ar = real ? 5 : 4, w = Math.min(L * 0.86, main ? (real ? 7.2 : 4.6) : 4.4), h = w / ar, x = Math.max(0.2, Math.min(L - w - 0.2, L / 2 - w / 2)); put(s, x, shopN ? G + 0.02 : G - 0.42, w, h, z + 0.16);
        // upright board on the edge of the front, and cut letters on a frame on the roof
        if (main && real && b.floors > 3 && L > 7 && S0(b.id + 33) < 0.55) { const hh = Math.min((b.floors - 1.7) * FH, 10), ww = hh / 5, X = L - 0.12, y = G + FH * 0.75; for (const q of [1, -1]) { const a = P(X + (q > 0 ? 0.09 : -0.09), y, z + 0.15), c = P(X + (q > 0 ? 0.09 : -0.09), y, z + 0.15 + ww), up = (p: number[], v: number) => [p[0], p[1] + v, p[2]], B = sheet(s), k = B.verts, e = q > 0 ? [c, a] : [a, c]; B.quad(e[0], e[1], up(e[1], hh), up(e[0], hh)); const [u0, v0, u1, v1] = uvOf(s); [u0, v1, u0, v0, u1, v0, u1, v1].forEach((v, i) => (B.u[k * 2 + i] = v)); } far.flat.box(o, r, f, X - 0.08, X + 0.08, y - 0.05, y + hh + 0.05, z + 0.1, z + 0.2 + ww, DARK, 1); for (const v of [0.2, 0.8]) near.flat.tube(P(X, y + hh * v, 0), P(X, y + hh * v, z + 0.2), 0.03, DARK, 4); }
        if (main && real && b.floors > 2 && L > 6) letters(b, F, names, L, H, acc);
      } else if (main && !host) { if (coach) { const sw = Math.min(L * 0.92, real ? 12 : 19); put(s, L / 2 - sw / 2, H - 0.2, sw, sw / 4, z + 0.12, 0.2); } else { const sw = Math.min(L * 0.8, 8); put(s, L / 2 - sw / 2, H - 0.3, sw, sw / 4, z + 0.12); } }
      if (first || main) { const p = P(L / 2, 0, 1.4); lamps.push({ x: p[0], y: 4.5, z: p[2], color: new THREE.Color(0.9, 0.95, 1), power: 0.5, radius: 8, dir: [f[0], f[1]], w: 1 }); }
    }
    // whoever rents a floor upstairs hangs a board of their own on it
    if (e === wide && b.up) b.up.forEach(([k, nm], i) => { const w = Math.min(L * (b.up!.length > 1 ? 0.48 : 0.66), 4.8), h = w / 4, fl = Math.min(b.floors - 2, (host || coach || b.kind === 'hospital' ? 1 : 0) + (L < 8 ? i : 0)); put(names.put(k, nm, b.id + 31 * (i + 1), b.cx, b.cz), i % 2 ? L - w - 0.16 : 0.16, G + Math.max(0, fl) * FH + 0.06, w, h, reach(look) + 0.13); });
    if (coach && b.floors > 3 && L > 7) { const k = Math.floor(R() * 3), w = Math.min(L * 0.6, b.floors > 5 ? 12 : 8), y = G + FH * 0.9, zz = reach(look) + 0.1; far.banner.quad(P(L / 2 - w / 2, y, zz), P(L / 2 + w / 2, y, zz), P(L / 2 + w / 2, y + w / 2, zz), P(L / 2 - w / 2, y + w / 2, zz), [k / 4, 0.5, (k + 1) / 4, 1]); near.flat.box(o, r, f, L / 2 - w / 2 - 0.05, L / 2 + w / 2 + 0.05, y - 0.05, y + w / 2 + 0.05, zz - 0.12, zz - 0.01, DARK, 1, 1 | 4 | 8 | 16 | 32); }
    if (R() < 0.4) { const y = 4.6 + R() * 2; near.flat.tube(P(L * R(), y, 0.12), P(L * R(), y + 0.3, 0.12), 0.018, DARK); }
  }
  // ---------- roof
  yield;
  const pts = Array.from({ length: n }, (_, k) => new THREE.Vector2(b.pts[k * 2], b.pts[k * 2 + 1])); const tri = THREE.ShapeUtils.triangulateShape(pts, []); const k0 = far.wall.verts, rc = GREY.map((v) => v * 0.8);
  for (const p of pts) { far.wall.p.push(p.x, H, p.y); far.wall.n.push(0, 1, 0); far.wall.u.push(p.x * 0.33, p.y * 0.33); far.wall.c.push(...rc); }
  for (const t of tri) { const a = pts[t[0]], bb = pts[t[1]], c = pts[t[2]], up = (bb.x - a.x) * (c.y - a.y) - (bb.y - a.y) * (c.x - a.x) < 0; far.wall.i.push(k0 + t[0], k0 + t[up ? 1 : 2], k0 + t[up ? 2 : 1]); }
  if (b.kind === 'shed') return;
  const ph = 0.9; for (let e = 0; e < n; e++) { const x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[((e + 1) % n) * 2], z1 = b.pts[((e + 1) % n) * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.4) continue; const r = [(x0 - x1) / L, (z0 - z1) / L], f = [-r[1], r[0]]; const on = ((b.fr >> (2 * e)) & 3) === 1 && !bare; far[on ? 'wall' : side].box([x1, H, z1], r, f, 0, L, 0, ph, -0.14, 0.04, on ? body : sc, 0.33, 1 | 2 | 16); near.cemen.box([x1, H, z1], r, f, 0, L, ph, ph + 0.05, -0.18, 0.08, [0.62, 0.6, 0.56], 0.33, 61); }
  const e0 = streets[0] ?? 0, ax = b.pts[e0 * 2], az = b.pts[e0 * 2 + 1], bx = b.pts[((e0 + 1) % n) * 2], bz = b.pts[((e0 + 1) % n) * 2 + 1], el = Math.hypot(bx - ax, bz - az) || 1;
  const inside = (x: number, z: number, m: number) => { for (let e = 0; e < n; e++) { const j = (e + 1) % n, dx = b.pts[j * 2] - b.pts[e * 2], dz = b.pts[j * 2 + 1] - b.pts[e * 2 + 1], l = Math.hypot(dx, dz) || 1; if ((-(dz) * (x - b.pts[e * 2]) + dx * (z - b.pts[e * 2 + 1])) / l < m) return false; } return true; };
  yield; roofTop({ far, near, look, R: S2 }, b.cx, b.cz, H, b.r, [(ax - bx) / el, (az - bz) / el], host, b.floors, body, host && b.floors > 4, inside);
}
/** The thickness of the wall around a deep opening. */
function reveal(P: (x: number, y: number, z?: number) => number[], far: Bufs, a: number, b: number, y0: number, y1: number, d: number, c: number[]) {
  const k = c.map((v) => v * 0.8), u = [0, y0 * 0.33, d * 0.33, y1 * 0.33]; far.wall.quad(P(a, y0, 0), P(a, y0, -d), P(a, y1, -d), P(a, y1, 0), u, k); far.wall.quad(P(b, y0, -d), P(b, y0, 0), P(b, y1, 0), P(b, y1, -d), u, k); far.wall.quad(P(a, y1, -d), P(b, y1, -d), P(b, y1, 0), P(a, y1, 0), [a * 0.33, 0, b * 0.33, d * 0.33], k.map((v) => v * 0.8)); far.granite.quad(P(a, y0, 0), P(b, y0, 0), P(b, y0, -d), P(a, y0, -d), [a * 0.33, 0, b * 0.33, d * 0.33], [0.4, 0.37, 0.35]);
}
/** Cut letters on a steel frame over the parapet: a few layers behind each other make them solid. */
function letters(b: Bld, F: Front, names: NameBuf, L: number, H: number, acc: number[]) {
  const nm = b.name!.split('|')[0].replace(/\s+(boys|girls)?\s*(hostel|residency|pg)$/i, (m) => (b.name!.length > 18 ? '' : m)), len = Math.max(4, nm.length), h = Math.min(1.5, (L * 0.8) / (len * 0.62)), ar = Math.max(2.5, Math.min(9, len * 0.66)), w = h * ar, s = names.put(b.kind, nm, b.id, b.cx, b.cz, { ar, letters: true }), x = L / 2 - w / 2, y = H + 1.15, u = names.uv(s), dark = Math.max(...acc) < 0.16, face = S0(b.id + 91) < 0.35 ? [0.75, 0.52, 0.2] : dark && S0(b.id + 91) < 0.7 ? acc : [0.85, 0.84, 0.8];
  for (let k = 0; k < 5; k++) { const z = 0.02 + k * 0.024, c = k < 4 ? face.map((v) => v * 0.28) : face; names.quad(F.P(x, y, z), F.P(x + w, y, z), F.P(x + w, y + h, z), F.P(x, y + h, z), u, c); if (!k) names.quad(F.P(x + w, y, z - 0.01), F.P(x, y, z - 0.01), F.P(x, y + h, z - 0.01), F.P(x + w, y + h, z - 0.01), [u[2], u[1], u[0], u[3]], c); }
  const q = Math.max(2, Math.round(w / 1.6)); for (let i = 0; i <= q; i++) { const X = x + (w * i) / q; F.far.flat.tube(F.P(X, H + 0.8, -0.05), F.P(X, y + h, -0.05), 0.022, DARK, 4); F.near.flat.tube(F.P(X, y + h * 0.7, -0.05), F.P(X, H + 0.1, -1), 0.018, DARK, 4); } for (const v of [0.12, 0.88]) F.far.flat.tube(F.P(x, y + h * v, -0.03), F.P(x + w, y + h * v, -0.03), 0.02, DARK, 4);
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
/** Flat strip seen from the street, a third of the cost of a tube. */
function strand(P: (x: number, y: number, z?: number) => number[], nb: Bufs, xa: number, ya: number, xb: number, yb: number, z: number, w: number, c: number[]) {
  if (Math.abs(yb - ya) > Math.abs(xb - xa)) nb.flat.quad(P(xa - w / 2, ya, z), P(xa + w / 2, ya, z), P(xb + w / 2, yb, z), P(xb - w / 2, yb, z), [0, 0, 1, 1], c); else nb.flat.quad(P(xa, ya - w / 2, z), P(xb, yb - w / 2, z), P(xb, yb + w / 2, z), P(xa, ya + w / 2, z), [0, 0, 1, 1], c);
}
/** The sides and backs that face open ground: small windows, bathroom vents, balconies, coolers, pipes, cables, damp and hoardings. */
function* sideWall(b: Bld, L: number, H: number, G: number, paint: boolean, P: (x: number, y: number, z?: number) => number[], o: number[], r: number[], f: number[], wc: number[], tr: number[], far: Bufs, near: Bufs, side: SheetName): Steps {
  const skin = near[side], S_ = lookOf(b);
  const S = rng(b.id * 7 + Math.round(L * 10) + Math.round(o[0]) * 3 + Math.round(o[2])), m = Math.max(1, Math.round(L / 2.6)), bw = L / m, big = b.floors > 2 && L > 6.5 && S() < 0.38, bk = big ? 1 + Math.floor(S() * Math.max(1, b.floors - 3)) : -9, balcony = b.floors > 1 && L > 5 && S() < 0.6 ? Math.floor(S() * m) : -1, rail = [1, 2, 5, 4, 0, 1, 2, 1][Math.floor(S() * 8)], vent = Math.floor(S() * m), Q = { b, L, H, G, FH, bays: m, bw, P, o, r, f, far, near, look: S_, R: S, first: false };
  // damp rising from the ground, and a painted dado
  { const y = 0.9 + S() * 0.9, bu = far[side]; bu.quad(P(0, 0, 0.008), P(L, 0, 0.008), P(L, y, 0.008), P(0, y, 0.008), [0, 0, L * 0.33, y * 0.33], wc); const n = bu.c.length; for (let q = 12; q > 6; q--) bu.c[n - q] *= 0.56; }
  if (big) { const w = Math.min(L * 0.8, 8.5), h = w / 2, y = G + (bk - 1) * FH + 0.5, x = (L - w) / 2, k = Math.floor(S() * 8); if (y + h < H + 0.6) { far.banner.quad(P(x, y, 0.16), P(x + w, y, 0.16), P(x + w, y + h, 0.16), P(x, y + h, 0.16), [(k % 4) / 4, 1 - ((k >> 2) + 1) / 2, ((k % 4) + 1) / 4, 1 - (k >> 2) / 2]); near.flat.box(o, r, f, x - 0.05, x + w + 0.05, y - 0.05, y + h + 0.05, 0.03, 0.15, DARK, 1, 4 | 8 | 16 | 32); } else drip(P, skin, L * 0.3, H, 0.8, 2.2, wc); }
  const y0 = G + (bk - 1) * FH, y1 = y0 + 0.5 + Math.min(L * 0.8, 8.5) / 2;
  for (let k = 0; k < b.floors; k++) { const y = k ? G + (k - 1) * FH : 0; if (k && k % 2 === 0) yield;
    if (k) near.wall.box(o, r, f, 0, L, y - 0.08, y + 0.03, 0, 0.05, wc.map((v) => v * 0.8), 0.33, 1 | 16 | 32);
    for (let q = 0; q < m; q++) { const x = (q + 0.5) * bw, t = S(), u = S(); if (big && y + 2.4 > y0 + 0.4 && y + 0.8 < y1) continue; if (!k && (paint || t < 0.3)) { if (!paint && t < 0.14) { const c = Math.floor(u * 8), w = Math.min(1.3, bw * 0.8); near.banner.quad(P(x - w / 2, 1.1, 0.03), P(x + w / 2, 1.1, 0.03), P(x + w / 2, 1.1 + w / 2, 0.03), P(x - w / 2, 1.1 + w / 2, 0.03), [(c % 4) / 4, 1 - ((c >> 2) + 1) / 2, ((c % 4) + 1) / 4, 1 - (c >> 2) / 2]); } continue; }
      if (q === balcony && k) { const a = Math.max(0.1, x - 1.3), z = Math.min(L - 0.1, x + 1.3); far.win.quad(P(x - 0.75, y + 0.06, 0.02), P(x + 0.1, y + 0.06, 0.02), P(x + 0.1, y + 2.2, 0.02), P(x - 0.75, y + 2.2, 0.02), cell(u < 0.3 ? 14 : 6)); near.wall.box(o, r, f, a, z, y - 0.12, y + 0.02, 0, 0.95, GREY); railing(Q, a + 0.02, z - 0.02, y + 0.02, 0.93, rail, S_.second); if (t < 0.3) net(Q, a + 0.02, z - 0.02, y + 1.05, y + FH - 0.12, 0.88); if (u < 0.6) laundry(Q, a + 0.2, z - 0.2, y + 1.85, 0.78); continue; }
      if (q === vent) { near.flat.quad(P(x - 0.28, y + 1.75, 0.02), P(x + 0.28, y + 1.75, 0.02), P(x + 0.28, y + 2.25, 0.02), P(x - 0.28, y + 2.25, 0.02), [0, 0, 1, 1], [0.05, 0.055, 0.06]); for (let g = 0; g < 4; g++) near.flat.box(o, r, f, x - 0.28, x + 0.28, y + 1.78 + g * 0.12, y + 1.82 + g * 0.12, 0.02, 0.05, WHITE, 1, 1 | 16 | 32); near.flat.tube(P(x + 0.05, y + 0.42, 0.08), P(Math.min(L - 0.12, x + 0.62), y + 0.26, 0.08), 0.034, hex('#8b8a80'), 5); drip(P, skin, x - 0.1, y + 0.35, 0.5, 0.9 + u, wc, 0.5); continue; }
      if (t > 0.9) { drip(P, skin, x - 0.4, y + FH - 0.2, 0.3 + u * 0.5, 1.6, wc); continue; }
      const w = 0.42 + (u < 0.4 ? 0.22 : 0), h = 1.2, c = cellW(S, 0.22), yy = y + 1; far.win.quad(P(x - w, yy, 0.03), P(x + w, yy, 0.03), P(x + w, yy + h, 0.03), P(x - w, yy + h, 0.03), c); near.wall.box(o, r, f, x - w - 0.16, x + w + 0.16, yy + h + 0.04, yy + h + 0.12, 0, 0.42, WHITE); near.wall.box(o, r, f, x - w - 0.07, x + w + 0.07, yy - 0.08, yy, 0, 0.1, tr); if (u < 0.6) drip(P, skin, x - w + u * 0.5, yy - 0.08, 0.1 + u * 0.4, 0.6 + t, wc);
      const s = S(); if (k && s < 0.2) ac(Q, x - 0.4, y + 0.22); else if (k && s < 0.36) cooler(Q, x - 0.42, yy - 0.04); else if (s < 0.6) for (let g = -1; g < 2; g += 1) { strand(P, near, x + g * w * 0.7, yy, x + g * w * 0.7, yy + h, 0.07, 0.022, DARK); strand(P, near, x - w, yy + h * (0.5 + g * 0.3), x + w, yy + h * (0.5 + g * 0.3), 0.07, 0.022, DARK); }
    } }
  yield; // the bathrooms above each other share one soil pipe, with a collar at every floor
  { const x = Math.min(L - 0.12, (vent + 0.5) * bw + 0.62), c = hex('#8b8a80'), top = (b.floors > 1 ? G + (b.floors - 2) * FH : 0) + 0.9; if (!big && vent !== balcony && !(paint && b.floors < 2)) { near.flat.tube(P(x, 0, 0.08), P(x, top, 0.08), 0.052, c, 5); for (let k = 0; k < b.floors; k++) { const y = (k ? G + (k - 1) * FH : 0) + 0.2; near.flat.box(o, r, f, x - 0.075, x + 0.075, y, y + 0.12, 0, 0.15, c, 1, 31); } } }
  // drain pipes with branches, and cables somebody stapled up
  for (let q = 0; q < (L > 8 ? 2 : 1); q++) { const x = q ? L - 0.25 : 0.22, c = q ? hex('#6f6a5d') : hex('#a19e92'); near.flat.tube(P(x, 0, 0.09), P(x, H + 0.3, 0.09), 0.055, c, 5); for (let k = 1; k < b.floors; k++) near.flat.box(o, r, f, x - 0.08, x + 0.08, G + (k - 1) * FH + 0.4, G + (k - 1) * FH + 0.48, 0, 0.16, c); drip(P, skin, Math.max(0.02, x - 0.2), H, 0.4, 1.5 + S() * 3, wc, 0.55); }
  if (L > 3.5) for (let q = 0; q < 2; q++) { const ya = 2.8 + S() * Math.max(1, H - 4), yb = ya + (S() - 0.5) * 1.2; let p: number[] | null = null; for (let k = 0; k <= 6; k++) { const t = k / 6, c = [0.1 + t * (L - 0.2), ya + (yb - ya) * t - Math.sin(t * Math.PI) * (0.15 + 0.35 * q)]; if (p) strand(P, near, p[0], p[1], c[0], c[1], 0.05, 0.022, DARK); p = c; } }
  for (let q = 0; q < L / 4; q++) drip(P, skin, S() * (L - 0.9), H, 0.2 + S() * 0.6, 0.8 + S() * 2.4, wc, 0.6);
}

function cellW(R: () => number, on: number) { const k = [0, 1, 2, 4, 5, 7][Math.floor(R() * 6)]; return cell(R() < on ? k + 8 : k); }
