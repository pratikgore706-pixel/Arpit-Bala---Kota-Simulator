import * as THREE from 'three';
import { beam, own, shade } from './beam';
import { behind } from './behind';
import type { Steps } from './slices';

/**
 * Everything in the city that stands still. The browser needs about as long to ask for a sign over a shop as for a whole block of houses, and a street has hundreds of small things.
 * So all that is made of the same material lies in a few shared buffers, and each of these is drawn with one call. The call takes a list of the pieces that can be seen, from near to far:
 * then a wall hides what is behind it before the graphics card has worked out what it looks like.
 */

/** A place and all that stands on it. It is seen or left out as a whole. */
export class Cell {
  parts: Part[] = []; on = true; /** shows in a wet road */ mirror = true; /** throws shadows */ cast = true; /** beyond this distance nobody can make it out */ reach = 1e9; /** while this is hidden, so is the cell */ owner: THREE.Object3D | null = null; d = 0; at = -1;
  x0 = 1e9; y0 = 1e9; z0 = 1e9; x1 = -1e9; y1 = -1e9; z1 = -1e9;
  hold(x: number, y: number, z: number) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; if (z < this.z0) this.z0 = z; if (z > this.z1) this.z1 = z; }
  /** How far away its nearest corner is, looking from above. */
  away(x: number, z: number) { const a = x < this.x0 ? this.x0 - x : x > this.x1 ? x - this.x1 : 0, b = z < this.z0 ? this.z0 - z : z > this.z1 ? z - this.z1 : 0; return Math.sqrt(a * a + b * b); }
  free() { stage.remove(this); for (const p of this.parts) p.page.give(p); this.parts.length = 0; }
}
type Part = { page: Page; /** first byte and number of its entries in the index */ s: number; n: number; cast: boolean; mirror: boolean; /** where its corners and entries lie, for the piece that owns them */ v: number; V: number; i: number; I: number };
export type Item = { cell: Cell; geo: THREE.BufferGeometry; m?: THREE.Matrix4; cast?: boolean; mirror?: boolean; /** the sheet of `skin.ts`, when the corners do not say it themselves */ sheet?: number };

/** Which places of a buffer are taken. */
class Space {
  free: number[]; constructor(public size: number) { this.free = [0, size]; }
  take(n: number) { const f = this.free; let b = -1; for (let i = 0; i < f.length; i += 2) if (f[i + 1] >= n && (b < 0 || f[i + 1] < f[b + 1])) b = i; if (b < 0) return -1; const at = f[b]; if (f[b + 1] === n) f.splice(b, 2); else { f[b] += n; f[b + 1] -= n; } return at; }
  give(at: number, n: number) { const f = this.free; let i = 0; while (i < f.length && f[i] < at) i += 2; f.splice(i, 0, at, n); if (i + 2 < f.length && f[i] + f[i + 1] === f[i + 2]) { f[i + 1] += f[i + 3]; f.splice(i + 2, 2); } if (i && f[i - 2] + f[i - 1] === f[i]) { f[i - 1] += f[i + 1]; f.splice(i, 2); } }
  more(size: number) { const at = this.size; this.size = size; this.give(at, size - at); }
  get fits() { let m = 0; for (let i = 1; i < this.free.length; i += 2) m = Math.max(m, this.free[i]); return m; }
}

