import * as THREE from 'three';
import { stage } from './arena';
import { agree, beam, cone, fixed } from './beam';
import { aside } from './behind';
import { G, letGo, makeNoise, thin } from './shared';
import { air, lean, sunAt } from './lean';
import { LightGrid, type Lamp } from './lightgrid';
import { photo } from './pics';
import { Post } from './post';
import { Prep } from './prep';
import { Sky } from '../world/sky';
import { City } from '../world/city';
import { Character } from '../char/character';

export type Quality = 'lite' | 'low' | 'medium' | 'high';
/** 'lite' is for laptops with built-in graphics such as an i3: nothing in it is allowed to cost more than the budget in README. */
const Q = { lite: { dpr: 0.8, msaa: 0, ao: false, refl: 0, shadow: 768, range: 125, detail: 34 }, low: { dpr: 0.8, msaa: 0, ao: false, refl: 0, shadow: 1024, range: 150, detail: 55 }, medium: { dpr: 1, msaa: 2, ao: true, refl: 0, shadow: 1536, range: 210, detail: 80 }, high: { dpr: 1.5, msaa: 4, ao: true, refl: 0.5, shadow: 2048, range: 280, detail: 105 } };
const BUMPS = /^(shutter|asphalt|paver|dirt|grass|conc|bark)_n$/;
/** Qualities with the same number share their shaders. */
const kin = (q: Quality) => ({ lite: 0, low: 1, medium: 2, high: 2 })[q];

