import * as THREE from 'three';
import { Buf, free, handOver, hex, rng } from './geo';
import { G, lit } from '../gfx/shared';
import { fixed, own, still } from '../gfx/beam';
import type { Steps } from '../gfx/slices';
import { stage } from '../gfx/arena';
import { absorb } from '../gfx/settle';
import { waterMat } from '../gfx/water';
import type { City, Plant } from './city';
import * as K from './kit';
import * as M from './mahal';
import { GHATS } from './ghats';
import { barrage, bridge } from './crossings';
import { statue } from './statues';

/** One stretch of the riverfront: what stands there, side (1 = city bank, -1 = Kunhadi bank), from and to along x, and where the top step runs. */
export type Stretch = { kind: string; side: 1 | -1; a: number; b: number; q: number };
type Data = { level: number; upper: number; barrage: number; bridge: number[][]; sec: [string, 1 | -1, number, number, number][]; fields: [number, number[]][] };
/** Every ghat goes down the same way: ten steps, a lower walk, eleven more steps and a landing just above the water. */
export const RUN = 16.5, DECK = 10.4;
export const profile = (d: number) => (d >= 0 ? 0.06 : d > -5 ? 0.06 + d * 0.4 : d > -9 ? -1.94 : d > -14.5 ? -1.94 + (d + 9) * 0.4 : -4.14);
const T = M.TONE, R1: [number, number] = [1, 0], F1: [number, number] = [0, 1];