/** One property of a corner: where it lies among the others and how it is written. */
type Slot = { name: string; size: number; type: number; bytes: number; norm: boolean; at: number };
const FLOAT = 5126, BYTE = 5120, UBYTE = 5121, MAX = 65536;
const slots = (g: THREE.BufferGeometry): [Slot[], number] => {
  const l: Slot[] = [{ name: 'normal', size: 4, type: BYTE, bytes: 1, norm: true, at: 0 }, { name: 'color', size: 4, type: UBYTE, bytes: 1, norm: true, at: 4 }, { name: 'uv', size: 2, type: FLOAT, bytes: 4, norm: false, at: 8 }]; let at = 16;
  for (const name of Object.keys(g.attributes).sort()) if (!/^(position|normal|color|uv|sheet)$/.test(name)) { const size = g.attributes[name].itemSize; l.push({ name, size, type: FLOAT, bytes: 4, norm: false, at }); at += size * 4; } return [l, at];
};
/** Colours go to the card as one byte each. The square root keeps the dark ones apart, and what is brighter than white says so in the fourth byte. The lower half of that byte holds the sheet of `skin.ts`. Undone in `chunks.ts`. */
export function tone(r: number, g: number, b: number, extra: number, out: Uint8Array, i: number) { const k = r > 1 || g > 1 || b > 1 ? 0.25 : 1; out[i] = Math.sqrt(Math.max(0, r) * k) * 255 + 0.5; out[i + 1] = Math.sqrt(Math.max(0, g) * k) * 255 + 0.5; out[i + 2] = Math.sqrt(Math.max(0, b) * k) * 255 + 0.5; out[i + 3] = (k < 1 ? 128 : 0) + extra; }