/** Renderer, sky, city and light, plus the frame itself. */
export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(58, 1, 0.08, 1200); grid!: LightGrid; post!: Post; sky!: Sky; city = new City(); quality: Quality = 'high'; /** what was asked for. `quality` follows as soon as its shaders are there */ want: Quality = 'high'; time = 0; extra: Lamp[] = []; /** lamps of the landmark the player is at */ far: Lamp[] = []; mirrorY = 0.02; water = false;
  private refl?: THREE.WebGLRenderTarget; private rcam = new THREE.PerspectiveCamera(); spot = new THREE.SpotLight(0xffaa66, 0, 26, cone, 0.5, 1.6); private spotLamp: Lamp | null = null; private aniso = 4; private nth = 0; prep = new Prep(this); dprScale = 1; sized = false; touch = false; hideInRefl: THREE.Object3D[] = [];
  /** soft light beside the camera in close-ups, so faces read against the street */
  key = new THREE.PointLight(0xffd2a0, 0, 4.5, 1.6); /** the bulb of the tapri. These are all the lamps three.js knows about: with one more or less, every shader would have to be made again */ bulb = new THREE.PointLight(0xffb066, 4, 9, 1.8);
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.shadowMap.enabled = true; G.small = (navigator as { deviceMemory?: number }).deviceMemory! <= 4; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.info.autoReset = false; this.aniso = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    fixed(this.scene); stage.init(this.r, this.scene); for (const l of [this.key, this.bulb]) { l.position.set(0, -50, 0); this.scene.add(l); } this.cam.layers.enable(1); G.noise.value = makeNoise(); this.grid = new LightGrid(); this.post = new Post(this.r); this.sky = new Sky(this.r, this.scene); this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.bias = -0.002; this.spot.shadow.normalBias = 0.03; this.spot.shadow.camera.near = 0.3; this.scene.add(this.spot, this.spot.target); beam.sun = this.sky.sun.shadow.getFrustum(); beam.lamp = this.spot.shadow.getFrustum();
    // things on layer 1 are too small or far to show in a wet road, but their shadows, made during the mirror pass, are still needed
    for (const s of [this.sky.sun.shadow, this.spot.shadow] as THREE.LightShadow[]) { const up = s.updateMatrices.bind(s); s.updateMatrices = (l: THREE.Light) => { this.rcam.layers.enable(1); up(l); if (s === this.sky.sun.shadow) { sunAt(s.matrix); const p = s.camera.position; beam.at = Math.round(p.x / 2) + Math.round(p.z / 2) * 8192; beam.sx = p.x; beam.sz = p.z; } }; }
  }
  private pics = new Map<string, THREE.Texture>(); /** starts on the lightest quality, which shows no bumps on the ground. Their pictures are fetched when a better one is chosen */ bare = false; private later: (() => void)[] = [];
  /** A photo from public/tex. Asking twice gives the same one. */
  tex = (n: string, rep = true, srgb = true) => { const key = `${n} ${rep} ${srgb}`, had = this.pics.get(key); if (had) return had; /* a canvas would lose the colour under see-through parts */ const url = `tex/${n}.webp`, t = new THREE.Texture(), put = (i: ImageBitmap | HTMLImageElement | HTMLCanvasElement) => { t.image = i; t.needsUpdate = true; }; const go = () => void photo(url, G.small && n !== 'leaves' ? 1024 : 0, true).then((i) => { if (i) put(i); else new THREE.ImageLoader().load(url, (v) => put(n === 'leaves' ? v : thin(v))); }); if (this.bare && BUMPS.test(n)) this.later.push(go); else go(); t.onUpdate = letGo; this.pics.set(key, t); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.aniso; return t; };
  async load() { const map = this.city.load(this.tex); /* while the map is on its way: the light of the sky, which every shader has to know about */ this.sky.update(new THREE.Vector3()); await map; this.scene.add(this.city.root); }
  /** During the game the shaders of the new quality are made first, while the old ones are still in use. All of them at once, in the next picture, would stop it for many seconds. */
  setQuality(q: Quality) {
    const was = this.quality, rooms = this.city.furnished; this.want = q; if (this.prep.mode !== 'play' || kin(q) === kin(was)) { this.prep.then = null; this.turn(q, rooms); return; }
    this.look(q, false); this.prep.again(() => this.turn(q, false)); this.look(was, rooms); this.prep.settle();
  }
  /** All that the choice of a shader depends on. */
  private look(q: Quality, rooms: boolean) { const lite = q === 'lite'; if (!lite) for (const f of this.later.splice(0)) f(); lean(kin(q) < 2); this.city.lite = lite; this.city.plain(lite); this.city.furnish(rooms); this.spot.castShadow = kin(q) > 1; }
  private turn(q: Quality, rooms: boolean) { this.quality = q; const s = Q[q], lite = q === 'lite'; this.look(q, rooms); this.prep.windows(!lite); Character.scale = lite ? 1.9 : 1; this.city.range = s.range; this.city.detail = s.detail; this.sky.sun.shadow.mapSize.set(s.shadow, s.shadow); this.sky.sun.shadow.map?.dispose(); (this.sky.sun.shadow as any).map = null; this.resize(); }
  resize(w = innerWidth, h = innerHeight) { this.sized = true; const s = Q[this.quality], d = Math.min(devicePixelRatio || 1, this.touch ? s.dpr + 0.5 : s.dpr) * this.dprScale; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const W = Math.max(2, Math.floor(w * d)), H = Math.max(2, Math.floor(h * d)); this.post.resize(W, H, s.msaa, s.ao, this.quality === 'lite'); G.res.value.set(W, H); this.refl?.dispose(); this.refl = undefined; if (s.refl) this.refl = new THREE.WebGLRenderTarget(Math.floor(W * s.refl), Math.floor(H * s.refl), { type: THREE.HalfFloatType }); G.refl.value = this.refl?.texture ?? null; }
  /** Waits until the graphics card is through with all it was asked for so far, or for `most` milliseconds. */
  async caught(most = 3000) { const gl = this.r.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); for (const t = performance.now(); performance.now() - t < most; ) { await new Promise((q) => setTimeout(q, 8)); if (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.UNSIGNALED) break; } gl.deleteSync(s); }
  /** one frame; focus is the player */
  frame(dt: number, focus: THREE.Vector3) {
    this.prep.swap(); agree(); this.time += dt; G.time.value = this.time; G.frame++; const r = this.r; r.info.reset(); this.sky.update(focus); this.post.comp.uniforms.day.value = 1 - this.sky.night; this.city.update(focus.x, focus.z); this.city.far.take(r, (this.city.mats.leaf as THREE.MeshStandardMaterial).map!, (this.city.mats.bark as THREE.MeshStandardMaterial).map!);
    // the closest lamp becomes a real light with shadows, the rest live in the light grid
    let best: Lamp | null = null, bd = 1e9; const all = this.far.length ? this.far : this.city.lamps; if (this.sky.night > 0.2) for (const l of all) if (l.y > (this.sky.room ? 2.65 : this.far.length ? 3.5 : 5)) { const d = Math.hypot(l.x - focus.x, l.z - focus.z); if (d < bd && !l.flicker) { bd = d; best = l; } } if (this.spotLamp && best && this.spotLamp !== best && all.includes(this.spotLamp)) { const d = Math.hypot(this.spotLamp.x - focus.x, this.spotLamp.z - focus.z); if (d < bd + 3) best = this.spotLamp; }
    if (best !== this.spotLamp) { if (this.spotLamp) { this.spotLamp.w = Math.min(1, this.spotLamp.w + dt * 3); if (this.spotLamp.w >= 1 || !all.includes(this.spotLamp)) this.spotLamp = null; } if (!this.spotLamp && best) { this.spotLamp = best; } } else if (best) best.w = Math.max(0.12, best.w - dt * 3);
    if (this.spotLamp) { const l = this.spotLamp; this.spot.position.set(l.x, l.y - 0.15, l.z); this.spot.target.position.set(l.x, 0, l.z + 0.01); this.spot.color.copy(l.color); this.spot.intensity = (this.sky.room ? 32 : 210) * (1 - l.w) * this.sky.night; } else this.spot.intensity = 0; this.spot.shadow.autoUpdate = this.spot.intensity > 0;
    { const p = this.spot.position; beam.on = this.spot.shadow.autoUpdate && this.spot.castShadow; beam.x = p.x; beam.y = p.y; beam.z = p.z; beam.ex = focus.x; beam.ez = focus.z; beam.reach = 5 / G.fogDensity.value; beam.small = this.sky.night < 0.6 ? 1e4 : 24; const s = this.sky.sun, d = s.position, t = s.target.position; aside.shadow = this.sky.night < 0.6 ? Math.min(7, Math.hypot(d.x - t.x, d.z - t.z) / Math.max(0.1, d.y - t.y)) : 1.6; }
    this.grid.render(r, [...this.extra, ...this.far, ...this.city.lamps], focus.x, focus.z, this.sky.night, this.time, /* in turn with the shadows */ this.quality === 'lite' ? this.nth % 3 !== 0 : this.quality === 'low' && this.nth % 2 === 0, this.extra, /* the real lamp above the player takes over slowly from its light in here */ this.spotLamp?.w ?? 1);
    this.cam.updateMatrixWorld(); this.city.cull(this.cam, focus.x, focus.z);
    const pool = this.water ? null : this.city.pool, mirror = this.refl && (this.water || pool !== null || G.wet.value > 0.1); G.reflOn.value = 0; const sc = r.shadowMap; this.nth = (this.nth + 1) % 6; sc.autoUpdate = this.quality !== 'lite' || this.nth % 3 === 0; /* moonlight is faint: its shadows may be a frame old */ this.sky.sun.shadow.autoUpdate = this.quality === 'lite' || this.sky.night < 0.6 || this.nth % 2 === 0;
    if (mirror) this.mirror(pool ?? this.mirrorY); G.reflOn.value = mirror ? 1 : 0; if (G.lean) air(this.scene, this.sky.sun, this.sky.hemi, this.spot, this.key, this.bulb); r.setRenderTarget(this.post.scene); r.clear(); this.scene.matrixWorldAutoUpdate = !mirror; /* nothing has moved since the mirror */ r.render(this.scene, this.cam); this.scene.matrixWorldAutoUpdate = true; this.post.drawn(); this.post.render(this.cam, this.time); this.prep.step();
  }
  /** A flame close by, not in the scene: a lamp of its own would have every shader made again, which stops the game for seconds. So the light for faces moves there while it burns. */
  flame: THREE.PointLight | null = null; private burn = 0; private soft = this.key.clone();
  /** Point the close-up light at a face, or turn it off. */
  keyLight(face: THREE.Vector3 | null, dt: number) {
    const n = this.sky.night, k = this.key, s = this.soft, q = this.flame; if (face) { const f = face.clone().sub(this.cam.position), L = f.length(); if (L > 5) face = null; else { f.setY(0).normalize(); s.position.copy(face).addScaledVector(f, -0.95).add(new THREE.Vector3(f.z * 0.85, 0.5, -f.x * 0.85)); s.color.setRGB(1, 0.86 - 0.12 * n, 0.68 - 0.22 * n); } }
    s.intensity += ((face ? 2.9 - 1.1 * n : 0) - s.intensity) * Math.min(1, dt * 8); this.burn = q ? this.burn + (Math.min(1, q.intensity / 0.7) - this.burn) * Math.min(1, dt * 30) : 0;
    const b = this.burn, to = q ?? s, mix = THREE.MathUtils.lerp; k.position.lerpVectors(s.position, to.position, b); k.color.lerpColors(s.color, to.color, b); k.intensity = mix(s.intensity, to.intensity, b); k.distance = mix(s.distance, to.distance, b); k.decay = mix(s.decay, to.decay, b);
  }
  private mirror(Y: number) { const c = this.rcam, m = this.cam; m.updateMatrixWorld(); c.copy(m, false); c.layers.set(0); const e = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld), f = new THREE.Vector3(0, 0, -1).applyQuaternion(m.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(m.quaternion); const y2 = 2 * Y; c.position.set(e.x, -e.y + y2, e.z); c.up.set(-u.x, u.y, -u.z); c.up.set(u.x, -u.y, u.z).negate(); c.lookAt(e.x + f.x, -e.y + y2 - f.y, e.z + f.z); c.updateMatrixWorld(); c.projectionMatrix.copy(m.projectionMatrix);
    // clip everything under the ground
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y - 0.01).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    G.reflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(c.matrixWorldInverse); const hid: THREE.Object3D[] = []; for (const o of this.hideInRefl) if (o.visible) { o.visible = false; hid.push(o); }
    G.refl.value = G.noise.value; this.r.setRenderTarget(this.refl!); this.r.clear(); beam.mirror = true; this.r.render(this.scene, c); beam.mirror = false; G.refl.value = this.refl!.texture; this.r.shadowMap.autoUpdate = false; for (const o of hid) o.visible = true; }
}