const BEAD = new THREE.IcosahedronGeometry(1, 1), BEAD0 = new THREE.OctahedronGeometry(1.1);
const TOPS: { x: number; z: number; r: number; h: number; w: number }[] = []; /** raised floors and stairs: height h0 along z0, h1 along z1 */ const FLOORS: { x0: number; x1: number; z0: number; z1: number; h0: number; h1: number }[] = [];
/** What a ghat gets to build with. x runs along the bank, z away from the water, both from the left end of the top step. */
export class Site {
  p = M.parts(); marble: { name: string; m: THREE.Matrix4; col: number[]; metal?: boolean }[] = []; extra: THREE.Object3D[] = []; L: number; jets: [number, number, number, number][] = [];
  constructor(public city: City, public s: Stretch, /** close by, so every detail is built */ public fine: boolean, /** first time: walls, lamps, plants and parked vehicles are handed to the city */ private reg: boolean) { this.L = s.b - s.a; }
  world(x: number, z: number): [number, number] { const s = this.s; return s.side > 0 ? [s.a + x, s.q + z] : [s.b - x, s.q - z]; }
  turn(ry: number) { return this.s.side > 0 ? ry : ry + Math.PI; }
  solid(x0: number, z0: number, x1: number, z1: number, h = 6) { if (!this.reg) return; const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => this.world(q[0], q[1])); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.city.addThin(a[0], a[1], b[0], b[1], 0, h); } }
  /** `edge`: the rim of a raised floor. It stops whoever comes from below, but one can step off it. */
  wall(x0: number, z0: number, x1: number, z1: number, h = 1.1, edge = false) { if (!this.reg) return; const a = this.world(x0, z0), b = this.world(x1, z1); this.city.addThin(a[0], a[1], b[0], b[1], 0, h, edge); }
  /** A round platform to stand on, with steps `w` wide all round. */
  top(x: number, z: number, r: number, h: number, w: number) { if (this.reg) { const q = this.world(x, z); TOPS.push({ x: q[0], z: q[1], r, h, w }); } }
  /** A raised floor, or stairs that go from height h0 at z0 to h1 at z1. */
  floor(x0: number, x1: number, z0: number, z1: number, h0: number, h1 = h0) { if (this.reg) { const a = this.world(x0, z0), b = this.world(x1, z1); FLOORS.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: a[1], z1: b[1], h0, h1 }); } }
  round(x: number, z: number, r: number) { if (this.reg) this.city.addCircle(...this.world(x, z), r); }
  lamp(x: number, y: number, z: number, c = [1, 0.66, 0.32], power = 2.2, radius = 15) { if (this.reg) { const w = this.world(x, z); this.city.addLamp(w[0], y, w[1], c, power, radius); } }
  plant(k: Plant, x: number, z: number, s = 1, y = 0) { if (this.reg) this.city.plant(k, ...this.world(x, z), s, y); }
  prop(type: string, x: number, z: number, ry: number, col?: string, y = 0.12) { if (this.reg) { const w = this.world(x, z); this.city.addProp({ type, x: w[0], y, z: w[1], ry: this.turn(ry), col }); } }
  glow(x: number, y: number, z: number, r: number, c: number[]) { this.p.glow.add(this.fine && r > 0.14 ? BEAD : BEAD0, K.M4(x, y, z, 0, 0, 0, r), c); }
  /** Thin line of light under an eave. */
  strip(x0: number, z0: number, x1: number, z1: number, y: number, c = [1, 0.62, 0.24]) { const L = Math.hypot(x1 - x0, z1 - z0), r = [(x1 - x0) / L, (z1 - z0) / L]; this.p.glow.box([x0, y, z0], r, [-r[1], r[0]], 0, L, 0, 0.07, -0.035, 0.035, c, 1, 15); }
  statue(name: string, x: number, y: number, z: number, s: number, ry = 0, col = T.white, metal = false) { this.marble.push({ name, m: K.M4(x, y, z, 0, ry, 0, s), col, metal }); }
  board(lines: [string, string, string][], w: number, h: number, bg: string, x: number, y: number, z: number, ry = 0, glow = 0.9) { if (!this.fine && w < 6) return; const o = K.board(lines, w, h, bg, glow, !this.fine); o.position.set(x, y, z); o.rotation.y = ry; this.extra.push(o); }
  /** Stone bench. */
  bench(x: number, z: number, ry: number, y = 0.06) { if (this.fine) { const [r, f] = K.dir(ry), b = this.p.stone; b.box([x, y, z], r, f, -0.95, 0.95, 0.38, 0.5, -0.27, 0.27, T.cream, M.U, 63); for (const q of [-0.7, 0.7]) b.box([x, y, z], r, f, q - 0.12, q + 0.12, 0, 0.38, -0.22, 0.22, T.sand, M.U, 15); } this.round(x, z, 0.5); }
  /** Flower bed with a stone rim. */
  bed(x0: number, z0: number, x1: number, z1: number, k: Plant[], y = 0.06, dens = 0.55) { const b = this.p.stone, o = [0, y, 0]; if (this.fine) for (const [a, c, d, e] of [[x0, z0, x1, z0 + 0.18], [x0, z1 - 0.18, x1, z1], [x0, z0, x0 + 0.18, z1], [x1 - 0.18, z0, x1, z1]]) b.box(o, R1, F1, a, d, 0, 0.36, c, e, T.sand, M.U, 31); K.slab(this.p.dirt, x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15, y + 0.28, 2); if (this.reg) { let n = 0; const i = Math.min(0.62, (z1 - z0) * 0.5 - 0.02, (x1 - x0) * 0.5 - 0.02); for (let x = x0 + i; x < x1 - i + 0.1; x += dens) for (let z = z0 + i; z < z1 - i + 0.1; z += dens) this.plant(k[Math.floor(n++ * 0.37 + x) % k.length], x, z, 0.95, y + 0.28); this.solid(x0, z0, x1, z1, 0.5); } }
  /** Lights at the foot of a palace and lines of light under its eaves. */
  washed(x: number, z: number, w: number, d: number, y: number, fl: number, fh: number, out = 1.02) { for (let l = 1; l <= fl; l++) for (const e of [-1, 1]) this.strip(x - w / 2 - 0.8, z + e * (d / 2 + out), x + w / 2 + 0.8, z + e * (d / 2 + out), y + l * fh - 0.5); for (let i = 0; i < Math.round(w / 15); i++) for (const e of [-1, 1]) this.lamp(x - w / 2 + (i + 0.5) * (w / Math.round(w / 15)), 2.6, z + e * (d / 2 + 4), [1, 0.58, 0.26], 2.3, 15); }
  *palace(x: number, z: number, s: M.Plan): Generator<void, void> { yield* M.mahal(this.p, x, 0.06, z, s, this.fine); const fh = s.fh ?? 4.6, pl = s.plinth ?? 1.1; this.washed(x, z, s.w, s.d, pl + 0.06, s.fl, fh); this.solid(x - s.w / 2 - 1, z - s.d / 2 - 1, x + s.w / 2 + 1, z + s.d / 2 + 1, s.fl * fh + 2); if (s.towers) for (const a of [-1, 1]) for (const e of [-1, 1]) this.round(x + a * (s.w / 2 + 0.2), z + e * (s.d / 2 + 0.2), s.towers * 1.1); for (const e of [-1, 1]) { const w = Math.min(5, s.w * 0.1), n = Math.round(pl / 0.18), z0 = z + e * (s.d / 2 + 1); this.floor(x - w, x + w, z0, z0 + e * n * 0.34, pl, 0); for (let i = 0; i < n; i++) this.p.stone.box([x, 0.06, z], R1, F1, -w - i * 0.05, w + i * 0.05, 0, pl - (i * pl) / n, e > 0 ? s.d / 2 + 1 : -s.d / 2 - 1 - (i + 1) * 0.34, e > 0 ? s.d / 2 + 1 + (i + 1) * 0.34 : -s.d / 2 - 1, i % 2 ? T.cream : T.sand, M.U, 31); } }
}