const v3 = new THREE.Vector3(), n3 = new THREE.Matrix3(), NONE = [0, 0, 0, 0];
/** Passes: 0 what the player sees, 1 the shadows of the lamp above, 2 those of the sun, 3 the picture in the wet road. */
class Page {
  mesh: THREE.Mesh; V: Space; I: Space; n = [0, 0, 0, 0]; s: Int32Array[]; c: Int32Array[]; private b: WebGLBuffer[] = []; private room = 16; private pass = 0; users = 0; private w: 2 | 4;
  constructor(public a: Arena, v: number, i: number) {
    this.V = new Space(v); this.I = new Space(i); this.w = v > MAX ? 4 : 2; this.s = NONE.map(() => new Int32Array(16)); this.c = NONE.map(() => new Int32Array(16)); const g = new THREE.BufferGeometry(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e6, -1e6, -1e6), new THREE.Vector3(1e6, 1e6, 1e6));
    const m = (this.mesh = new THREE.Mesh(g, a.look)); m.name = a.name; m.matrixAutoUpdate = false; m.receiveShadow = a.receive; m.castShadow = a.cast; m.renderOrder = a.order; m.layers.enable(1); m.userData.page = this; if (a.cast) shade(m); this.make(v, i); own(m);
    m.intersectsFrustum = (f) => { const p = (this.pass = f === beam.lamp ? 1 : f === beam.sun ? 2 : beam.mirror ? 3 : 0); stage.see(p, f as THREE.Frustum); return this.n[p] > 0; };
    m.onBeforeRender = () => this.first((this.pass = beam.mirror ? 3 : 0)); m.onAfterRender = () => this.rest(); m.onBeforeShadow = () => this.first(this.pass); m.onAfterShadow = () => this.rest(); stage.group.add(m); stage.pages.push(this);
  }
  /** Buffers of this size on the card, with all that was in the old ones. */
  private make(v: number, i: number) {
    const gl = stage.gl, old = this.b, was = gl.getParameter(gl.VERTEX_ARRAY_BINDING), n = this.mesh.geometry, size = [v * 12, v * this.a.stride, i * this.w], had = this.had; this.b = size.map(() => gl.createBuffer()!); gl.bindVertexArray(null);
    this.b.forEach((b, k) => { const t = k === 2 ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER; gl.bindBuffer(t, b); gl.bufferData(t, size[k], gl.STATIC_DRAW); if (old.length) { gl.bindBuffer(gl.COPY_READ_BUFFER, old[k]); gl.bindBuffer(gl.COPY_WRITE_BUFFER, b); gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, had[k]); gl.deleteBuffer(old[k]); } }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.bindVertexArray(was); this.had = size;
    // three.js reads these like buffers of its own
    const set = (buffer: WebGLBuffer, o: Slot, stride: number) => ({ isInterleavedBufferAttribute: true, name: o.name, itemSize: o.size, normalized: o.norm, count: v, offset: o.at / o.bytes, data: { isGLBufferAttribute: true, isInterleavedBuffer: true, buffer, type: o.type, elementSize: o.bytes, itemSize: stride / o.bytes, stride: stride / o.bytes, count: v, version: 0 } }) as unknown as THREE.BufferAttribute;
    n.attributes = { position: set(this.b[0], { name: 'position', size: 3, type: FLOAT, bytes: 4, norm: false, at: 0 }, 12) }; for (const o of this.a.slots) n.attributes[o.name] = set(this.b[1], o, this.a.stride);
    n.index = { isGLBufferAttribute: true, buffer: this.b[2], type: this.w === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, elementSize: this.w, itemSize: 1, count: i, version: 0, array: [] } as unknown as THREE.BufferAttribute;
  }
  private had: number[] = [];
  grow(v: number, i: number) { v = Math.max(v, this.V.size); i = Math.max(i, this.I.size); this.make(v, i); if (v > this.V.size) this.V.more(v); if (i > this.I.size) this.I.more(i); }
  /** Takes the corners in. `idx` counts from the first of them. */
  put(pos: Float32Array, rest: ArrayBuffer, idx: Uint32Array, v: number, i: number) {
    const gl = stage.gl, l = this.w === 4 ? new Uint32Array(idx.length) : new Uint16Array(idx.length); for (let k = 0; k < l.length; k++) l[k] = idx[k] + v;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b[0]); gl.bufferSubData(gl.ARRAY_BUFFER, v * 12, pos); gl.bindBuffer(gl.ARRAY_BUFFER, this.b[1]); gl.bufferSubData(gl.ARRAY_BUFFER, v * this.a.stride, new Uint8Array(rest)); gl.bindBuffer(gl.COPY_WRITE_BUFFER, this.b[2]); gl.bufferSubData(gl.COPY_WRITE_BUFFER, i * this.w, l); return this.w;
  }
  used(n: number) { this.users += n; while (this.room < this.users) { this.room *= 2; const more = (l: Int32Array) => { const q = new Int32Array(this.room); q.set(l); return q; }; this.s = this.s.map(more); this.c = this.c.map(more); } }
  give(p: Part) { this.waste(p.v, p.V, p.i, p.I, 1); }
  waste(v: number, V: number, i: number, I: number, users: number) { if (V) this.V.give(v, V); if (I) this.I.give(i, I); if (!(this.users -= users) && (this.a.own || this.V.size >= MAX / 2)) this.drop(); }
  private drop() { stage.pages.splice(stage.pages.indexOf(this), 1); this.a.pages.splice(this.a.pages.indexOf(this), 1); stage.group.remove(this.mesh); this.mesh.geometry.dispose(); for (const b of this.b) stage.gl.deleteBuffer(b); }
  /** One more piece for this pass. Neighbours in the buffer that are drawn one after the other become a single piece. */
  push(p: number, q: Part, rank: number) { const n = this.n[p], s = this.s[p], c = this.c[p]; if (n && s[n - 1] + c[n - 1] * this.w === q.s) c[n - 1] += q.n; else { if (!n && (p === 0 || p === 3)) this.mesh.renderOrder = this.a.order + rank * 1e-4; s[n] = q.s; c[n] = q.n; this.n[p] = n + 1; } }
  private first(p: number) { this.pass = p; if (stage.raw) return; const g = this.mesh.geometry; g.drawRange.start = this.s[p][0] / this.w; g.drawRange.count = this.n[p] ? this.c[p][0] : 0; }
  /** three.js has drawn the first piece, and everything is still set up for the others. */
  private rest() {
    const p = this.pass, n = this.n[p] - 1; if (n < 1 || stage.raw) return; const { gl, many } = stage, s = this.s[p], c = this.c[p], t = this.w === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; let sum = 0; for (let i = 1; i <= n; i++) sum += c[i];
    if (many) many.multiDrawElementsWEBGL(gl.TRIANGLES, c, 1, t, s, 1, n); else for (let i = 1; i <= n; i++) gl.drawElements(gl.TRIANGLES, c[i], t, s[i]); const r = stage.info.render; r.triangles += sum / 3; stage.pieces += n;
  }
}

