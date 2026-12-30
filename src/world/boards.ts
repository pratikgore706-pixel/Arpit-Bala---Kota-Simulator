import * as THREE from 'three';
import { hex, rng } from './geo';
import { G } from '../gfx/shared';
import type { Steps } from '../gfx/slices';
import { BOX, boardMat, FB, FLEX, FO, FP, FH, LETTERS, NEON, PAINTED, paintMask, PANEL, SignBuf, WISH } from '../gfx/board';
import { tex } from './atlas';
import { areaAt } from './names';

/** Boards with the real names of hostels, messes, shops and temples. Every city square paints its own, so only names close to the player take memory. */
export type Board = { key: string; a: string; b: string; bg: string; ink: string; st: number; /** width to height */ ar?: number };
const PAL: [string, string, number][] = [['#0d3b8c', '#ffffff', FLEX], ['#8f1414', '#ffd95a', FLEX], ['#1b5e20', '#ffffff', FLEX], ['#fff6e0', '#a01818', PAINTED], ['#f4f2ec', '#b3161b', BOX], ['#c2410c', '#ffffff', FLEX], ['#05595b', '#ffffff', FLEX], ['#15171c', '#ffcf5a', NEON], ['#ffffff', '#0d3b8c', BOX], ['#9d174d', '#ffffff', FLEX], ['#f7c600', '#7a0f0f', PAINTED], ['#101a33', '#8fd3ff', NEON], ['#b71c1c', '#ffffff', BOX], ['#ffd21f', '#151515', BOX], ['#24262b', '#f1ede2', PANEL], ['#eceae4', '#1d3557', PANEL]];
const KIND: Record<string, string> = { hotel: 'HOTEL', food: 'RESTAURANT', cafe: 'CAFE', mess: 'MESS & TIFFIN', kachori: 'KACHORI & NAMKEEN', kirana: 'GENERAL STORE', cloth: 'SHOWROOM', mobile: 'MOBILES & MORE', books: 'BOOKS & STATIONERY', xerox: 'STATIONERY · XEROX', salon: 'SALON', medical: 'MEDICAL STORE', hospital: 'HOSPITAL', gym: 'GYM', school: 'SCHOOL & COLLEGE', coach: 'JEE · NEET · Foundation', coaching: 'XI · XII · JEE · NEET', shop: '', bank: '' };
/** Boards whose real colours are known. */
const KNOWN: Record<string, [string, string, number]> = { 'Ninja Hostel': ['#4b382d', '#eef0f2', PANEL], 'ONE MORE SCOOP': ['#d81e5b', '#ffffff', BOX], 'One More Scoop': ['#d81e5b', '#ffffff', BOX], 'Country Inn & Suites by Radisson': ['#5b1d2a', '#ffffff', PANEL], 'Hotel Hallmark': ['#a83224', '#ffffff', PANEL] };
/** Chains keep the colours of their own boards. */
const CHAIN: [RegExp, string, string, number][] = [[/^HDFC/, '#004b8d', '#ffffff', BOX], [/^Axis Bank/, '#97144d', '#ffffff', BOX], [/^ICICI/, '#e8641b', '#ffffff', BOX], [/^State Bank/, '#1f4e9e', '#ffffff', BOX], [/^Punjab National/, '#9c0b3a', '#fbbc09', BOX], [/^Bank of Baroda/, '#ea5a1f', '#ffffff', BOX], [/^IndusInd/, '#98272a', '#ffffff', BOX], [/^McDonald/, '#c8102e', '#ffc72c', BOX], [/^Domino/, '#006491', '#ffffff', BOX], [/^Burger King/, '#d62300', '#f5ebdc', BOX], [/^Burger Singh/, '#f4b41a', '#1d1d1b', BOX], [/^Subway/, '#00802f', '#ffc600', BOX], [/^Pizza Hut/, '#d5202c', '#ffffff', BOX], [/^Caf. Coffee Day/, '#b40a2f', '#ffffff', BOX], [/^Baskin/, '#f7f4f2', '#e5007d', BOX], [/^Naturals/, '#f3f0e2', '#b31f24', BOX], [/^Levi/, '#c41230', '#ffffff', BOX], [/^Jockey/, '#f4f4f2', '#1a2b5f', BOX], [/^Apollo Pharmacy/, '#007c9d', '#ffffff', BOX], [/^Croma/, '#f2f4f4', '#00a398', BOX], [/^(The )?Raymond/, '#7d1a22', '#ffffff', PANEL], [/^(Adidas|PUMA|NIKE|Motorola|Blackberrys)/, '#141414', '#ffffff', BOX], [/^Samsung/, '#1428a0', '#ffffff', BOX], [/^Lenovo/, '#d32419', '#ffffff', BOX], [/^HP World/, '#0084bd', '#ffffff', BOX], [/^Woodland/, '#3b2b1f', '#f2e6cf', PANEL], [/^Monte Carlo/, '#8e1b2e', '#ffffff', PANEL], [/^Zolo/, '#f4f5fb', '#3b3fb6', BOX], [/^HelloWorld/, '#e8582c', '#ffffff', BOX], [/^Being Home/, '#ec7a1c', '#ffffff', BOX], [/^Amul/, '#d5121e', '#ffffff', BOX], [/Pharmacy|Medic(al|ose|os)/, '#0f7a3d', '#ffffff', BOX]];
export const BOARD = 1000;
export type Style = { bg: string; ink: string; st: number };
export class NameBuf extends SignBuf {
  boards: Board[] = []; private rows = 1;
  /** Registers a name and returns its sign number (1000 and up). A name may carry its own second line after "|". `style` is used unless the real board is known. */
  put(kind: string, name: string, id: number, x: number, z: number, o: { ar?: number; style?: Style; letters?: boolean } = {}) {
    const ar = Math.round((o.ar ?? 4) * 10) / 10, key = name + kind + (o.letters ? 'L' : ar), at = this.boards.findIndex((q) => q.key === key); if (at >= 0) return BOARD + at; const [a, own] = name.split('|'), chain = CHAIN.find((q) => q[0].test(a)), k = KNOWN[a] ?? (chain && [chain[1], chain[2], chain[3]] as [string, string, number]), p = k ? { bg: k[0], ink: k[1], st: k[2] } : o.style ?? (([bg, ink, st]) => ({ bg, ink, st }))(PAL[Math.floor(rng(id * 13 + name.length)() * PAL.length)]), area = areaAt(x, z)?.[0] ?? 'Kota', w = kind === 'hostel' ? (/girl/i.test(a) ? 'GIRLS HOSTEL' : /boy/i.test(a) ? 'BOYS HOSTEL' : 'HOSTEL & PG') : kind === 'books' && /librar|kitab|space/i.test(a) ? 'LIBRARY' : KIND[kind];
    this.boards.push({ key, a: kind === 'hostel' || kind === 'hotel' ? a.toUpperCase() : a, b: own ?? (w ? `${w} · ${area}` : `${area}, Kota`), bg: p.bg, ink: p.ink, st: o.letters ? LETTERS : p.st, ar }); return BOARD + this.boards.length - 1;
  }
  /** The main colour of a board, for the stripes and doors that go with it. */
  colour(s: number) { const o = this.boards[s - BOARD], a = hex(o.bg), b = hex(o.ink), sat = (c: number[]) => Math.max(...c) - Math.min(...c); return sat(a) >= sat(b) ? a : b; }
  add2(o: Board) { this.boards.push(o); return BOARD + this.boards.length - 1; }
  /** Corners of a board on the sheet. The height is only known at the end, so v counts rows downwards until `mesh`. */
  uv(s: number) { const i = s - BOARD, c = i % 2, r = i >> 1; return [c / 2 + 0.001, -(r + 0.992), (c + 1) / 2 - 0.001, -(r + 0.008)]; }
  look(u: number, v: number) { const o = this.boards[Math.min(this.boards.length - 1, (u > 0.5 ? 1 : 0) + 2 * Math.floor((1 - v) * this.rows))]; return { bg: o.st === WISH ? [1, 1, 1] : hex(o.bg), ink: o.st === WISH ? [0, 0, 0] : hex(o.ink), st: o.st, lit: o.st === NEON ? 1.2 : o.st === PAINTED ? 0.5 : o.st === LETTERS ? 1.1 : 0.95 }; }
  /** All boards on one picture, two with each step, because the letters take a slow phone a while. `k` is 1 for its full size. */
  private *paint(k: number): Generator<void, THREE.Texture> {
    const c = document.createElement('canvas'); if (G.small) k /= 2; c.width = 1024 * k; c.height = 128 * this.rows * k; const g = c.getContext('2d')!; g.scale(k, k);
    for (const [i, o] of this.boards.entries()) { if (i && i % 2 === 0) yield; g.save(); g.translate((i % 2) * 512, (i >> 1) * 128); if (o.st === WISH) wishes(g, i + this.boards.length); else paintMask(g, 512, 128, o.a, o.b, o.st, o.a.length + i, o.ar ?? 4); g.restore(); }
    return tex(c, false);
  }
  /** Far away no name can be read, and a picture of half the size looks the same. `userData.near` paints the one or the other. When it is given up half way, the old one stays. */
  *mesh(near: boolean): Generator<void, THREE.Mesh> {
    const rows = (this.rows = Math.ceil(this.boards.length / 2)); for (let i = 1; i < this.u.length; i += 2) this.u[i] = 1 + this.u[i] / rows;
    const m = boardMat(yield* this.paint(near ? 1 : 0.5), 1024) as THREE.MeshStandardMaterial, o = new THREE.Mesh(this.geo(), m); let was = near, want = near; const paint = (k: number) => this.paint(k);
    o.userData.near = function* (on: boolean): Steps { want = on; if (on === was) return; const t = yield* paint(on ? 1 : 0.5); if (want !== on) return; was = on; m.map!.dispose(); m.map = t; }; o.userData.free = () => { m.map!.dispose(); m.dispose(); }; return o;
  }
}
/** The wall where students write what they are praying for, in three pens. */
function wishes(g: CanvasRenderingContext2D, s: number) {
  const R = rng(s), W = ['AIR 100 please', 'NEET 680+', 'IIT Bombay CSE', 'Hey Kanha, bas ek baar', 'AIIMS Delhi 🙏', 'Papa ko garv ho', 'राधे राधे', 'Selection pakka', 'Physics clear ho jaye', 'हे कृष्ण', 'Mummy khush rahe', 'JEE Adv 2027', 'Rank under 1000', 'Thank you Bhagwan ji', 'Organic yaad rahe', 'जय श्री राधे', 'Rohit weds IIT', 'Neend kam, rank zyada']; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.beginPath(); g.rect(0, 0, 512, 128); g.clip();
  for (let i = 0; i < 62; i++) { g.save(); g.translate(R() * 500, 8 + R() * 118); g.rotate((R() - 0.5) * 0.35); g.fillStyle = ['#f00', '#0f0', '#f00', '#00f'][Math.floor(R() * 4)]; g.font = `700 ${9 + R() * 9}px ${FH}`; g.fillText(W[Math.floor(R() * W.length)], 0, 0); g.restore(); }
}
void FB; void FO; void FP;
