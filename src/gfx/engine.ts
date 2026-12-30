import * as THREE from 'three';
import { beam, cone } from './beam';
import { G, letGo, makeNoise, thin } from './shared';
import { LightGrid, type Lamp } from './lightgrid';
import { Post } from './post';
import { Sky } from '../world/sky';
import { City } from '../world/city';
import { Character } from '../char/character';

export type Quality = 'lite' | 'low' | 'medium' | 'high';
/** 'lite' is for laptops with built-in graphics such as an i3: nothing in it is allowed to cost more than the budget in README. */
const Q = { lite: { dpr: 0.8, msaa: 0, ao: false, refl: 0, shadow: 768, range: 125, detail: 34 }, low: { dpr: 0.8, msaa: 0, ao: false, refl: 0, shadow: 1024, range: 150, detail: 55 }, medium: { dpr: 1, msaa: 2, ao: true, refl: 0, shadow: 1536, range: 210, detail: 80 }, high: { dpr: 1.5, msaa: 4, ao: true, refl: 0.5, shadow: 2048, range: 280, detail: 105 } };

/** Renderer, sky, city and light, plus the frame itself. */
export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(58, 1, 0.08, 1200); grid!: LightGrid; post!: Post; sky!: Sky; city = new City(); quality: Quality = 'high'; time = 0; extra: Lamp[] = []; /** lamps of the landmark the player is at */ far: Lamp[] = []; mirrorY = 0.02; water = false;
  private refl?: THREE.WebGLRenderTarget; private rcam = new THREE.PerspectiveCamera(); private tl = new THREE.TextureLoader(); spot = new THREE.SpotLight(0xffaa66, 0, 26, cone, 0.5, 1.6); private spotLamp: Lamp | null = null; private aniso = 4; private nth = 0; dprScale = 1; sized = false; touch = false; hideInRefl: THREE.Object3D[] = [];
  /** soft light beside the camera in close-ups, so faces read against the street */
  key = new THREE.PointLight(0xffd2a0, 0, 4.5, 1.6);
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.shadowMap.enabled = true; G.small = (navigator as { deviceMemory?: number }).deviceMemory! <= 4; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.info.autoReset = false; this.aniso = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    this.key.position.set(0, -50, 0); this.scene.add(this.key); this.cam.layers.enable(1); G.noise.value = makeNoise(); this.grid = new LightGrid(); this.post = new Post(this.r); this.sky = new Sky(this.r, this.scene); this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.bias = -0.002; this.spot.shadow.normalBias = 0.03; this.spot.shadow.camera.near = 0.3; this.scene.add(this.spot, this.spot.target); beam.sun = this.sky.sun.shadow.getFrustum(); beam.lamp = this.spot.shadow.getFrustum();
    // things on layer 1 are too small or far to show in a wet road, but their shadows, made during the mirror pass, are still needed
    for (const s of [this.sky.sun.shadow, this.spot.shadow] as THREE.LightShadow[]) { const up = s.updateMatrices.bind(s); s.updateMatrices = (l: THREE.Light) => { this.rcam.layers.enable(1); up(l); }; }
  }
  private pics = new Map<string, THREE.Texture>();
  /** A photo from public/tex. Asking twice gives the same one. */
  tex = (n: string, rep = true, srgb = true) => { const key = `${n} ${rep} ${srgb}`, had = this.pics.get(key); if (had) return had; /* a canvas would lose the colour under see-through parts */ const t = this.tl.load(`tex/${n}.webp`, (v) => { if (n !== 'leaves') (v as THREE.Texture).image = thin(v.image as HTMLImageElement); }); t.onUpdate = letGo; this.pics.set(key, t); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.aniso; return t; };
  async load() { await this.city.load(this.tex); this.scene.add(this.city.root); }
  /**
   * Done once under the loading screen, so that the first look at the river, the highway or the hills does not stop the game: every shader is made, all of them side by side,
   * and every picture and shape goes to the graphics card. For that everything is drawn once, one triangle of each thing, into a picture nobody sees.
   */
  async warm(focus: THREE.Vector3) {
    const r = this.r, s = this.scene, to = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: this.post.scene.samples }), old: (() => void)[] = [], lit = new Set<THREE.Object3D>(), cut = new Set<THREE.BufferGeometry>();
    this.sky.update(focus); this.cam.updateMatrixWorld(); r.setRenderTarget(to); r.compile(s, this.cam); r.setRenderTarget(null); type P = { isReady(): boolean; usedTimes: number };
    for (const t = performance.now(); performance.now() - t < 40000 && !(r.info.programs as unknown as P[]).every((p) => p.isReady()); ) await new Promise((q) => setTimeout(q, 20));
    // a shader goes with the last thing that uses it, and would have to be made again at the next street of its kind
    for (const p of r.info.programs as unknown as P[]) p.usedTimes++;
    // a hidden group with a lamp in it stays hidden: with another number of lamps every shader would be a different one
    s.traverse((o) => { if ((o as THREE.Light).isLight) for (let q: THREE.Object3D | null = o; q; q = q.parent) lit.add(q); });
    s.traverse((o) => { const { visible, frustumCulled } = o, m = o as THREE.InstancedMesh, g = m.geometry; if (!visible && !lit.has(o)) { o.visible = true; old.push(() => { o.visible = visible; }); } if (!g) return; o.frustumCulled = false; old.push(() => { o.frustumCulled = frustumCulled; }); if (m.isInstancedMesh && !m.count) { m.count = 1; old.push(() => { m.count = 0; }); } if (!cut.has(g)) { cut.add(g); const { start, count } = g.drawRange; g.setDrawRange(0, 3); old.push(() => g.setDrawRange(start, count)); } });
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(to); r.render(s, this.cam); r.setRenderTarget(null); r.shadowMap.autoUpdate = auto; for (const f of old) f(); to.dispose();
  }
  setQuality(q: Quality) { this.quality = q; const s = Q[q], lite = q === 'lite'; this.city.lite = lite; this.city.plain(lite); Character.scale = lite ? 1.9 : 1; this.spot.castShadow = q === 'medium' || q === 'high'; this.city.range = s.range; this.city.detail = s.detail; this.sky.sun.shadow.mapSize.set(s.shadow, s.shadow); this.sky.sun.shadow.map?.dispose(); (this.sky.sun.shadow as any).map = null; this.resize(); }
  resize(w = innerWidth, h = innerHeight) { this.sized = true; const s = Q[this.quality], d = Math.min(devicePixelRatio || 1, this.touch ? s.dpr + 0.5 : s.dpr) * this.dprScale; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const W = Math.max(2, Math.floor(w * d)), H = Math.max(2, Math.floor(h * d)); this.post.resize(W, H, s.msaa, s.ao, this.quality === 'lite'); G.res.value.set(W, H); this.refl?.dispose(); this.refl = undefined; if (s.refl) this.refl = new THREE.WebGLRenderTarget(Math.floor(W * s.refl), Math.floor(H * s.refl), { type: THREE.HalfFloatType }); G.refl.value = this.refl?.texture ?? null; }
  /** one frame; focus is the player */
  frame(dt: number, focus: THREE.Vector3) {
    this.time += dt; G.time.value = this.time; const r = this.r; r.info.reset(); this.sky.update(focus); this.post.comp.uniforms.day.value = 1 - this.sky.night; this.city.update(focus.x, focus.z); this.city.far.take(r, (this.city.mats.leaf as THREE.MeshStandardMaterial).map!, (this.city.mats.bark as THREE.MeshStandardMaterial).map!);
    // the closest lamp becomes a real light with shadows, the rest live in the light grid
    let best: Lamp | null = null, bd = 1e9; const all = this.far.length ? this.far : this.city.lamps; if (this.sky.night > 0.2) for (const l of all) if (l.y > (this.sky.room ? 2.65 : this.far.length ? 3.5 : 5)) { const d = Math.hypot(l.x - focus.x, l.z - focus.z); if (d < bd && !l.flicker) { bd = d; best = l; } } if (this.spotLamp && best && this.spotLamp !== best && all.includes(this.spotLamp)) { const d = Math.hypot(this.spotLamp.x - focus.x, this.spotLamp.z - focus.z); if (d < bd + 3) best = this.spotLamp; }
    if (best !== this.spotLamp) { if (this.spotLamp) { this.spotLamp.w = Math.min(1, this.spotLamp.w + dt * 3); if (this.spotLamp.w >= 1 || !all.includes(this.spotLamp)) this.spotLamp = null; } if (!this.spotLamp && best) { this.spotLamp = best; } } else if (best) best.w = Math.max(0.12, best.w - dt * 3);
    if (this.spotLamp) { const l = this.spotLamp; this.spot.position.set(l.x, l.y - 0.15, l.z); this.spot.target.position.set(l.x, 0, l.z + 0.01); this.spot.color.copy(l.color); this.spot.intensity = (this.sky.room ? 32 : 210) * (1 - l.w) * this.sky.night; } else this.spot.intensity = 0; this.spot.shadow.autoUpdate = this.spot.intensity > 0;
    { const p = this.spot.position; beam.on = this.spot.shadow.autoUpdate && this.spot.castShadow; beam.x = p.x; beam.y = p.y; beam.z = p.z; beam.ex = focus.x; beam.ez = focus.z; beam.reach = 5 / G.fogDensity.value; beam.small = this.sky.night < 0.6 ? 1e4 : 24; }
    this.grid.render(r, [...this.extra, ...this.far, ...this.city.lamps], focus.x, focus.z, this.sky.night, this.time);
    this.cam.updateMatrixWorld(); this.city.cull(this.cam, focus.x, focus.z);
    const pool = this.water ? null : this.city.pool, mirror = this.refl && (this.water || pool !== null || G.wet.value > 0.1); G.reflOn.value = 0; const sc = r.shadowMap; this.nth = (this.nth + 1) % 6; sc.autoUpdate = this.quality !== 'lite' || this.nth % 3 === 0; /* moonlight is faint: its shadows may be a frame old */ this.sky.sun.shadow.autoUpdate = this.quality === 'lite' || this.sky.night < 0.6 || this.nth % 2 === 0;
    if (mirror) this.mirror(pool ?? this.mirrorY); G.reflOn.value = mirror ? 1 : 0; r.setRenderTarget(this.post.scene); r.clear(); r.render(this.scene, this.cam); this.post.render(this.cam, this.time);
  }
  /** Point the close-up light at a face, or turn it off. */
  keyLight(face: THREE.Vector3 | null, dt: number) {
    const n = this.sky.night, k = this.key; if (face) { const f = face.clone().sub(this.cam.position), L = f.length(); if (L > 5) face = null; else { f.setY(0).normalize(); k.position.copy(face).addScaledVector(f, -0.95).add(new THREE.Vector3(f.z * 0.85, 0.5, -f.x * 0.85)); k.color.setRGB(1, 0.86 - 0.12 * n, 0.68 - 0.22 * n); } }
    k.intensity += ((face ? 2.9 - 1.1 * n : 0) - k.intensity) * Math.min(1, dt * 8);
  }
  private mirror(Y: number) { const c = this.rcam, m = this.cam; m.updateMatrixWorld(); c.copy(m, false); c.layers.set(0); const e = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld), f = new THREE.Vector3(0, 0, -1).applyQuaternion(m.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(m.quaternion); const y2 = 2 * Y; c.position.set(e.x, -e.y + y2, e.z); c.up.set(-u.x, u.y, -u.z); c.up.set(u.x, -u.y, u.z).negate(); c.lookAt(e.x + f.x, -e.y + y2 - f.y, e.z + f.z); c.updateMatrixWorld(); c.projectionMatrix.copy(m.projectionMatrix);
    // clip everything under the ground
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y - 0.01).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    G.reflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(c.matrixWorldInverse); const hid: THREE.Object3D[] = []; for (const o of this.hideInRefl) if (o.visible) { o.visible = false; hid.push(o); }
    G.refl.value = G.noise.value; this.r.setRenderTarget(this.refl!); this.r.clear(); beam.mirror = true; this.r.render(this.scene, c); beam.mirror = false; G.refl.value = this.refl!.texture; this.r.shadowMap.autoUpdate = false; for (const o of hid) o.visible = true; }
}