/** All the buffers for one material. */
export class Arena {
  pages: Page[] = []; slots: Slot[]; stride: number; cast: boolean; receive: boolean; order: number; own: boolean; name: string;
  constructor(public look: THREE.Material, like: THREE.BufferGeometry, o: { name?: string; cast?: boolean; receive?: boolean; /** what comes first hides what comes later */ order?: number; /** a buffer for each `put`, for pieces that are large anyway */ own?: boolean; /** one buffer however large, for what never changes */ whole?: boolean } = {}) { [this.slots, this.stride] = slots(like); this.cast = !!o.cast; this.receive = o.receive ?? true; this.order = o.order ?? 0; this.own = !!o.own; this.max = o.whole ? 1e9 : MAX; this.name = o.name ?? ''; }
  private max: number;
  /** One of the buffers, to have shaders made with. */
  get shape() { return this.pages[0].mesh.geometry; }
  /** An empty buffer to begin with, so that the shaders can be asked for before the first block stands. */
  warm() { this.page(this.own ? 4 : 1024, this.own ? 6 : 1536); return this; }
  /** Makes room for this many corners and index entries at once. */
  private page(v: number, i: number) {
    if (this.own || v > MAX) { const p = new Page(this, v, i); this.pages.push(p); return p; }
    for (const p of this.pages) if (p.V.size <= MAX && p.V.fits >= v && p.I.fits >= i) return p;
    for (const p of this.pages) if (p.V.size < MAX) { const V = p.V.fits >= v ? p.V.size : Math.min(MAX, Math.max(p.V.size * 2, p.V.size + v)), I = p.I.fits >= i ? p.I.size : Math.max(p.I.size * 2, p.I.size + i); p.grow(V, I); if (p.V.fits >= v && p.I.fits >= i) return p; }
    const p = new Page(this, Math.min(MAX, Math.max(v, this.pages.length ? MAX / 2 : 0)), Math.max(i, this.pages.length ? MAX / 2 : 0)); this.pages.push(p); return p;
  }
  /** Puts things into the buffers. Their shapes are not needed after that. */
  put(l: Item[]) { for (const _ of this.lay(l)) void _; }
  /** The same in small steps. Nothing of it is drawn before the last one. */
  *lay(l: Item[]): Steps {
    for (let a = 0; a < l.length; ) {
      let b = a, v = 0, i = 0; for (; b < l.length; b++) { const g = l[b].geo, n = g.attributes.position.count; if (b > a && v + n > this.max) break; v += n; i += g.index ? g.index.count : n; } const some = l.slice(a, b).filter((q) => q.geo.attributes.position.count); a = b; if (!some.length) continue;
      const pos = new Float32Array(v * 3), rest = new ArrayBuffer(v * this.stride), idx = new Uint32Array(i), page = this.page(v, i), at = page.V.take(v), it = page.I.take(i); let V = 0, I = 0, since = 0, there = false; const parts: Part[] = []; page.used(some.length);
      try { for (const q of some) { const n = q.geo.attributes.position.count; for (let f = 0; f < n; ) { if (since > 2500) { since = 0; yield; } const t = Math.min(n, f + 2500); write(this, q, pos, rest, V, f, t); since += t - f; f = t; } const m = q.geo.index, k = m ? m.count : n, A = m?.array, back = !!q.m && q.m.determinant() < 0; if (A) for (let j = 0; j < k; j++) idx[I + j] = A[j] + V; else for (let j = 0; j < k; j++) idx[I + j] = j + V; if (back) for (let j = 0; j < k; j += 3) { const t = idx[I + j]; idx[I + j] = idx[I + j + 1]; idx[I + j + 1] = t; } parts.push({ page, s: it + I, n: k, cast: q.cast ?? this.cast, mirror: q.mirror ?? true, v: at + V, V: n, i: it + I, I: k }); V += n; I += k; }
      yield; const w = page.put(pos, rest, idx, at, it); there = true; parts.forEach((p, k) => { p.s *= w; some[k].cell.parts.push(p); stage.add(some[k].cell); }); } finally { /* given up half way */ if (!there) page.waste(at, v, it, i, some.length); }
    }
  }
}
/** Writes the corners `from` to `n` of one shape into the arrays for the card, where the shape begins with number `V`, as it stands in the world. */
function write(a: Arena, q: Item, pos: Float32Array, rest: ArrayBuffer, V: number, from: number, n: number) {
  const { geo: g, m, cell, sheet = 0 } = q, A = g.attributes, P = A.position, flat = (t?: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => t && !(t as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && !t.normalized ? (t.array as Float32Array) : null, p = flat(P), e = m?.elements;
  for (let i = from, j = (V + from) * 3; i < n; i++, j += 3) { let x = p ? p[i * 3] : P.getX(i), y = p ? p[i * 3 + 1] : P.getY(i), z = p ? p[i * 3 + 2] : P.getZ(i); if (e) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; } pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; cell.hold(x, y, z); }
  const f = new Float32Array(rest), s = new Int8Array(rest), u = new Uint8Array(rest), S = a.stride, S4 = S / 4, N = A.normal, C = A.color, U = A.uv, L = A.sheet, nf = flat(N), cf = C?.itemSize === 3 ? flat(C) : null, uf = flat(U); if (m) n3.getNormalMatrix(m);
  if (N) for (let i = from, j = (V + from) * S; i < n; i++, j += S) { let x = nf ? nf[i * 3] : N.getX(i), y = nf ? nf[i * 3 + 1] : N.getY(i), z = nf ? nf[i * 3 + 2] : N.getZ(i); if (m) { v3.set(x, y, z).applyMatrix3(n3).normalize(); x = v3.x; y = v3.y; z = v3.z; } s[j] = Math.round(x * 127); s[j + 1] = Math.round(y * 127); s[j + 2] = Math.round(z * 127); }
  for (let i = from, j = (V + from) * S + 4; i < n; i++, j += S) if (cf) tone(cf[i * 3], cf[i * 3 + 1], cf[i * 3 + 2], L ? L.array[i] : sheet, u, j); else if (C) tone(C.getX(i), C.getY(i), C.getZ(i), sheet, u, j); else tone(1, 1, 1, sheet, u, j);
  if (U) for (let i = from, j = (V + from) * S4 + 2; i < n; i++, j += S4) { f[j] = uf ? uf[i * 2] : U.getX(i); f[j + 1] = uf ? uf[i * 2 + 1] : U.getY(i); }
  for (const o of a.slots) if (o.at >= 16) { const t = A[o.name]; if (!t) continue; for (let i = from; i < n; i++) for (let k = 0; k < o.size; k++) f[(V + i) * S4 + o.at / 4 + k] = t.getComponent(i, k); }
}

const T = Math.tan(1.12), vp = new THREE.Vector4(), planes = new Float32Array(24);
const FAR = 1000, many = new Int32Array(FAR + 1), got: Cell[] = []; /** for each cell in reach, in their order: 1 throws shadows, 2 shows in a wet road, and its two corners */ let kind = new Uint8Array(2048), box = new Float32Array(2048 * 6);
/** What there is, and what of it can be seen. */
export const stage = {
  group: new THREE.Group(), gl: null as unknown as WebGL2RenderingContext, many: null as { multiDrawElementsWEBGL(mode: number, c: Int32Array, co: number, type: number, s: Int32Array, so: number, n: number): void } | null, info: null as unknown as THREE.WebGLInfo, pages: [] as Page[], cells: [] as Cell[], /** the ones in reach, near ones first */ act: [] as Cell[], /** false if they have to be put into order before the next picture */ fresh: false, /** something was added or taken away since then */ stale: false, /** true while things are only taken to the card */ raw: false, /** how many pieces were drawn in addition to the calls that three.js knows about */ pieces: 0, /** a picture's number, and the last one each pass was worked out for */ now: 0, done: [-1, -1, -1, -1], sight: 1, ex: 1e9, ez: 1e9,
  init(r: THREE.WebGLRenderer, scene: THREE.Scene) { this.gl = r.getContext() as WebGL2RenderingContext; this.many = this.gl.getExtension('WEBGL_multi_draw') as typeof this.many; this.info = r.info; this.group.matrixAutoUpdate = false; this.group.updateMatrixWorld = () => {}; this.group.name = 'stage'; scene.add(this.group); scene.onBeforeRender = (_r, _s, cam) => { this.now++; behind.look(cam); }; },
  add(c: Cell) { if (c.at < 0) { c.at = this.cells.length; this.cells.push(c); } /* far away it may come a moment later */ if (c.away(this.ex, this.ez) < 60) this.fresh = false; else this.stale = true; },
  remove(c: Cell) { if (c.at < 0) return; const l = this.cells.pop()!; if (l !== c) { this.cells[c.at] = l; l.at = c.at; } c.at = -1; this.stale = true; },
  /** Puts what is in reach into order, by steps of two metres. A few times per second is enough: something new is seen a moment later, and what is gone has no parts any more. */
  sort(eye: THREE.Vector3, sight: number) {
    const x = (this.ex = eye.x), z = (this.ez = eye.z), l = this.act; got.length = 0; many.fill(0); this.sight = sight; this.fresh = true; this.stale = false;
    for (const c of this.cells) { if (!c.on) continue; const d = (c.d = c.away(x, z)); if (d > c.reach * sight) continue; let o = c.owner, up = true; while (o) { if (!o.visible) { up = false; break; } o = o.parent; } if (up) { got.push(c); many[Math.min(FAR, (d / 2) | 0)]++; } }
    let s = 0; for (let i = 0; i <= FAR; i++) { const n = many[i]; many[i] = s; s += n; } l.length = s; if (kind.length < s) { kind = new Uint8Array(s * 2); box = new Float32Array(s * 12); }
    // the processor of a phone is quick with numbers that lie side by side, and slow when it has to fetch each from another place
    for (const c of got) { const i = many[Math.min(FAR, (c.d / 2) | 0)]++, o = i * 6; l[i] = c; kind[i] = (c.cast ? 1 : 0) + (c.mirror ? 2 : 0); box[o] = c.x0; box[o + 1] = c.y0; box[o + 2] = c.z0; box[o + 3] = c.x1; box[o + 4] = c.y1; box[o + 5] = c.z1; }
  },
  see(p: number, f: THREE.Frustum) {
    if (this.done[p] === this.now) return; this.done[p] = this.now; if (!this.fresh) this.sort(v3.set(this.ex, 0, this.ez), this.sight); for (const g of this.pages) g.n[p] = 0; for (let i = 0; i < 6; i++) { const q = f.planes[i]; vp.set(q.normal.x, q.normal.y, q.normal.z, q.constant).toArray(planes, i * 4); }
    const eye = p === 0 || p === 3, reach = p === 3 ? Math.min(800, beam.reach) : beam.reach; let rank = 0;
    all: for (let j = 0, o = 0; j < this.act.length; j++, o += 6) {
      const x0 = box[o], y0 = box[o + 1], z0 = box[o + 2], x1 = box[o + 3], y1 = box[o + 4], z1 = box[o + 5];
      if (eye) { if (p === 3 && !(kind[j] & 2)) continue; } else { if (!(kind[j] & 1)) continue; if (p === 1) { const r = (beam.y - y0) * T, d = this.act[j].away(beam.x, beam.z); if (r < 0 || d > r) continue; } }
      for (let i = 0; i < 24; i += 4) { const a = planes[i], b = planes[i + 1], e = planes[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + e * (e > 0 ? z1 : z0) + planes[i + 3] < 0) continue all; }
      if (eye) { if (this.act[j].d > reach) { if (this.act[j].d > reach + 2) break; continue; } if (behind.box(x0, z0, x1, z1, y1)) continue; } rank++;
      for (const q of this.act[j].parts) if (eye ? p === 0 || q.mirror : q.cast) q.page.push(p, q, rank);
    }
  },
};
