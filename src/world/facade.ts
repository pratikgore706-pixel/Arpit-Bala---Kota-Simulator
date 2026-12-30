import { hex } from './geo';
import type { Bld, Bufs } from './building';
import type { Steps } from '../gfx/slices';
import type { SheetName } from '../gfx/skin';
import { WIN } from '../gfx/window';

/**
 * Upper floors of the street fronts, in the kinds that line Kota's hostel lanes: big white frames, a glass strip over the door,
 * coloured balconies, deep concrete grids, plain rows of rooms with an AC each, and the older open corridors on columns.
 */
export type Look = { body: number[]; second: number[]; acc: number[]; /** what the accent is made of */ sheet: SheetName; trim: number[]; type: FrontType };
export type FrontType = 'frame' | 'strip' | 'balcony' | 'grid' | 'rows' | 'gallery' | 'house' | 'tower';
export type Front = { b: Bld; L: number; H: number; G: number; FH: number; bays: number; bw: number; P: (x: number, y: number, z?: number) => number[]; o: number[]; r: number[]; f: number[]; far: Bufs; near: Bufs; look: Look; R: () => number; first: boolean; /** bay with the way in */ door?: number };
/** Paint schemes seen on the real street: wall, second colour, accent, its material, trim. New hostels are white, grey or cream with one strong material; */
const NEW: [string, string, string, SheetName, string][] = [
  ['#ece7da', '#c9a36b', '#6b3a20', 'wood', '#fbf8ef'], ['#e9e8e4', '#5d646c', '#c4551a', 'panel', '#f8f7f3'], ['#e8d2a6', '#b9793f', '#83321f', 'stone', '#f6ecd6'], ['#dfe0dc', '#3c4249', '#d2951a', 'panel', '#f5f5f1'], ['#efe8d3', '#5f9490', '#14555b', 'panel', '#fbf8ec'], ['#edc7a8', '#a55f45', '#572519', 'stone', '#f7eadc'],
  ['#eceeee', '#86a6c4', '#173f73', 'panel', '#ffffff'], ['#f0ebdd', '#b4814c', '#74401f', 'wood', '#ffffff'], ['#e5e2dc', '#a59d91', '#33363b', 'granite', '#f9f7f2'], ['#ecd3c2', '#c4796d', '#86202d', 'panel', '#faf0e8'], ['#e1e3e8', '#6d7a8b', '#93141f', 'panel', '#f7f8fa'], ['#efe0b4', '#d39c33', '#93500f', 'stone', '#fcf5dc'],
];
/** older ones and family houses get a coat of coloured limewash. */
const WASH: [string, string, string, SheetName, string][] = [
  ['#f2cf74', '#d99a3a', '#8d3e1c', 'wall', '#fbf0cf'], ['#efbf8d', '#cf7f4a', '#7c3421', 'wall', '#fae6cd'], ['#c5dba2', '#7fa565', '#3f6535', 'wall', '#f1f5e0'], ['#a9cfdf', '#5e99b8', '#1f5273', 'wall', '#eff7f9'], ['#efb5a6', '#cb7468', '#852f33', 'wall', '#fbe7df'], ['#ead9b0', '#c0a062', '#75552a', 'stone', '#fbf4df'],
  ['#e2a06a', '#b9622e', '#6c2c14', 'brick', '#f7dfc4'], ['#d3c2dc', '#9b82ae', '#573c70', 'wall', '#f4eef7'], ['#f1ecdd', '#cdbd97', '#89683a', 'stone', '#ffffff'], ['#a8d3c2', '#5da389', '#225f4c', 'wall', '#eef8f3'], ['#f0d7a0', '#8fae7b', '#48693a', 'wall', '#fdf6e2'], ['#ecc7b0', '#a9b6c4', '#3f5d7d', 'wall', '#fbeee4'], ['#d8694a', '#efcf9a', '#7b2416', 'wall', '#f8e3c0'], ['#e9e3d4', '#87a8bd', '#2c5876', 'wall', '#ffffff'],
];
const S0 = (k: number) => { const v = Math.sin(k * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
/** Well-known buildings, matched to what they look like on the street. */
const KNOWN: Record<string, [string, string, string, SheetName, string, FrontType]> = {
  'Ninja Hostel': ['#dcbc92', '#a98058', '#5f4334', 'wood', '#efe2cc', 'frame'], 'Sobhagya Girls Hostel': ['#ead6b4', '#c98f86', '#9b3a4c', 'panel', '#f6ecd8', 'balcony'], 'SRS Villa': ['#efe9dd', '#b79c84', '#6b4a3a', 'stone', '#ffffff', 'frame'], 'SRS Residency': ['#e9e4d8', '#8fa4b5', '#2c5478', 'panel', '#ffffff', 'strip'], 'Hotel Hallmark': ['#df7f35', '#b7552b', '#a83224', 'panel', '#f2d6b8', 'strip'],
  'Country Inn & Suites by Radisson': ['#efe5d0', '#c9b48e', '#5a7c98', 'panel', '#fbf6ea', 'strip'],
};
/** Institutes wear the colour of their brand. */
const BRAND: [RegExp, [string, string, string, SheetName, string]][] = [
  [/SAAKAR/, ['#d2ab84', '#8d3a30', '#3c84b4', 'panel', '#efe2cf']], [/^AILAAN/, ['#eceae2', '#9db6a8', '#0d6a37', 'panel', '#ffffff']], [/^RIZZ/, ['#e7e6e1', '#93a3b8', '#173f8a', 'panel', '#ffffff']], [/^MOSHAN/, ['#f0ebe1', '#cbb79f', '#bb3515', 'panel', '#ffffff']], [/^NUKLEUS/, ['#e4e9ee', '#8aa4c0', '#123f78', 'panel', '#ffffff']], [/^PHYSICS/, ['#e8e6ee', '#767090', '#2c2150', 'panel', '#ffffff']], [/^BANSAAL/, ['#eadfcd', '#b38c6a', '#6e1a22', 'panel', '#f8f1e4']], [/^KAREER/, ['#e8ecef', '#8db0ca', '#1a4d99', 'panel', '#ffffff']],
  [/^VIBRAANT/, ['#efe6d5', '#d9a258', '#c04f16', 'panel', '#ffffff']], [/^KATALYZ/, ['#e4e8ea', '#7d96a4', '#0c5a64', 'panel', '#ffffff']], [/^AAKAASH/, ['#e6edf2', '#6da2cc', '#0a559c', 'panel', '#ffffff']], [/^ACHEEV/, ['#f0eadb', '#c8a25c', '#875610', 'panel', '#ffffff']], [/^ENERJ/, ['#ebeae2', '#a8b98e', '#44702a', 'panel', '#ffffff']], [/^(EATOOS|SARVO|ANACAD)/, ['#eceae6', '#a5a19a', '#3a3f47', 'panel', '#ffffff']],
];
/** Schools keep to cream with red or green, and open corridors in front of the class rooms. */
const SCHOOL: [string, string, string, SheetName, string][] = [['#f1dfb0', '#b0472c', '#7c2516', 'wall', '#fff6de'], ['#f3ecd4', '#5f8f5f', '#2c5a36', 'wall', '#ffffff'], ['#f5e2b4', '#c98a3c', '#8a3c1c', 'wall', '#fff8e6'], ['#eef0ea', '#6f94b5', '#234f80', 'wall', '#ffffff']];
export function lookOf(b: Bld): Look {
  if (b.kind === 'coaching') { const school = b.sub === 'school' || /school|vidyalaya|college/i.test(b.name ?? ''), q = school ? SCHOOL[Math.floor(S0(b.id + 9) * SCHOOL.length)] : (BRAND.find((v) => v[0].test(b.name ?? ''))?.[1] ?? NEW[Math.floor(S0(b.id + 9) * NEW.length)]); return { body: hex(q[0]), second: hex(q[1]), acc: hex(q[2]), sheet: q[3], trim: hex(q[4]), type: school ? 'gallery' : 'tower' }; }
  const k = KNOWN[b.name ?? ''], t = S0(b.id + 31), host = b.kind === 'hostel' || b.kind === 'hotel';
  const type: FrontType = k ? k[5] : host ? (b.floors > 3 ? (t < 0.24 ? 'frame' : t < 0.42 ? 'strip' : t < 0.6 ? 'balcony' : t < 0.72 ? 'grid' : t < 0.88 ? 'rows' : 'gallery') : t < 0.4 ? 'gallery' : t < 0.7 ? 'balcony' : 'rows') : b.kind === 'plain' ? (b.floors > 4 ? (['balcony', 'grid', 'rows', 'strip'] as const)[Math.floor(t * 4)] : t < 0.55 ? 'house' : t < 0.75 ? 'gallery' : t < 0.9 ? 'balcony' : 'rows') : b.kind === 'house' ? 'house' : 'rows';
  const M = b.kind === 'plain' && b.floors > 4 ? NEW : type === 'house' || type === 'gallery' || (type === 'balcony' || type === 'rows') && S0(b.id + 5) < 0.55 ? WASH : NEW, p = k ?? M[Math.floor(S0(b.id + 9) * M.length)];
  return { body: hex(p[0]), second: hex(p[1]), acc: hex(p[2]), sheet: p[3], trim: hex(p[4]), type };
}
/** How far a front stands out over the street. */
export const reach = (l: Look) => ({ frame: 0.96, strip: 0.44, balcony: 1.07, grid: 0.57, rows: 0.97, gallery: 1.38, house: 1.02, tower: 0.62 })[l.type];
const DARK = hex('#26262a'), GREY = hex('#a7a49c'), WHITE = hex('#e9e6de'), STEEL = [0.62, 0.63, 0.64], cl = (v: number[], k: number) => v.map((q) => q * k);
export const cell = (i: number) => { const c = i % 4, r = i >> 2; return [c / 4 + 0.003, 1 - (r + 1) / 4 + 0.003, (c + 1) / 4 - 0.003, 1 - r / 4 - 0.003]; };
/** An opening: kind from WIN, light on or off. */
function hole(F: Front, x0: number, x1: number, y0: number, y1: number, z: number, kind: number, on = false, tint = [1, 1, 1]) { F.far.win.quad(F.P(x0, y0, z), F.P(x1, y0, z), F.P(x1, y1, z), F.P(x0, y1, z), cell(kind + (on ? 8 : 0)), tint); }
const ROOM = [WIN.panes, WIN.curtain, WIN.slide, WIN.blind, WIN.old, WIN.net, WIN.curtain, WIN.slide];
const room = (F: Front) => ROOM[Math.floor(F.R() * ROOM.length)];

/** Outdoor AC unit on its bracket, with the pipe going into the wall and a drain hose. */
export function ac(F: Pick<Front, 'near' | 'o' | 'r' | 'f' | 'P'>, x: number, y: number, z = 0) {
  const { near, o, r, f, P } = F, W = 0.82; near.flat.box(o, r, f, x, x + W, y, y + 0.56, z + 0.1, z + 0.4, hex('#dcd9d0'), 1, 1 | 4 | 8 | 16 | 32); near.flat.box(o, r, f, x + 0.05, x + 0.53, y + 0.04, y + 0.52, z + 0.4, z + 0.405, hex('#8f9090'), 1, 1);
  const c = [x + 0.29, y + 0.28], n = 9, q = (a: number, k: number, d: number) => P(c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k, z + d); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; near.flat.quad(q(a, 0.03, 0.409), q(a, 0.2, 0.409), q(b, 0.2, 0.409), q(b, 0.03, 0.409), [0, 0, 1, 1], i % 3 ? [0.012, 0.012, 0.014] : [0.05, 0.05, 0.055]); }
  for (const s of [0.1, W - 0.14]) near.flat.box(o, r, f, x + s, x + s + 0.035, y - 0.04, y, z, z + 0.42, DARK, 1, 1 | 4 | 8 | 32);
  near.flat.tube(P(x + W, y + 0.2, z + 0.2), P(x + W + 0.12, y + 0.75, z + 0.04), 0.022, hex('#cfcabd')); near.flat.tube(P(x + W + 0.12, y + 0.75, z + 0.04), P(x + W + 0.12, y + 1.3, z + 0.04), 0.022, hex('#cfcabd'));
}
/** Balcony front. Steel pipes, flat bars, a solid wall with a pipe on top, brick lattice or cast balusters. */
export function railing(F: Front, x0: number, x1: number, y: number, d: number, style: number, col: number[], sides = true) {
  const { near, far, o, r, f, P } = F, h = 1.0, z = d - 0.05, w = x1 - x0;
  if (style === 0 || style === 1) { // steel pipes
    const c = style ? DARK : STEEL, B = style ? near.flat : near.steel, n = Math.max(1, Math.round(w / 1.15)); for (let i = 0; i <= n; i++) { const x = x0 + 0.03 + ((w - 0.06) * i) / n; B.tube(P(x, y, z), P(x, y + h, z), 0.021, c, 5); } B.tube(P(x0, y + h, z), P(x1, y + h, z), 0.026, c, 6);
    if (style) for (let x = x0 + 0.12; x < x1 - 0.05; x += 0.115) B.quad(P(x - 0.007, y + 0.08, z), P(x + 0.007, y + 0.08, z), P(x + 0.007, y + h, z), P(x - 0.007, y + h, z), [0, 0, 1, 1], c); else for (const q of [0.2, 0.4, 0.6, 0.8]) B.tube(P(x0, y + q * h, z), P(x1, y + q * h, z), 0.011, c, 4);
    if (sides) for (const x of [x0 + 0.02, x1 - 0.02]) { B.tube(P(x, y + h, z), P(x, y + h, 0), 0.024, c, 5); for (const q of [0.25, 0.5, 0.75]) B.tube(P(x, y + q * h, z), P(x, y + q * h, 0), 0.011, c, 4); }
  } else if (style === 2 || style === 3) { // solid parapet, painted or panelled, with a pipe on top
    const B = far[style === 3 ? F.look.sheet : 'wall'], k = style === 3 ? 0.86 : 0.72; B.box(o, r, f, x0, x1, y - 0.02, y + k, d - 0.11, d, col, 0.33, 1 | 2 | 16); if (sides) { B.box(o, r, f, x0, x0 + 0.1, y - 0.02, y + k, 0, d - 0.11, col, 0.33, 4 | 8 | 16); B.box(o, r, f, x1 - 0.1, x1, y - 0.02, y + k, 0, d - 0.11, col, 0.33, 4 | 8 | 16); }
    near.steel.tube(P(x0, y + k + 0.2, d - 0.05), P(x1, y + k + 0.2, d - 0.05), 0.024, STEEL, 6); for (let x = x0 + 0.1; x < x1; x += 0.9) near.steel.tube(P(x, y + k, d - 0.05), P(x, y + k + 0.2, d - 0.05), 0.015, STEEL, 4);
  } else if (style === 4) { // brick and concrete lattice
    const n = Math.max(2, Math.round(w / 0.24)), m = 4, a = w / n, e = 0.8 / m; far.wall.box(o, r, f, x0, x1, y + 0.8, y + 0.92, d - 0.14, d + 0.02, col, 0.33, 1 | 2 | 16 | 32); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2) near.wall.box(o, r, f, x0 + i * a, x0 + (i + 1) * a, y + j * e, y + (j + 1) * e, d - 0.1, d, cl(col, 0.96), 0.33, 1 | 4 | 8 | 16 | 32); if (sides) for (const x of [x0, x1 - 0.1]) far.wall.box(o, r, f, x, x + 0.1, y, y + 0.92, 0, d, col, 0.33, 1 | 4 | 8 | 16);
  } else { // cast balusters
    const n = Math.max(3, Math.round(w / 0.21)); far.wall.box(o, r, f, x0, x1, y + 0.84, y + 0.96, d - 0.16, d + 0.02, col, 0.33, 1 | 2 | 16 | 32); near.wall.box(o, r, f, x0, x1, y, y + 0.1, d - 0.14, d, col, 0.33, 1 | 16); for (let i = 0; i < n; i++) { const p = P(x0 + ((i + 0.5) * w) / n, 0, d - 0.07); for (const [a, b, q, t] of [[0.1, 0.32, 0.035, 0.066], [0.32, 0.5, 0.066, 0.034], [0.5, 0.84, 0.034, 0.05]]) near.wall.cyl(p[0], y + a, y + b, p[2], q, t, 5, col, false); } if (sides) for (const x of [x0, x1 - 0.13]) far.wall.box(o, r, f, x, x + 0.13, y, y + 1.02, d - 0.15, d + 0.01, col, 0.33, 1 | 4 | 8 | 16);
  }
}
/** A slab people can stand on, with its back door and window. */
function balcony(F: Front, x0: number, x1: number, y: number, d: number, style: number, col: number[], on: boolean, back = true) {
  const { far, near, o, r, f, look, R } = F, m = (x0 + x1) / 2, w = x1 - x0; far.wall.box(o, r, f, x0, x1, y - 0.15, y + 0.02, 0, d, look.trim, 0.33, 1 | 4 | 8 | 16); far.wall.box(o, r, f, x0, x1, y - 0.15, y - 0.14, 0, d, cl(WHITE, 0.92), 0.33, 32);
  railing(F, x0 + 0.02, x1 - 0.02, y + 0.02, d - 0.01, style, col);
  if (back) { const dw = Math.min(0.85, w * 0.32), wide = w > 2.6, dx = m - (wide ? w * 0.26 : dw * 0.75); if (R() < 0.3 && w > 2.2) hole(F, m - 0.95, m + 0.95, y + 0.04, y + 2.25, 0.02, WIN.glass, on); else { hole(F, dx - dw / 2, dx + dw / 2, y + 0.04, y + 2.12, 0.02, WIN.door, on && R() < 0.4); const a = dx + dw / 2 + 0.18, e = Math.min(x1 - 0.12, a + 1.25); if (e - a > 0.5) hole(F, a, e, y + 0.92, y + 2.12, 0.02, room(F), on); } }
  const t = R(); if (t < 0.32) laundry(F, x0 + 0.25, x1 - 0.25, y + 1.72 + R() * 0.2, d * 0.72); else if (t < 0.5) ac(F, m + w * 0.5 - 0.98, y + 1.2, 0.0); else if (t < 0.6) near.flat.box(o, r, f, x0 + 0.2, x0 + 0.62, y + 0.02, y + 0.5, 0.15, 0.5, CLOTH[Math.floor(R() * CLOTH.length)], 1, 1 | 4 | 8 | 16);
  if (t > 0.86) net(F, x0 + 0.05, x1 - 0.05, y + 1.05, y + F.FH - 0.18, d - 0.06);
}
export const CLOTH = ['#0f7a3c', '#a32626', '#d8d6cf', '#274e82', '#c79a35', '#5e3a6c', '#cfc6b2', '#2b2b30', '#c4683a', '#7d93a8', '#8a8f93'].map(hex);
/** Washing on a line: shirts, towels and jeans that hang in folds. */
export function laundry(F: Pick<Front, 'near' | 'P' | 'R'>, x0: number, x1: number, y: number, z: number) {
  const { near, P, R } = F, sag = (x: number) => 0.05 * Math.sin(((x - x0) / Math.max(0.1, x1 - x0)) * Math.PI); near.flat.tube(P(x0, y, z), P((x0 + x1) / 2, y - 0.05, z), 0.006, DARK); near.flat.tube(P((x0 + x1) / 2, y - 0.05, z), P(x1, y, z), 0.006, DARK);
  for (let x = x0 + 0.06; x < x1 - 0.3; ) { const k = R(), w = k < 0.4 ? 0.42 : k < 0.7 ? 0.5 : 0.34, h = k < 0.4 ? 0.55 : k < 0.7 ? 0.75 : 0.85, c = CLOTH[Math.floor(R() * CLOTH.length)]; if (x + w > x1) break; if (R() < 0.85) {
    const n = 4, Y = y - sag(x + w / 2), at = (i: number, v: number) => { const u = i / n; return P(x + u * w * (1 - v * 0.06) + v * 0.02, Y - v * h * (0.96 + 0.05 * Math.sin(u * 9 + x * 7)), z + Math.sin(u * 12 + x * 9) * 0.035 * (0.35 + v) + 0.012); }; for (let i = 0; i < n; i++) { const sh = 0.72 + 0.28 * Math.sin(i * 2.4 + x * 5); near.flat.quad(at(i, 1), at(i + 1, 1), at(i + 1, 0), at(i, 0), [0, 0, 1, 1], cl(c, sh)); near.flat.quad(at(i + 1, 1), at(i, 1), at(i, 0), at(i + 1, 0), [0, 0, 1, 1], cl(c, sh * 0.8)); }
    if (k < 0.4) for (const [a, s] of [[0, -1], [w, 1]] as const) { near.flat.quad(P(x + a, Y - 0.24, z), P(x + a + s * 0.13, Y - 0.33, z), P(x + a + s * 0.09, Y - 0.05, z), P(x + a, Y, z), [0, 0, 1, 1], cl(c, 0.85), s < 0); } }
    x += w + 0.05 + R() * 0.12; }
}
/** Green pigeon net from the railing up to the slab above. */
export function net(F: Pick<Front, 'near' | 'P'>, x0: number, x1: number, y0: number, y1: number, z: number) {
  const { near, P } = F, c = [0.055, 0.12, 0.075], s = (a: number, b: number, d: number, e: number, w: number) => (Math.abs(e - b) > Math.abs(d - a) ? near.flat.quad(P(a - w, b, z), P(a + w, b, z), P(d + w, e, z), P(d - w, e, z), [0, 0, 1, 1], c) : near.flat.quad(P(a, b - w, z), P(d, e - w, z), P(d, e + w, z), P(a, b + w, z), [0, 0, 1, 1], c));
  for (let y = y0; y <= y1 + 0.01; y += Math.max(0.2, (y1 - y0) / 7)) s(x0, y, x1, y, 0.004); const n = Math.round((x1 - x0) / 0.26); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; s(x, y0, x, y1, 0.004); }
}
/** Window with sill, sun shade and whatever the room has hung outside it. */
function plainWindow(F: Front, m: number, w: number, y: number, on: boolean, shade: 'slab' | 'box' | 'none', kit = true) {
  const { near, far, o, r, f, look, R } = F, y0 = y + 0.9, y1 = y + 2.25; hole(F, m - w, m + w, y0, y1, 0.015, room(F), on); near.granite.box(o, r, f, m - w - 0.08, m + w + 0.08, y0 - 0.06, y0, 0, 0.11, cl(GREY, 0.62), 0.33, 1 | 4 | 8 | 16 | 32);
  if (shade === 'slab') { far.wall.box(o, r, f, m - w - 0.2, m + w + 0.2, y1 + 0.05, y1 + 0.13, 0, 0.5, look.trim, 0.33, 1 | 4 | 8 | 16 | 32); } else if (shade === 'box') { const c = look.trim; for (const s of [-1, 1]) far.wall.box(o, r, f, m + s * w + (s < 0 ? -0.16 : 0.04), m + s * w + (s < 0 ? -0.04 : 0.16), y0 - 0.14, y1 + 0.12, 0, 0.34, c, 0.33, 1 | 4 | 8); far.wall.box(o, r, f, m - w - 0.16, m + w + 0.16, y1 + 0.1, y1 + 0.22, 0, 0.36, c, 0.33, 63 - 2); far.wall.box(o, r, f, m - w - 0.16, m + w + 0.16, y0 - 0.2, y0 - 0.08, 0, 0.36, c, 0.33, 63 - 2); }
  if (!kit) return; const t = R(); if (t < 0.4) ac(F, m - 0.45, y + 0.12, shade === 'box' ? 0.3 : 0); else if (t < 0.52) cooler(F, m - 0.42, y0 - 0.02);
}
export function cooler(F: Pick<Front, 'near' | 'o' | 'r' | 'f' | 'P'>, x: number, y: number) {
  const { near, o, r, f, P } = F, c = hex('#b4b6ae'); near.flat.box(o, r, f, x, x + 0.84, y - 0.1, y + 0.78, 0.08, 0.7, c); near.flat.box(o, r, f, x + 0.07, x + 0.77, y + 0.02, y + 0.68, 0.7, 0.712, hex('#7a6a42'), 1, 1); for (let k = 0; k < 7; k++) near.flat.box(o, r, f, x + 0.07, x + 0.77, y + 0.06 + k * 0.09, y + 0.09 + k * 0.09, 0.712, 0.73, c, 1, 1 | 16); for (const s of [0.02, 0.8]) near.flat.tube(P(x + s, y - 0.1, 0.62), P(x + s, y - 0.72, 0.02), 0.018, DARK, 4); near.flat.box(o, r, f, x, x + 0.84, y + 0.78, y + 0.81, 0.04, 0.76, cl(c, 0.8), 1, 63 - 2);
}
/** Everything above the ground floor on one street side. */
export function* front(F: Front): Steps {
  const { b, L, H, G, FH, bays, bw, P, o, r, f, far, near, look, R, first } = F, id = b.id, n = b.floors, lit = () => R() < 0.17, T = look.type, wall = (xa: number, xb: number, ya: number, yb: number, c = look.body, s: SheetName = 'wall', z = 0) => far[s].quad(P(xa, ya, z), P(xb, ya, z), P(xb, yb, z), P(xa, yb, z), [xa * 0.33, ya * 0.33, xb * 0.33, yb * 0.33], c);
  const sty = [0, 0, 1, 3, 1, 2, 0][Math.floor(S0(id + 13) * 7)], acc = look.acc, sec = look.second, W = Math.min(0.85, bw * 0.3), yf = (k: number) => G + (k - 1) * FH, box = (s: SheetName, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number[], faces = 61, B = far) => B[s].box(o, r, f, x0, x1, y0, y1, z0, z1, c, 0.33, faces);
  if (n < 2) return; wall(0, L, G, H);
  if (T === 'frame') {
    // a coloured shaft with a glass slit on one side, the rest held by a deep white frame
    const left = S0(id + 3) < 0.5, sw = bays > 2 ? bw : Math.min(bw * 0.7, 2.2), s0 = left ? 0 : L - sw, s1 = s0 + sw, a = left ? s1 : 0, z = left ? L : s0, m = Math.max(1, Math.round((z - a) / 3)), w = (z - a) / m, D = 0.62;
    box(look.sheet, s0, s1, G - 0.3, H + 1.9, 0, 0.3, acc, 1 | 4 | 8 | 16); hole(F, (s0 + s1) / 2 - 0.55, (s0 + s1) / 2 + 0.55, G + 0.4, H - 0.4, 0.31, WIN.glass, false, [0.55, 0.66, 0.85]); for (let k = 1; k < n; k++) box('panel', (s0 + s1) / 2 - 0.55, (s0 + s1) / 2 + 0.55, yf(k) - 0.09, yf(k) + 0.09, 0.3, 0.34, DARK, 1 | 16 | 32);
    for (const x of [a, z - 0.24]) box('wall', x, x + 0.24, G + 0.1, H + 0.35, 0, D + 0.1, look.trim, 1 | 4 | 8); box('wall', a, z, H + 0.05, H + 0.35, 0, D + 0.1, look.trim, 1 | 4 | 8 | 16 | 32); box('wall', a, z, G - 0.12, G + 0.12, 0, D + 0.1, look.trim, 1 | 4 | 8 | 16 | 32);
    for (let k = 1; k < n; k++) { const y = yf(k); yield; if (k > 1) box('wall', a + 0.24, z - 0.24, y - 0.09, y + 0.05, 0, 0.12, look.trim, 1 | 16 | 32, near); for (let q = 0; q < m; q++) { const x0 = a + q * w, x1 = x0 + w, c = (x0 + x1) / 2; if ((q + (S0(id + 41) < 0.5 ? k : 0)) % 2 === 0) balcony(F, x0 + 0.28, x1 - 0.22, y, D + 0.32, sty === 2 ? 0 : sty, sec, lit()); else { wall(x0 + 0.24, x1 - 0.2, y + 0.05, y + FH - 0.09, sec, 'wall', 0.006); plainWindow(F, c, Math.min(0.95, w * 0.32), y, lit(), S0(id + 17) < 0.5 ? 'box' : 'none'); } } }
  } else if (T === 'strip') {
    // curtain of reflecting glass over the door, bands of rooms on both sides
    const c0 = bays > 2 ? 1 + (id % (bays - 2)) : bays - 1, wide = L > 13 ? 2 : 1, s0 = c0 * bw, s1 = Math.min(L, s0 + bw * wide), tint = [[0.5, 0.68, 0.95], [0.62, 0.74, 0.8], [0.72, 0.62, 0.5], [0.5, 0.72, 0.66]][id % 4];
    hole(F, s0 + 0.3, s1 - 0.3, G + 0.15, H + 0.5, 0.24, WIN.glass, false, tint.map((v, i) => (i === 2 ? Math.max(v, tint[0] * 1.26) : v))); for (const x of [s0, s1 - 0.3]) box(look.sheet, x, x + 0.3, G - 0.2, H + 1.5, 0, 0.42, acc, 1 | 4 | 8 | 16); box(look.sheet, s0, s1, H + 0.5, H + 1.5, 0, 0.42, acc, 1 | 4 | 8 | 16 | 32);
    for (let k = 1; k <= n; k++) for (let i = 0; i < (k < n ? 1 : 0); i++) box('panel', s0 + 0.3, s1 - 0.3, yf(k) - 0.22, yf(k) + 0.16, 0.24, 0.27, cl(acc, 0.55), 1 | 16 | 32);
    for (let k = 1; k < n; k++) { const y = yf(k); yield; for (const [a, z] of [[0, s0], [s1, L]]) { if (z - a < 0.6) continue; wall(a, z, y + 0.72, y + 2.42, sec, 'wall', 0.008); box('wall', a, z, y + 2.42, y + 2.54, 0, 0.42, look.trim, 1 | 4 | 8 | 16 | 32); box('wall', a, z, y + 0.62, y + 0.72, 0, 0.12, look.trim, 1 | 16 | 32, near); const m = Math.max(1, Math.round((z - a) / bw)), w = (z - a) / m; for (let q = 0; q < m; q++) plainWindow(F, a + (q + 0.5) * w, Math.min(1.05, w * 0.36), y, lit(), 'none'); } }
  } else if (T === 'tower') {
    // a campus: tinted glass held by metal panels, as one curtain with fins, as ribbons under louvres or in deep frames two floors high
    const v = S0(id + 51), g0 = [[0.36, 0.55, 0.86], [0.42, 0.6, 0.68], [0.3, 0.42, 0.6], [0.36, 0.56, 0.62]][Math.floor(S0(id + 52) * 4)], tint = [g0[0], g0[1], Math.max(g0[2], g0[0] * 1.3)], glass = (x0: number, x1: number, y0: number, y1: number, z: number) => hole(F, x0, x1, y0, y1, z, WIN.glass, R() < 0.3, tint), dark = cl(sec, 0.45), q0 = F.door ?? 0, s0 = Math.max(0, q0) * bw, s1 = s0 + bw;
    if (v < 0.42) {
      const e = L > 8 ? 0.9 : 0.3, m = Math.max(1, Math.round((L - 2 * e) / (bw * 2))), w = (L - 2 * e) / m; for (const x of [0, L - e]) box(look.sheet, x, x + e, G - 0.1, H + 1.5, 0, 0.5, acc, 1 | 4 | 8 | 16);
      for (let k = 1; k < n; k++) { const y = yf(k); yield; box('panel', e, L - e, y - 0.12, y + 0.36, 0, 0.25, dark, 1 | 16 | 32); for (let q = 0; q < m; q++) glass(e + q * w, e + (q + 1) * w, y + 0.36, y + FH - 0.12, 0.2); }
      const fin = Math.max(1, Math.round((L - 2 * e) / (bw * 0.5))); for (let i = 1; i < fin; i++) { const x = e + ((L - 2 * e) * i) / fin; box('panel', x - 0.035, x + 0.035, G + 0.15, H + 0.55, 0.2, i % 2 ? 0.42 : 0.62, i % 2 ? look.trim : acc, 1 | 4 | 8, i % 2 ? near : far); } box('panel', e, L - e, H - 0.12, H + 1.05, 0, 0.42, look.body, 1 | 16 | 32);
    } else if (v < 0.76) {
      wall(0, L, G, H, look.body, 'panel', 0.02); const has = bays > 1, a0 = has ? s0 : L, a1 = has ? s1 : L;
      if (has) { box(look.sheet, s0, s1, G - 0.1, H + 2, 0, 0.55, acc, 1 | 4 | 8 | 16); glass((s0 + s1) / 2 - bw * 0.24, (s0 + s1) / 2 + bw * 0.24, G + 0.5, H + 0.6, 0.56); for (let k = 2; k < n; k++) box('panel', (s0 + s1) / 2 - bw * 0.24, (s0 + s1) / 2 + bw * 0.24, yf(k) - 0.08, yf(k) + 0.08, 0.55, 0.59, cl(acc, 0.5), 1 | 16 | 32); }
      for (let k = 1; k < n; k++) { const y = yf(k); yield; for (const [x0, x1] of [[0.25, a0 - 0.2], [a1 + 0.2, L - 0.25]]) { if (x1 - x0 < 0.8) continue; const m = Math.max(1, Math.round((x1 - x0) / (bw * 2))), w = (x1 - x0) / m; for (let q = 0; q < m; q++) glass(x0 + q * w, x0 + (q + 1) * w, y + 0.8, y + 2.45, 0.05); box('panel', x0 - 0.1, x1 + 0.1, y + 0.68, y + 0.8, 0, 0.22, look.trim, 1 | 4 | 8 | 16 | 32); box('panel', x0 - 0.1, x1 + 0.1, y + 2.45, y + 2.57, 0, 0.6, look.trim, 61); for (const t of [0.16, 0.32]) near.steel.box(o, r, f, x0, x1, y + 2.45 - t, y + 2.48 - t, 0.52, 0.6, STEEL, 1, 1 | 16 | 32); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 2.6))) near.steel.box(o, r, f, x - 0.015, x + 0.015, y + 2.05, y + 2.47, 0.05, 0.58, STEEL, 1, 1 | 4 | 8 | 32); if (S0(id * 5 + k) < 0.5) wall(x0, x1, y - 0.1, y + 0.68, sec, 'panel', 0.03); } }
      box('panel', 0, L, H - 0.1, H + 0.95, 0, 0.3, look.body, 1 | 4 | 8 | 16 | 32);
    } else {
      const m = Math.max(1, Math.round(bays / 2)), w = L / m, D = 0.6; for (let k = 1; k < n; k++) { const y = yf(k); yield; for (let q = 0; q < bays; q++) { const x = q * bw, u = S0(id * 3 + q * 7 + k * 13); if (u < 0.2) { wall(x, x + bw, y, y + FH, u < 0.1 ? acc : sec, 'panel', 0.03); plainWindow(F, x + bw / 2, Math.min(0.9, bw * 0.3), y, R() < 0.3, 'none', false); } else glass(x + 0.03, x + bw - 0.03, y + 0.3, y + FH - 0.1, 0.05); } box('panel', 0, L, y - 0.1, y + 0.3, 0, 0.1, dark, 1 | 16 | 32); }
      for (let q = 0; q <= m; q++) { const x = Math.min(L - 0.36, Math.max(0, q * w - 0.18)); box('panel', x, x + 0.36, G - 0.1, H + 0.7, 0, D, look.trim, 1 | 4 | 8 | 16); } for (let k = 1; k <= n; k += 2) box('panel', 0, L, Math.min(yf(k), H) - 0.2, Math.min(yf(k), H) + 0.2, 0, D, look.trim, 1 | 4 | 8 | 16 | 32); box('panel', 0, L, H + 0.35, H + 0.75, 0, D, look.trim, 1 | 4 | 8 | 16 | 32);
    }
  } else if (T === 'balcony') {
    for (let k = 1; k < n; k++) { const y = yf(k); yield; for (let q = 0; q < bays; q++) { const x = q * bw, c = (q + k * (S0(id + 41) < 0.5 ? 1 : 0)) % 2 ? acc : sec; if (bays > 3 && q === bays - 1) plainWindow(F, x + bw / 2, W, y, lit(), 'slab'); else balcony(F, x + 0.12, x + bw - 0.12, y, 1.05, sty, c, lit()); } }
    for (let q = 0; q <= bays; q++) { const x = Math.min(L - 0.24, Math.max(0, q * bw - 0.12)); box('wall', x, x + 0.24, G, H + 0.9, 0, q % 2 ? 0.2 : 0.34, q % 2 ? look.trim : sec, 1 | 4 | 8 | 16); }
  } else if (T === 'grid') {
    const D = 0.55; for (let q = 0; q <= bays; q++) { const x = Math.min(L - 0.2, Math.max(0, q * bw - 0.1)); box('wall', x, x + 0.2, G, H + 0.4, 0, D, look.trim, 1 | 4 | 8); } for (let k = 1; k <= n; k++) { const y = yf(k); yield; box('wall', 0, L, y - 0.1, y + 0.1, 0, D, look.trim, 1 | 4 | 8 | 16 | 32); }
    for (let k = 1; k < n; k++) { const y = yf(k); yield; for (let q = 0; q < bays; q++) { const x = q * bw, m = x + bw / 2, u = S0(id * 3 + q * 7 + k * 13); if (u < 0.3) { wall(x + 0.1, x + bw - 0.1, y + 0.1, y + FH - 0.1, acc, look.sheet, 0.01); plainWindow(F, m, W, y, lit(), 'none'); } else if (u < 0.62) { hole(F, x + 0.22, x + bw - 0.22, y + 0.12, y + FH - 0.35, 0.02, WIN.glass, lit()); railing(F, x + 0.1, x + bw - 0.1, y + 0.1, D - 0.02, sty > 1 ? 0 : sty, sec, false); } else plainWindow(F, m, Math.min(1, bw * 0.34), y, lit(), 'none'); } }
  } else if (T === 'gallery') {
    const D = 1.25; for (let k = 1; k < n; k++) { const y = yf(k); yield; box('wall', 0, L, y - 0.18, y + 0.02, 0, D, look.trim, 1 | 4 | 8 | 16 | 32); railing(F, 0.05, L - 0.05, y + 0.02, D - 0.02, [1, 4, 5, 2, 0, 5, 4][Math.floor(S0(id + 13) * 7)], sec); for (let q = 0; q < bays; q++) { const x = q * bw, m = x + bw / 2, on = lit(); hole(F, m - 1.08, m - 0.26, y + 0.04, y + 2.12, 0.02, WIN.door, on && R() < 0.5); hole(F, m + 0.02, m + 1.1, y + 0.95, y + 2.12, 0.02, room(F), on); const t = b.kind === 'coaching' ? 1 : R(); if (t < 0.35) laundry(F, x + 0.25, x + bw - 0.25, y + 1.8, D - 0.22); else if (t < 0.5) ac(F, m + 0.2, y + 2.2 - 0.05); else if (t < 0.62) near.flat.box(o, r, f, m + 0.1, m + 0.75, y + 0.02, y + 0.7, 0.05, 0.5, hex('#c9ccc6')); if (t < 1 && R() < 0.12) net(F, x + 0.1, x + bw - 0.1, y + 1.05, y + FH - 0.2, D - 0.05); } }
    box('wall', 0, L, H - 0.18, H + 0.04, 0, D + 0.12, look.trim, 1 | 4 | 8 | 16 | 32); for (let q = 0; q <= bays; q++) { const x = Math.min(L - 0.28, Math.max(0, q * bw - 0.14)); box('wall', x, x + 0.28, G, H, D - 0.3, D + 0.01, look.body, 1 | 2 | 4 | 8); }
  } else if (T === 'rows') {
    // vertical bands of the second colour, a room behind every window and its AC below
    const g = S0(id + 23) < 0.5, sh = S0(id + 29) < 0.55 ? 'slab' : 'box'; for (let q = 0; q < bays; q++) if (g ? q % 2 === 0 : true) { const x = q * bw + (g ? 0.1 : bw * 0.12), z = (q + 1) * bw - (g ? 0.1 : bw * 0.12); wall(x, z, G + 0.2, H, sec, 'wall', 0.006); for (const e of [x, z]) box('wall', e - 0.05, e + 0.05, G + 0.2, H + 0.02, 0, 0.09, look.trim, 1 | 4 | 8, near); }
    for (let k = 1; k < n; k++) { const y = yf(k); yield; box('wall', 0, L, y - 0.1, y + 0.06, 0, 0.07, look.trim, 1 | 16 | 32, near); for (let q = 0; q < bays; q++) { const m = (q + 0.5) * bw; if (bays > 2 && q === (id >> 2) % bays) balcony(F, m - bw * 0.42, m + bw * 0.42, y, 0.95, sty, acc, lit()); else plainWindow(F, m, Math.min(0.9, bw * 0.31), y, lit(), sh); } }
  } else {
    // family house: one open terrace per floor, tiles or stone on the front, sun shades
    const sideB = S0(id + 7) < 0.5, m0 = bays > 1 ? (sideB ? 0 : 1) : 0, clad = S0(id + 19) < 0.4; if (clad) wall(sideB ? 0 : L * 0.55, sideB ? L * 0.45 : L, G, H, acc.map((v) => v * 0.5 + 0.3), S0(id + 20) < 0.5 ? 'stone' : 'brick', 0.006);
    for (let k = 1; k < n; k++) { const y = yf(k); yield; for (let q = 0; q < bays; q++) { const x = q * bw, m = x + bw / 2; if (bays === 1 || q % 2 === m0) balcony(F, x + 0.1, x + bw - 0.1, y, 1.0, [4, 5, 1, 2, 0, 5, 3][Math.floor(S0(id + 13) * 7)], S0(id + 2) < 0.5 ? sec : look.trim, lit()); else plainWindow(F, m, W, y, lit(), 'slab'); } box('wall', 0, L, y - 0.12, y + 0.02, 0, 0.1, look.trim, 1 | 16 | 32, near); }
    box('wall', -0.05, L + 0.05, H - 0.1, H + 0.04, 0, 0.55, look.trim, 1 | 4 | 8 | 16 | 32);
  }
  void first; void DARK;
}
