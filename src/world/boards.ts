import * as THREE from 'three';
import { Buf, rng } from './geo';
import { G, lit } from '../gfx/shared';
import { paintBoard, tex, FONT } from './atlas';
import { areaAt } from './names';

/** Boards with the real names of hostels, messes, shops and temples. Every city square paints its own, so only names close to the player take memory. */
export type Board = { key: string; a: string; b: string; bg: string; ink: string; st: number };
const PAL: [string, string, number][] = [['#0d3b8c', '#ffffff', 0], ['#7c1212', '#ffd95a', 0], ['#1b5e20', '#ffffff', 0], ['#fff6e0', '#a01818', 1], ['#4a148c', '#ffe082', 0], ['#c2410c', '#ffffff', 0], ['#05595b', '#ffffff', 0], ['#15171c', '#ffcf5a', 2], ['#ffffff', '#0d3b8c', 1], ['#9d174d', '#ffffff', 0], ['#f7c600', '#7a0f0f', 1], ['#101a33', '#8fd3ff', 2]];
const KIND: Record<string, string> = { hotel: 'HOTEL', food: 'RESTAURANT', cafe: 'CAFE', mess: 'MESS & TIFFIN', kachori: 'KACHORI & NAMKEEN', kirana: 'GENERAL STORE', cloth: 'SHOWROOM', mobile: 'MOBILES & MORE', books: 'BOOKS & STATIONERY', salon: 'SALON', medical: 'MEDICAL STORE', hospital: 'HOSPITAL', gym: 'GYM', school: 'SCHOOL & COLLEGE', coach: 'JEE · NEET · Foundation' };
/** Boards whose real colours are known. */
const KNOWN: Record<string, [string, string, number]> = { 'Ninja Hostel': ['#6f5545', '#e3e8ee', 0], 'ONE MORE SCOOP': ['#d81e5b', '#ffffff', 0], 'One More Scoop': ['#d81e5b', '#ffffff', 0], 'Country Inn & Suites by Radisson': ['#5b1d2a', '#ffffff', 0], 'Hotel Hallmark': ['#a83224', '#ffffff', 0] };
export const BOARD = 1000;
export class NameBuf extends Buf {
  boards: Board[] = [];
  /** Registers a name and returns its sign number (1000 and up). A name may carry its own second line after "|". */
  put(kind: string, name: string, id: number, x: number, z: number) {
    const at = this.boards.findIndex((o) => o.key === name + kind); if (at >= 0) return BOARD + at; const [a, own] = name.split('|'), p = KNOWN[a] ?? PAL[Math.floor(rng(id * 13 + name.length)() * PAL.length)], area = areaAt(x, z)?.[0] ?? 'Kota', w = kind === 'hostel' ? (/girl/i.test(a) ? 'GIRLS HOSTEL' : /boy/i.test(a) ? 'BOYS HOSTEL' : 'HOSTEL & PG') : kind === 'books' && /librar|kitab|space/i.test(a) ? 'LIBRARY' : KIND[kind];
    this.boards.push({ key: name + kind, a: kind === 'hostel' || kind === 'hotel' ? a.toUpperCase() : a, b: own ?? (w ? `${w} · ${area}` : `${area}, Kota`), bg: p[0], ink: p[1], st: p[2] }); return BOARD + this.boards.length - 1;
  }
  add2(o: Board) { this.boards.push(o); return BOARD + this.boards.length - 1; }
  /** Corners of a board on the sheet. The height is only known at the end, so v counts rows downwards until `mesh`. */
  uv(s: number) { const i = s - BOARD, c = i % 2, r = i >> 1; return [c / 2 + 0.001, -(r + 0.992), (c + 1) / 2 - 0.001, -(r + 0.008)]; }
  mesh() {
    const rows = Math.ceil(this.boards.length / 2), k = G.small ? 0.5 : 1, c = document.createElement('canvas'); c.width = 1024 * k; c.height = 128 * rows * k; const g = c.getContext('2d')!; g.scale(k, k);
    this.boards.forEach((o, i) => { g.save(); g.translate((i % 2) * 512, (i >> 1) * 128); if (o.st === 3) wishes(g, i + this.boards.length); else paintBoard(g, 512, 128, o.a, o.b, o.bg, o.ink, o.st, i); g.restore(); });
    for (let i = 1; i < this.u.length; i += 2) this.u[i] = 1 + this.u[i] / rows;
    const t = tex(c), m = lit(new THREE.MeshStandardMaterial({ vertexColors: true, map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.62, roughness: 0.55 }), { windows: true }), o = new THREE.Mesh(this.geo(), m); o.userData.free = () => { t.dispose(); m.dispose(); }; return o;
  }
}
/** The wall where students write what they are praying for. */
function wishes(g: CanvasRenderingContext2D, s: number) {
  const R = rng(s), W = ['AIR 100 please', 'NEET 680+', 'IIT Bombay CSE', 'Hey Kanha, bas ek baar', 'AIIMS Delhi 🙏', 'Papa ko garv ho', 'राधे राधे', 'Selection pakka', 'Physics clear ho jaye', 'हे कृष्ण', 'Mummy khush rahe', 'JEE Adv 2027', 'Rank under 1000', 'Thank you Bhagwan ji', 'Organic yaad rahe', 'जय श्री राधे', 'Rohit weds IIT', 'Neend kam, rank zyada']; g.fillStyle = '#f1ece0'; g.fillRect(0, 0, 512, 128); g.beginPath(); g.rect(0, 0, 512, 128); g.clip();
  for (let i = 0; i < 62; i++) { g.save(); g.translate(R() * 500, 8 + R() * 118); g.rotate((R() - 0.5) * 0.35); g.fillStyle = ['#1d3a8a', '#a01818', '#111', '#14532d', '#5b21b6'][Math.floor(R() * 5)]; g.font = `700 ${9 + R() * 9}px ${FONT}`; g.fillText(W[Math.floor(R() * W.length)], 0, 0); g.restore(); }
}
