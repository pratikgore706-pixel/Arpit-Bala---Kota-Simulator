import * as THREE from 'three';
import { stage } from './arena';
import { agree } from './beam';
import { chores } from './shared';
import { atOnce, breathe, ease, through, type Steps } from './slices';
import type { Engine } from './engine';

type Program = { isReady(): boolean; usedTimes: number; getUniforms(): unknown };
type Known = { programs?: Map<string, Program>; currentProgram?: Program; uniforms?: Record<string, { value: unknown }>; needsLights?: boolean; /** of the material when it was last drawn */ __version?: number };
/** The part of the renderer's own notes that is needed here. */
const known = (r: THREE.WebGLRenderer, m: THREE.Material) => r.properties.get(m) as Known;
/** A list of things that the renderer takes for a scene. The lamps are in the real one. */
class Some extends THREE.Object3D { constructor(private list: THREE.Object3D[], private then: (o: THREE.Object3D) => void) { super(); } traverse(f: (o: THREE.Object3D) => unknown) { for (const o of this.list) { f(o); this.then(o); } } traverseVisible() { /* no lamps here */ } }
/** Something else with the same shape, or the same thing in another shape, without touching the original. */
const as = (o: THREE.Object3D, change: Record<string, unknown>) => Object.create(o, Object.fromEntries(Object.entries(change).map(([k, value]) => [k, { value }]))) as THREE.Mesh;
const nap = (ms = 0) => new Promise((q) => setTimeout(q, ms));
/** a layer for one thing at a time */ const ALONE = 30, BACK = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as const;

/**
 * Takes shaders, pictures and shapes to the graphics card without the game standing still for them.
 *
 * Windows needs about a tenth of a second for each of more than a hundred shaders. It makes many of them side by side, but only if it is asked for all and nobody looks at one before it is ready.
 * So `ask` is called again and again while the streets and the people are still being read. The menu then waits for what is near the start (`near`), and the rest comes a few milliseconds per frame (`step`):
 * the river, the highway and the fields are only built then, and stay hidden until all of them is on the card, so that nobody who gets there has to wait.
 */