let glowM: THREE.Material | null = null;
/** Lamps and lines of light: pale glass by day, bright at night. */
export function glowMat() { return (glowM ??= new THREE.ShaderMaterial({ vertexColors: true, uniforms: { night: G.night, fogCol: G.fogColor, fogDen: G.fogDensity }, vertexShader: `varying vec3 c; varying float d; void main(){
#ifdef USE_COLOR_ALPHA
 c=color.rgb*color.rgb*(color.a>.5?4.:1.);  // packed, see arena.ts
#else
 c=color;
#endif
 vec4 q=vec4(position,1.); 
#ifdef USE_INSTANCING
 q=instanceMatrix*q;
#endif
 vec4 p=viewMatrix*modelMatrix*q; d=length(p.xyz); gl_Position=projectionMatrix*p; }`, fragmentShader: `varying vec3 c; varying float d; uniform float night,fogDen; uniform vec3 fogCol; void main(){ vec3 k=mix(mix(vec3(.62,.60,.56),c,.25)*(fogCol*1.1+.1),c*5.,night); gl_FragColor=vec4(mix(k,fogCol,1.-exp(-d*fogDen)),1.); }` })); }
let SM: Record<string, THREE.Material> | null = null;
/** Cut sandstone, carved sandstone and polished marble. */
export function stoneMats(c: City) {
  if (SM) return SM; const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, ...o }), t = (n: string) => ({ map: c.tex(n), normalMap: c.tex(n + '_n', true, false) }), v = (k: number) => new THREE.Vector2(k, k), k = K.kitMats(c.mats); Object.assign(k.jali, { polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 });
  return (SM = { ...k, stone: lit(std({ ...t('ashlar'), normalScale: v(0.9) }), { grime: 0.5, flood: '1.5,.80,.33', pools: true, cut: 'sand' }), carve: lit(std({ ...t('carve'), normalScale: v(1.1), side: THREE.DoubleSide }), { grime: 0.35, flood: '1.7,.95,.42', pools: true }), marble: lit(std({ map: c.tex('ashlar'), roughness: 0.3 }), { grime: 0.12, flood: '1.0,.90,.80', pools: true, cut: 'marble' }), statue: lit(std({ map: c.tex('ashlar'), roughness: 0.34 }), { grime: 0.12, flood: '.95,.93,1.0', cut: 'marble' }), bronze: lit(std({ roughness: 0.38, metalness: 0.75 }), { grime: 0.2, flood: '1.2,.8,.4' }), kota: lit(std({ ...t('kota'), roughness: 0.6 }), { grime: 0.3 }), prop: c.mats.prop, glow: glowMat(), leaf: c.mats.weed });
}
const DARK = new Set(['walk', 'lawn', 'road', 'dirt', 'kota', 'glow', 'warm', 'jali']);