export class Prep {
  private to = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }); private eye = new THREE.PerspectiveCamera(); /** what has been asked for, true if it is needed near the start */ private asked = new Map<string, boolean>(); private kept = new Set<Program>(); private must = new Set<Program>(); private job: Generator<boolean | void> | null = null; /** the good shader of the windows, on its way */ private panes: Program[] | null = null; private since = 0; /** loading, the menu is open, or for pictures and tests: those want another quality at once */ mode: 'load' | 'play' | 'test' = 'load'; /** what to do when all that was asked for `again` is ready */ then: (() => void) | null = null;
  /** With few cores all of them work for the menu first. These wait for that. */ private held: (() => void)[] | null = (navigator.hardwareConcurrency || 4) < 7 ? [] : null;
  private rested = 0; constructor(private e: Engine) { this.eye.layers.set(ALONE); }
  /** The parts of the map that are far from every start. */
  private get away() { const { river, highway, horizon } = this.e.city; return [river, highway, horizon].filter((q) => !!q); }
  private get told() { return this.e.r.extensions.has('KHR_parallel_shader_compile'); }
  /** True while there is work that makes single frames longer. */
  get busy() { return !!this.job || !!this.then; }
  /** The shaders of another quality are on their way. */
  get turning() { return !!this.then; } /** milliseconds that `step` took since somebody set this to nought */ spent = 0;
  private make(l: THREE.Object3D[], must: boolean) {
    agree(true); const { r, scene, cam } = this.e, had = r.getRenderTarget(), all = r.info.programs as unknown as Program[];
    // a shader goes with the last thing that uses it, and would have to be made again at the next street of its kind: so each is counted once more
    const note = (p: Program) => { if (!this.kept.has(p)) { this.kept.add(p); p.usedTimes++; } if (must) this.must.add(p); };
    r.setRenderTarget(this.to); r.compile(new Some(l, (o) => { for (const p of all) if (!this.kept.has(p)) note(p); note(known(r, (o as THREE.Mesh).material as THREE.Material).currentProgram!); }), cam, scene); r.setRenderTarget(had);
  }
  private wait(f: () => void) { if (this.held) this.held.push(f); else f(); }
  /** Asks for the shaders of everything there is so far, and of `more`, and goes on at once. */
  ask(more: THREE.Object3D[] = []) { return through(this.asking(more)); }
  private *asking(more: THREE.Object3D[] = []): Steps {
    const away = new Set<THREE.Object3D>(this.away.map((a) => a.g)), near: THREE.Object3D[] = [], far: THREE.Object3D[] = [];
    if (this.mode === 'load' && !this.asked.size) { const { r, post, grid, city } = this.e, photo = (k: string) => (city.mats[k] as THREE.MeshStandardMaterial).map!; post.ask(); yield; grid.ask(r); yield; city.far.ask(r, photo('leaf'), photo('bark')); yield; }
    const look = (o: THREE.Object3D, must: boolean) => { this.list(o as THREE.Mesh, must ? near : far, must); for (const c of o.children) if (!away.has(c)) look(c, must); }; look(this.e.scene, true); for (const o of more) look(o, true); if (this.mode === 'play') for (const o of away) look(o, true); yield; for (let i = 0; i < near.length; i += 3) { this.make(near.slice(i, i + 3), true); yield; } void far;
  }
  /** The same for one of the parts that are far from every start. */
  private *later(root: THREE.Object3D): Steps { const l: THREE.Object3D[] = [], look = (o: THREE.Object3D) => { this.list(o as THREE.Mesh, l, false); for (const c of o.children) look(c); }; look(root); for (const p of stage.pages) this.list(p.mesh, l, false); yield; for (let i = 0; i < l.length; i += 2) { this.make(l.slice(i, i + 2), false); yield; } }
  /** Asks for all of them anew, because something that every shader depends on is about to change. */
  again(then: () => void) { this.asked.clear(); this.must.clear(); this.panes = null; atOnce(this.asking()); this.then = then; this.since = performance.now(); }
  /** three.js chooses the shaders for shadows by the lamps it saw last. This makes it look at them again. */
  settle() { this.make([], false); }
  /** Adds a thing and its shadow, unless one that needs the same shaders has been asked for. */
  private list(o: THREE.Mesh, l: THREE.Object3D[], must: boolean) {
    const g = o.geometry, q = o as unknown as THREE.InstancedMesh & THREE.SkinnedMesh; if (!g || !o.material) return; const shape = [q.isInstancedMesh, !!q.instanceColor, q.isSkinnedMesh, g.morphAttributes.position?.length, g.attributes.color?.itemSize, !!g.attributes.normal, !!g.attributes.tangent].join(), fresh = (k: string) => { const had = this.asked.get(k); if (had || (had === false && !must)) return false; this.asked.set(k, must); return true; };
    for (const m of ([] as THREE.Material[]).concat(o.material)) {
      // what no lamp shines on keeps the shader it was first drawn with, in every quality
      const k = known(this.e.r, m); if (!(this.mode === 'play' && k.__version === m.version && !k.needsLights) && fresh(`${m.uuid} ${m.version} ${shape}`)) l.push(as(o, { material: m })); if (!o.castShadow && !o.userData.cast) continue;
      // three.js picks the shader for a shadow by these
      const s = m as THREE.MeshStandardMaterial, side = m.shadowSide ?? BACK[m.side], alphaTest = m.alphaToCoverage ? 0.5 : m.alphaTest; if (fresh(`${side} ${s.map ? s.map.channel : ''} ${alphaTest > 0} ${shape}`)) l.push(as(o, { material: new THREE.MeshDepthMaterial({ side, map: s.map, alphaTest }) }));
    }
    // people further away have no faces that move
    if (q.isSkinnedMesh && g.morphAttributes.position) { const geometry = new THREE.BufferGeometry(); geometry.attributes = g.attributes; this.list(as(o, { geometry }), l, must); }
  }
  /** The shader of the windows is by far the longest, because of all that stands in the rooms behind them. Until it is there they show the plainer rooms of weak computers. */
  windows(full: boolean) {
    const { city, r } = this.e, m = city.mats.win; if (!m) return; if (this.mode === 'test') { city.furnish(full); return; } if (!full) { this.panes = null; city.furnish(false); } if (!full || !m.defines?.LITE || this.panes) return;
    this.wait(() => { if (!m.defines?.LITE || city.lite) return; const o = city.pane(); this.rested = 0; this.make([o], false); this.panes = [...known(r, o.material as THREE.Material).programs!.values()]; this.since = performance.now(); });
  }
  /** Waits for the shaders of everything near the start and takes it to the graphics card, so that the first picture is no more work than any other. What comes after that is up to `step` and `swap`. */
  async near() {
    try { await this.ask(); const l = this.held; this.held = null; for (const f of l ?? []) f(); for (const t = performance.now(); performance.now() - t < 40000 && ![...this.must].every((p) => p.isReady()); ) await nap(8);
      for (const p of this.must) { p.getUniforms(); await ease(); } for (const q of this.first()) if (q) await nap(8); else await ease(); }
    catch (e) { console.error(e); } this.must.clear(); this.mode = 'play'; this.job = this.rest();
  }
  /** Before every picture: takes into use what is ready by now. */
  swap() {
    // where a browser cannot say whether a shader is ready, it gets some time
    const ready = (l: Iterable<Program>) => [...l].every((p) => p.isReady()) && (this.told || performance.now() - this.since > 8000);
    if (this.then && ready(this.must)) { const f = this.then; this.then = null; this.must.clear(); f(); }
    /* many drivers go on working on a shader for a while after they have called it ready */ if (this.panes && ready(this.panes)) { const now = performance.now(); if (!this.rested) this.rested = now; else if (now - this.rested > 1500) { this.panes = null; this.rested = 0; this.e.city.furnish(true); } }
  }
  /** After every picture: a little of the work that is left. True if it has to wait for a shader. */
  step(ms = this.e.city.urgent ? 12 : this.calm ? 8 : 3) {
    const t = performance.now(); let hold = this.turning; /* whatever is built before the new quality is there would get the shaders of the old one */
    try { while (this.job && !hold && performance.now() - t < ms) { const q = this.job.next(); if (q.done) this.job = null; else if (q.value) hold = true; } }
    catch (e) { /* then every thing goes over when it is first seen */ console.error(e); this.job = null; for (const a of this.away) a.later = false; }
    this.spent += performance.now() - t; return hold;
  }
  /** Nothing happens on the screen but the title, so there is more time for the rest. */ calm = false;
  /** All that is left, in one go: for a jump to a far place behind a black screen. */
  async finish() { for (const t = performance.now(); this.job && performance.now() - t < 30000; ) if (this.step(24)) { await nap(8); this.swap(); } else await breathe(); }
  /** The same with the windows, for pictures and tests. */
  async all() { await this.near(); await this.finish(); while (this.panes) { this.swap(); await nap(20); } this.mode = 'test'; }

  /** All meshes from here on down, without the far parts of the map. */
  private find(o: THREE.Object3D, l: THREE.Mesh[] = [], out = new Set<THREE.Object3D>(this.away.map((a) => a.g))) { if ((o as THREE.Mesh).geometry) l.push(o as THREE.Mesh); for (const c of o.children) if (!out.has(c)) this.find(c, l, out); return l; }
  private *first(): Generator<boolean | void> {
    const { scene } = this.e; this.to.dispose(); this.to.samples = this.e.post.scene.samples; /* some cards make a shader ready for one kind of picture only */
    // lamps count for the choice of a shader. One in a hidden group stays out of it
    scene.traverseVisible((o) => { if ((o as THREE.Light).isLight) o.layers.enable(ALONE); }); yield* this.bring(this.find(scene));
  }
  private *rest(): Generator<boolean | void> {
    while (chores.length) { chores.shift()!(); yield; } const had = new Set(stage.pages.map((p) => p.a)); yield* this.e.city.outskirts(); for (const a of this.away) yield* this.later(a.g); /* the shared buffers that came with them */ yield* this.bring(stage.pages.filter((p) => !had.has(p.a)).map((p) => p.mesh)); for (const a of this.away) { yield* this.bring(this.find(a.g)); a.later = false; }
  }
  /** The shaders and pictures of these things one by one, then their shapes a few at a time. */
  private *bring(l: THREE.Mesh[]): Generator<boolean | void> {
    const { r, scene } = this.e, seen = new Set<unknown>(), here = (o: THREE.Object3D | null) => { while (o && o !== scene) o = o.parent; return !!o; }, of = new Map<THREE.Material, THREE.Mesh[]>();
    for (const o of l) for (const m of ([] as THREE.Material[]).concat(o.material)) { if (!of.has(m)) of.set(m, []); of.get(m)!.push(o); }
    for (const [m, users] of of) {
      const k = known(r, m); for (const p of k.programs?.values() ?? []) { while (!p.isReady()) yield true; p.getUniforms(); yield; }
      // each picture is looked up when it is its turn: by then a street may be out of reach and its boards gone, or a board has changed to its large picture
      const maps = function* () { for (const q in m) yield (m as unknown as Record<string, unknown>)[q]; for (const [q, u] of Object.entries(k.uniforms ?? {})) if (!(q in m)) yield u?.value; };
      for (const t of maps() as Iterable<THREE.Texture>) if (t?.isTexture && t.version && !t.isRenderTargetTexture && !seen.has(t) && users.some(here)) { seen.add(t); r.initTexture(t); yield; }
    }
    for (let i = 0; i < l.length; ) { const some: THREE.Mesh[] = []; for (let n = 0; i < l.length && n < 40000 && some.length < 24; i++) if (here(l[i])) { some.push(l[i]); n += l[i].geometry.attributes.position?.count ?? 0; } if (some.length) this.touch(some); yield; }
  }
  /** Draws one triangle of each thing into a picture nobody sees, which takes its points to the graphics card. */
  private touch(l: THREE.Mesh[]) {
    const { r, scene, cam } = this.e, undo: (() => void)[] = [], set = (o: any, k: string, v: unknown) => { const was = o[k]; if (was !== v) { o[k] = v; undo.push(() => { o[k] = was; }); } }, sm = r.shadowMap, had = r.getRenderTarget(), cut = new Set<THREE.BufferGeometry>();
    for (const o of l) { for (let q: THREE.Object3D | null = o; q; q = q.parent) set(q, 'visible', true); set(o.layers, 'mask', this.eye.layers.mask); set(o, 'frustumCulled', false); if ((o as THREE.InstancedMesh).isInstancedMesh && !(o as THREE.InstancedMesh).count) set(o, 'count', 1); const g = o.geometry; if (cut.has(g)) continue; cut.add(g); const { start, count } = g.drawRange; g.setDrawRange(0, 3); undo.push(() => g.setDrawRange(start, count)); }
    set(sm, 'autoUpdate', false); set(stage, 'raw', true); set(scene, 'matrixWorldAutoUpdate', false); this.eye.position.copy(cam.position);
    try { r.setRenderTarget(this.to); r.render(scene, this.eye); } finally { r.setRenderTarget(had); for (const f of undo.reverse()) f(); }
  }
}