/** The Chambal between Kota Barrage and the highway bridge, with the ghats on both banks. */
export class River {
  fields: [number, number[]][]; sec: Stretch[]; g = fixed(new THREE.Group()); /** not built or not on the graphics card yet, see `Prep` */ later = true; private far: THREE.Group[] = []; private near: (THREE.Group | null)[] = []; private wait = 0; private job: { i: number; g: THREE.Group; it: Generator<void, void> } | null = null; private boats: { o: THREE.Object3D; s: number; v: number; ph: number }[] = [];
  constructor(private c: City, private d: Data) {
    this.fields = d.fields; this.sec = d.sec.map(([kind, side, a, b, q]) => ({ kind, side, a, b, q }));
  }
  /** Builds all of it. */
  *raise(): Steps {
    const { c, d } = this; c.root.add(this.g); const plane = (x0: number, x1: number, y: number, flow: [number, number]) => { const z0 = -2000, z1 = -1620, g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, waterMat('#1b3a2e', flow, 0.6)); o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); this.g.add(fixed(o)); };
    plane(d.barrage + 8.1, 1440, d.level, [0.55, 0.04]); plane(-2016, d.barrage + 8.1, d.upper, [0.12, 0]);
    for (const s of this.sec) { const o = new THREE.Group(); yield* this.stretch(s, false, true, o); this.far.push(o); this.near.push(null); this.g.add(o); yield; } this.posts(); yield; this.g.add(barrage(c, d.barrage, d.upper, d.level)); yield; this.g.add(bridge(c, d.bridge, d.level)); yield; this.fleet();
  }
  /** Its outline for the map: the south bank from left to right, then the north bank back. */
  outline(): [number, number][] { const S: [number, number][] = [], N: [number, number][] = [], ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }; for (let x = -2016; x <= 1440; x += 24) { let a: number, b: number; const l = this.sec.find((s) => s.side > 0 && x >= s.a && x < s.b), r = this.sec.find((s) => s.side < 0 && x >= s.a && x < s.b); if (l && r) { a = l.q - 14; b = r.q + 14; } else if (x < -960) { const t = x > -1012 ? 0 : 1; a = -1716 + 6 * Math.sin(x / 70) * t + (x < -1100 ? 9 * Math.sin(x / 170) : 0) - 9; b = -1906 - 7 * Math.sin(x / 90) * t + 9; } else { const t = Math.min(1, (x - 272) / 60); a = -1716 + 8 * Math.sin((x - 300) / 90) * t - 60 * ease((x - 700) / 700) - 8; b = -1906 - 8 * Math.sin((x - 280) / 80) * t - 60 * ease((x - 700) / 700) + 8; } S.push([x, a]); N.push([x, b]); } return [...S, ...N.reverse()]; }
  /** Height of the paved bank and its steps, or null anywhere else. */
  quay(x: number, z: number): number | null { if (z > -1632 || z < -1962 || x < this.sec[0].a || x > 272) return null; for (const s of this.sec) if (x >= s.a && x < s.b) { const d = s.side * (z - s.q); if (d <= 57 && d > -RUN) { let h = d <= 18 ? profile(d) - 0.06 : 0; /* round platforms */ if (d > 0) for (const t of TOPS) { const e = Math.hypot(x - t.x, z - t.z); if (e < t.r + t.w) h = Math.max(h, e < t.r ? t.h : t.h * (1 - (e - t.r) / t.w)); } if (d > 0) for (const t of FLOORS) if (x > t.x0 && x < t.x1) { const u = (z - t.z0) / (t.z1 - t.z0); if (u >= 0 && u <= 1) h = Math.max(h, t.h0 + (t.h1 - t.h0) * u); } return d <= 18 || h > 0 ? h : null; } } return null; }
  /** The paving and the steps as boxes for the physics: middle, half sizes and tilt. */
  slabs() { const o: { x: number; y: number; z: number; l: number; w: number; a: number }[] = []; for (const s of this.sec) for (const [d0, d1] of [[0, 18], [-5, 0], [-9, -5], [-14.5, -9], [-18, -14.5]]) { const p = [s.q + s.side * d0, profile(Math.max(d0, -16))], q = [s.q + s.side * d1, d1 === 0 ? 0.06 : profile(d1)], [u, v] = p[0] < q[0] ? [p, q] : [q, p], dz = v[0] - u[0], dy = v[1] - u[1], a = Math.atan2(-dy, dz); o.push({ x: (s.a + s.b) / 2, y: (u[1] + v[1]) / 2 - 0.25 * Math.cos(a), z: (u[0] + v[0]) / 2 - 0.25 * Math.sin(a), l: (s.b - s.a) / 2, w: Math.hypot(dz, dy) / 2, a }); } return o; }
  get tops() { return TOPS; }
  private sway = 0; private bells: THREE.Object3D[] = [];
  /** Sets the great bell swinging. */
  ring() { this.sway = 0.13; }
  /** Level of the water next to a point, close enough to need its mirror picture. */
  pool(x: number, z: number) { return z > -2000 && z < -1615 && x < 420 && x > -1500 ? (x > this.d.barrage ? this.d.level : this.d.upper) : null; }
  /** The boats under way and the bells. */
  *moves() { for (const b of this.boats) yield b.o; yield* this.bells; }
  /** What stands still here, with the distance from which it is worth drawing. The great statue shows over the roofs of the town. */
  parts(): [THREE.Object3D, number][] { const moving = new Set<THREE.Object3D>(this.boats.map((b) => b.o)); return this.g.children.filter((o) => !moving.has(o) && (o as THREE.Mesh).geometry?.type !== 'PlaneGeometry').map((o) => { const k = this.sec[this.far.indexOf(o as THREE.Group)]?.kind; return [o, k === 'mata' ? 2600 : k === 'gate' ? 720 : k ? 520 : 800]; }); }
  /** Swaps the plain version of a stretch for the detailed one when somebody comes close. One stretch at a time, put together over several frames. */
  update(x: number, z: number, range: number, ms = 4) {
    const t = G.time.value; if (this.sway > 0.0008) { this.sway *= 0.9965; for (const b of this.bells) b.rotation.x = Math.sin(t * 1.55) * this.sway; } for (const b of this.boats) { const a = b.ph + (t * b.v) / 1000, k = a - Math.floor(a), go = k < 0.5 ? k * 2 : 2 - k * 2, X = -930 + go * 1180, e = Math.min(1, Math.min(k % 0.5, 0.5 - (k % 0.5)) * 30); b.o.position.set(X, this.d.level + Math.sin(t * 1.1 + b.ph * 9) * 0.05, b.s + Math.sin(X * 0.012) * 14); b.o.rotation.set(Math.sin(t * 0.9 + b.ph) * 0.015, (k < 0.5 ? Math.PI / 2 : -Math.PI / 2) * (0.2 + 0.8 * e), Math.sin(t * 1.3) * 0.02); }
    this.g.visible = x < 2600 && !this.later; if (x > 2600) return;
    if (this.job) { const t0 = performance.now(), q = this.job; while (performance.now() - t0 < ms) if (q.it.next().done) { this.near[q.i] = q.g; this.g.add(still(handOver(q.g))); q.g.visible = true; this.far[q.i].visible = false; stage.fresh = false; this.job = null; this.wait = 2; break; } }
    if (this.wait-- > 0) return; this.light(x, z, range * 2.1); let best = -1, bd = 1e9; const R = Math.max(110, range * 0.86);
    this.sec.forEach((s, i) => { const d = Math.hypot(Math.max(s.a - x, 0, x - s.b), Math.max(0, Math.abs(z - (s.q + s.side * 26)) - 30)), n = this.near[i]; if (this.job?.i === i) { if (d > R + 60) { this.job.it.return(); free(this.job.g); this.job = null; } } else if (n && d > R + 60) { free(n); this.g.remove(n); this.near[i] = null; this.far[i].visible = true; stage.fresh = false; } else if (!n && d < R && d < bd) { bd = d; best = i; } });
    if (best >= 0 && !this.job) { const g = new THREE.Group(); g.visible = false; this.job = { i: best, g, it: this.close(this.sec[best], g) }; } else this.wait = 12;
  }
  private *close(s: Stretch, g: THREE.Group): Generator<void, void> { yield* this.stretch(s, true, false, g); yield* absorb(g, { moves: new Set(this.bells), known: true }); }
  private *stretch(s: Stretch, fine: boolean, reg: boolean, g: THREE.Group): Generator<void, void> {
    const t = new Site(this.c, s, fine, reg); bank(t, s === this.sec[0] || s === this.sec[this.sec.length / 2 + this.sec.length / 2 - 1]); yield; const more = GHATS[s.kind](t); if (more) yield* more; yield; const mats = stoneMats(this.c), P = t.p as unknown as Record<string, Buf>;
    for (const n in P) if (P[n].verts) { const o = new THREE.Mesh(P[n].geo(), mats[n]); o.castShadow = fine && !DARK.has(n); o.receiveShadow = true; o.matrixAutoUpdate = false; g.add(o); yield; }
    for (const q of t.marble) { const src = statue(fine ? q.name : q.name + '_') ?? statue(q.name), geo = src.clone(), C = geo.attributes.color as THREE.BufferAttribute, a = Float32Array.from(C.array); for (let i = 0; i < a.length; i += 3) { const k = a[i]; a[i] = q.col[0] * k; a[i + 1] = q.col[1] * k; a[i + 2] = q.col[2] * k; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!q.metal) { const u = (geo.attributes.uv as THREE.BufferAttribute).clone(); for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) + 1000); geo.setAttribute('uv', u); } const o = new THREE.Mesh(geo, mats[q.metal ? 'bronze' : 'statue']); o.castShadow = fine; o.receiveShadow = true; q.m.decompose(o.position, o.quaternion, o.scale); g.add(o); yield; }
    for (const o of t.extra) { g.add(o); if (o.name === 'ghanta') { this.bells = this.bells.filter((q) => q.parent?.parent); this.bells.push(o); } } if (t.jets.length) g.add(K.fountains(t.jets)); g.position.set(s.side > 0 ? s.a : s.b, 0, s.q); g.rotation.y = s.side > 0 ? 0 : Math.PI; g.updateMatrixWorld(true);
  }
  /** Twin lanterns along both promenades. */
  private lamps!: { at: THREE.Matrix4[]; full: THREE.InstancedMesh[]; plain: THREE.InstancedMesh[] };
  /** Sorts the lamp posts into those close by, those far off and those not worth drawing. */
  private light(x: number, z: number, reach: number) {
    const L = this.lamps; let a = 0, b = 0; for (const m of L.at) { const e = m.elements, d = Math.hypot(e[12] - x, e[14] - z); if (d < 60) { for (const o of L.full) o.setMatrixAt(a, m); a++; } else if (d < reach) { for (const o of L.plain) o.setMatrixAt(b, m); b++; } }
    for (const [l, n] of [[L.full, a], [L.plain, b]] as const) for (const o of l) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true; }
  }
  private posts() {
    const b = new Buf(), l = new Buf(), I = T.iron; K.lathe(b, 0, 0, 0, [[0.2, 0], [0.2, 0.12], [0.13, 0.2], [0.15, 0.42], [0.08, 0.55], [0.06, 0.7], [0.075, 0.76], [0.05, 0.84], [0.04, 3.0], [0.07, 3.06], [0.045, 3.14], [0.035, 3.6], [0.06, 3.66], [0.004, 3.95]], I, 10); for (const s of [-1, 1]) { let p = [0, 3.0, 0]; for (let i = 1; i <= 7; i++) { const a = (i / 7) * Math.PI * 0.95, q = [s * (0.27 - 0.27 * Math.cos(a)), 3.0 + 0.24 * Math.sin(a) + i * 0.02, 0]; b.tube(p, q, 0.02, I, 5); p = q; } K.lathe(b, p[0], p[1], 0, [[0.02, 0.02], [0.16, -0.05], [0.17, -0.09]], I, 8); K.lathe(l, p[0], p[1] - 0.37, 0, [[0.07, 0], [0.13, 0.07], [0.145, 0.28]], [1, 0.8, 0.5], 8); b.cyl(p[0], p[1] - 0.42, p[1] - 0.36, 0, 0.05, 0.08, 8, I); }
    const at: THREE.Matrix4[] = []; for (const s of this.sec) for (let i = 0; i < 7; i++) { const u = 6.3 + i * 12.57, z = 1.1, x = s.side > 0 ? s.a + u : s.b - u, Z = s.q + s.side * z; at.push(K.M4(x, 0.06, Z)); this.c.addCircle(x, Z, 0.2); if (i % 2 === 0) this.c.addLamp(x, 3.1, Z, [1, 0.74, 0.42], 2.1, 14); }
    // the same lamp for a distance, from a tenth of the triangles
    const b2 = new Buf(), l2 = new Buf(); K.lathe(b2, 0, 0, 0, [[0.19, 0], [0.14, 0.42], [0.06, 0.7], [0.045, 3.0], [0.055, 3.6], [0.004, 3.95]], I, 4); for (const s of [-1, 1]) { b2.tube([0, 3.0, 0], [s * 0.27, 3.3, 0], 0.024, I, 3); b2.tube([s * 0.27, 3.3, 0], [s * 0.52, 3.16, 0], 0.024, I, 3); K.lathe(b2, s * 0.54, 3.17, 0, [[0.02, 0.02], [0.17, -0.09]], I, 5); K.lathe(l2, s * 0.54, 2.8, 0, [[0.05, 0], [0.145, 0.28]], [1, 0.8, 0.5], 5); }
    const im = (g: Buf, m: THREE.Material, cast: boolean) => { const o = new THREE.InstancedMesh(g.geo(), m, at.length); o.count = 0; o.frustumCulled = false; o.castShadow = cast; o.layers.set(1); this.g.add(own(o)); return o; }, iron = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 }), {}), gl = glowMat(); this.lamps = { at, full: [im(b, iron, true), im(l, gl, false)], plain: [im(b2, iron, false), im(l2, gl, false)] };
  }
  private fleet() { for (const [z, v, ph, k] of [[-1775, 2.6, 0.05, 0], [-1838, 3.4, 0.55, 1], [-1806, 1.7, 0.3, 2]] as const) { const o = boat(this.c, k); this.g.add(o); this.boats.push({ o, s: z, v, ph }); } for (const [x, z, ry, k] of [[214, -1737.5, 1.6, 0], [226, -1738, 1.5, 1], [240, -1737, 1.62, 2], [186, -1735.6, 0.1, 2], [-470, -1725, 0.05, 2], [-690, -1732, 3.1, 1]] as const) { const o = boat(this.c, k); o.position.set(x, this.d.level, z); o.rotation.y = ry; this.g.add(o); } }
}
/** Open boat, 0 with a sun roof, 1 a fast one, 2 a rowing boat. */
export function boat(c: City, k: number) {
  const b = new Buf(), L = [7.4, 5.6, 4.6][k], W = [1.15, 0.95, 0.72][k], H = [0.95, 0.85, 0.55][k], col = [hex('#e9e4d6'), hex('#c9322b'), hex('#2f6f8f')][k], tr = [hex('#1f5fa8'), hex('#f2efe8'), hex('#e0b03a')][k], n = 12, S: number[][][] = []; for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.pow(Math.sin(Math.min(1, t * 1.25 + 0.42) * Math.PI * 0.5), 1.0) * (t > 0.55 ? Math.sqrt(Math.max(0.0004, 1 - Math.pow((t - 0.55) / 0.45, 2.1))) : 1), y = H * (0.86 + 0.34 * Math.pow(t, 3)), z = (t - 0.5) * L; S.push([[-w, y, z], [-w * 0.94, y * 0.45, z], [-w * 0.55, -0.22 + t * t * 0.2, z], [0, -0.3 + t * t * 0.3, z], [w * 0.55, -0.22 + t * t * 0.2, z], [w * 0.94, y * 0.45, z], [w, y, z]]); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const c0 = j === 0 || j === 5 ? tr : col; b.quad(S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j], undefined, c0, true); b.quad(S[i][j].map((v, q) => (q === 0 ? v * 0.93 : v + 0.02)), S[i][j + 1].map((v, q) => (q === 0 ? v * 0.93 : v + 0.02)), S[i + 1][j + 1].map((v, q) => (q === 0 ? v * 0.93 : v + 0.02)), S[i + 1][j].map((v, q) => (q === 0 ? v * 0.93 : v + 0.02)), undefined, M.shade(hex('#b98a58'), 0.8)); }
  b.quad(S[0][0], S[0][6], S[0][4], S[0][2], undefined, col); const o0 = [0, 0, 0]; b.box(o0, R1, F1, -W * 0.8, W * 0.8, 0.12, 0.17, -L * 0.42, L * 0.28, hex('#9a7a52')); for (let i = 0; i < (k ? 2 : 4); i++) b.box(o0, R1, F1, -W * 0.86, W * 0.86, 0.42, 0.48, -L * 0.3 + i * 1.15, -L * 0.3 + i * 1.15 + 0.38, hex('#7a5230'));
  if (k === 0) { for (const s of [-1, 1]) for (const z of [-2.5, -0.4, 1.7]) b.tube([s * 0.98, 0.8, z], [s * 0.98, 2.3, z], 0.025, hex('#d8dadc'), 6); for (let i = 0; i < 6; i++) { const a = -1.12 + i * 0.373; b.quad([a, 2.3 + 0.14 * (1 - (a / 1.12) ** 2), 2.0], [a + 0.373, 2.3 + 0.14 * (1 - ((a + 0.373) / 1.12) ** 2), 2.0], [a + 0.373, 2.3 + 0.14 * (1 - ((a + 0.373) / 1.12) ** 2), -2.8], [a, 2.3 + 0.14 * (1 - (a / 1.12) ** 2), -2.8], undefined, i % 2 ? hex('#f2efe8') : hex('#1f5fa8')); b.quad([a + 0.373, 2.28, 2.0], [a, 2.28, 2.0], [a, 2.28, -2.8], [a + 0.373, 2.28, -2.8], undefined, hex('#8a8a86')); } } else if (k === 2) for (const s of [-1, 1]) { b.tube([s * 0.6, 0.6, -0.1], [s * 1.9, -0.1, -0.9], 0.03, hex('#c9a36a'), 6); b.box([s * 1.95, -0.12, -0.93], R1, F1, -0.09, 0.09, -0.02, 0.02, -0.35, 0.2, hex('#c9a36a')); }
  if (k < 2) b.box([0, 0, -L / 2 - 0.16], R1, F1, -0.16, 0.16, 0.1, 1.05, -0.2, 0.16, hex('#22262b')); const m = new THREE.Mesh(b.geo(), c.mats.prop); m.castShadow = true; return m;
}
/** Steps, paving, the platforms between two ghats, benches, palms and the railing towards the road. */
function bank(t: Site, last: boolean) {
  const { p, L, fine } = t, b = p.stone, o = [0, 0, 0], wet = (c: number[], k: number) => (k > 8 ? [c[0] * 0.55, c[1] * 0.6, c[2] * 0.48] : c); void last;
  const step = (y: number, z1: number, i: number, c: number[]) => b.box(o, R1, F1, 0, L, y - 0.24, y, z1 - 0.5, z1, c, M.U, 2 | 16); void step;
  const n = fine ? 11 : 0; if (fine) { for (let i = 1; i <= 9; i++) b.box(o, R1, F1, 0, L, -0.2 * i - 0.2, 0.06 - 0.2 * i, -0.5 * (i + 1), -0.5 * i, i % 2 ? T.cream : T.sand, M.U, 2 | 16); for (let i = 1; i < n; i++) b.box(o, R1, F1, 0, L, -2.2 - 0.2 * i, -1.94 - 0.2 * i, -9 - 0.5 * (i + 1), -9 - 0.5 * i, wet(i % 2 ? T.cream : T.sand, i), M.U, 2 | 16); b.box(o, R1, F1, 0, L, -0.2, 0.06, -0.5, 0, T.red, M.U, 2 | 16); b.box(o, R1, F1, 0, L, -2.2, -1.94, -9.5, -9, T.red, M.U, 2 | 16); p.kota.box(o, R1, F1, 0, L, -2.4, -1.94, -9, -5, [0.95, 0.83, 0.68], 0.5, 16); } else { b.quad([0, -1.94, -5], [L, -1.94, -5], [L, 0.06, 0], [0, 0.06, 0], [0, 0, L * M.U, 2.2], T.sand); K.slab(b, 0, -9, L, -5, -1.94, 2.4, T.cream); b.quad([0, -4.14, -14.5], [L, -4.14, -14.5], [L, -1.94, -9], [0, -1.94, -9], [0, 0, L * M.U, 2.4], T.sand); }
  b.box(o, R1, F1, 0, L, -9, -4.14, -RUN, -14.5, [0.42, 0.4, 0.3], M.U, 2 | 16); const e0 = t.world(0, -RUN + 0.12), e1 = t.world(L, -RUN + 0.12); void e0; void e1; t.wall(0, -RUN + 0.12, L, -RUN + 0.12, 0.9);
  for (const [z, y] of [[-5.03, -1.9], [-14.55, -4.1]]) p.glow.box(o, R1, F1, 3.2, L - 3.2, y, y + 0.05, z - 0.03, z + 0.01, [1, 0.6, 0.24], 1, 2 | 16);
  // paving: Kota stone, red bands, a row of diamonds
  p.kota.box(o, R1, F1, 0, L, -0.4, 0.06, 0, DECK, [1.0, 0.9, 0.76], 0.5, 16 | 1); if (fine) { for (const z of [0.75, 9.55]) K.slab(b, 0, z, L, z + 0.45, 0.068, 2.4, T.red); for (let x = 0; x < L - 1; x += L / 11) { K.slab(b, x, 1.2, x + 0.4, 9.55, 0.068, 2.4, T.sand); const cx = x + L / 22 + 0.2, cz = 5.4; for (const [s, c, y] of [[3.0, T.red, 0.07], [2.4, T.cream, 0.074], [1.1, T.rust, 0.078]] as const) b.quad([cx - s, y, cz], [cx, y, cz + s], [cx + s, y, cz], [cx, y, cz - s], [0, 0, s * 0.8, s * 0.8], c); } }
  // platform with a pavilion where two ghats meet
  { const w = 3.1, x = 0, z0 = -RUN - 1.6, z1 = 2.6; b.box(o, R1, F1, x - w, x + w, -9, 0.3, z0, z1, T.sand, M.U, 31); if (fine) { M.band(p, [x, 0, z0], [-1, 0], [0, -1], -w, w, -0.95, 0.6, 0.02, 1, T.cream); for (const s of [-1, 1]) M.band(p, [x + s * w, 0, 0], [0, -s], [s, 0], s > 0 ? -z1 : z0, s > 0 ? -z0 : z1, -0.95, 0.6, 0.02, 1, T.cream); b.box(o, R1, F1, x - w - 0.12, x + w + 0.12, 0.18, 0.32, z0 - 0.12, z1 + 0.12, T.cream, M.U, 63); for (let i = 0; i < 6; i++) b.box(o, R1, F1, x - w, x + w, -8, -1.2, z0 - 0.25, z0, [0.5, 0.45, 0.34], M.U, i ? 0 : 1 | 2 | 4 | 8 | 16); } const y = 0.32; M.railing(p, b, [x, 0, z0 + 0.1], [-1, 0], [0, -1], -w, w, y, T.cream, fine); for (const s of [-1, 1]) M.railing(p, b, [x + s * (w - 0.1), 0, 0], [0, -s], [s, 0], s > 0 ? 1.5 : z0, s > 0 ? -z0 : -1.5, y, T.cream, fine); M.chhatri(p, b, x, y, z0 + 4.2, 2.35, T.cream, T.red, fine, 8, 3.1); M.chhatri(p, b, x, y, -4.6, 1.5, T.sand, T.cream, fine, 6, 2.3); t.lamp(0, 3.0, z0 + 4.2, [1, 0.62, 0.3], 2.4, 13); t.glow(0, 3.2, z0 + 4.2, 0.12, [1, 0.75, 0.4]); if (fine) for (let i = 0; i < 2; i++) b.box(o, R1, F1, x - 1.4, x + 1.4, 0, 0.32 - (i + 1) * 0.1, z1, z1 + (i + 1) * 0.34, T.cream, M.U, 31); t.solid(-w, z0, w, z1 - 0.1, 0.6); }
  for (let i = 0; i < 6; i++) { const x = 13 + i * 12.57; t.bench(x, 8.6, Math.PI); if (i % 2 === 0) t.bench(x + 3, -7.9, 0, -1.94); } for (let i = 0; i < 7; i++) { const x = 6.3 + i * 12.57; t.bed(x - 1.5, 8.1, x + 1.5, 9.4, ['marigold', 'rose', 'lily'], 0.06, 0.62); if (i !== 3) t.plant('palm', x, 8.75, 0.85 + ((i * 7) % 3) * 0.08, 0.3); }
  // railing along the road, open in the middle
  for (const [a, e] of [[0, 38], [50, L]]) { M.railing(p, b, [0, 0, 57.2], R1, F1, a, e, 0.05, T.sand, fine, 0.95); t.wall(a, 57.2, e, 57.2, 1.1); } for (const x of [38, 50]) { b.box([x, 0, 57.2], R1, F1, -0.55, 0.55, 0, 2.3, -0.55, 0.55, T.sand, M.U, 15); b.box([x, 0, 57.2], R1, F1, -0.7, 0.7, 2.3, 2.5, -0.7, 0.7, T.cream, M.U, 63); M.dome(p, b, x, 2.5, 57.2, 0.5, T.cream, fine, 8); t.round(x, 57.2, 0.75); }
  for (const x of [41, 43, 45, 47]) { if (fine) K.lathe(p.metal, x, 0.05, 57.2, [[0.11, 0], [0.1, 0.55], [0.13, 0.6], [0.1, 0.72], [0.001, 0.78]], T.iron, 10); t.round(x, 57.2, 0.14); }
}
void rng;
