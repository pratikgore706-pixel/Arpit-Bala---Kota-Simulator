import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { G, letGo, lit } from '../gfx/shared';
import { photo } from '../gfx/pics';
import { ease } from '../gfx/slices';
import { own, person, shade, smooth } from '../gfx/beam';
import { base, cadence, mixPose, POSES, type Pose } from './pose';

const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), e1 = new THREE.Euler();
type Tpl = { scene: THREE.Object3D };
const cache = new Map<string, Promise<Tpl>>();
/**
 * What makes people cheaper to draw, worked out once by `tools/light_people.mjs`: the skin under a T-shirt is left out, and people further away get lighter index lists, one that looks the same at arm's length and two rougher ones.
 * They share the points of the full mesh. Without the file, or for a model that has changed since, everyone is drawn in full.
 */
type Light = Record<string, Record<string, { of: [number, number]; cut?: number[]; light: (number[] | null)[] }>>;
const LODS = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry[]>(); let lists: Promise<{ head: Light; data: Uint8Array } | null> | undefined;
const light = () => (lists ??= fetch('data/people.bin').then(async (r) => { const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Light, data: new Uint8Array(b, 4 + n) }; }).catch(() => null));
async function lighten(scene: THREE.Object3D, n: string) {
  const l = await light(), all = l?.head[n] ?? {}, read = (g: THREE.BufferGeometry, [at, bytes, count]: number[]) => { const k = g.attributes.position.count > 65535 ? new Uint32Array(count) : new Uint16Array(count); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(k.buffer), count, k.BYTES_PER_ELEMENT, l!.data.subarray(at, at + bytes)); return new THREE.BufferAttribute(k, 1); }; let old = !l;
  for (const [name, q] of Object.entries(all)) {
    const g = (scene.getObjectByName(name) as THREE.Mesh | undefined)?.geometry; if (!g) { old = true; continue; } if (q.cut) { if (g.index!.count === q.cut[3]) g.setIndex(read(g, q.cut)); else old = true; } if (g.attributes.position.count !== q.of[0] || g.index!.count !== q.of[1]) { old = true; continue; }
    LODS.set(g, [g, ...q.light.map((i, at) => { if (!i) return g; const k = new THREE.BufferGeometry(); for (const a in g.attributes) k.setAttribute(a, g.attributes[a]); if (!at) { k.morphAttributes = g.morphAttributes; k.morphTargetsRelative = g.morphTargetsRelative; } k.setIndex(read(g, i)); return k; })]);
  }
  if (old) console.warn(`${n}: run tools/light_people.mjs again`);
}
/** In the files each piece of clothing has its points in a grid of its own size, and its own copy of the bones that knows this size. The size goes to the piece, so that one set of bones fits all of them. */
function oneSkeleton(scene: THREE.Object3D) {
  let k: THREE.Skeleton | null = null; scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const s = m.skeleton; if (!k) { k = s; return; } if (s === k || s.bones.length !== k.bones.length || s.bones.some((b, i) => b !== k!.bones[i])) return;
    const size = k.boneInverses[0].clone().invert().multiply(s.boneInverses[0]); if (k.boneInverses.every((b, i) => { const a = m1.multiplyMatrices(b, size).elements, e = s.boneInverses[i].elements; return a.every((v, j) => Math.abs(v - e[j]) < 1e-5); })) m.bind(k, size.multiply(m.bindMatrix)); });
}
const AROUND = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
/** Photos of people come through the second thread, at half size for computers with little memory. */
const pictures = { isImageBitmapLoader: true, load(url: string, ok: (i: unknown) => void, _: unknown, no: (e: unknown) => void) { void photo(url, G.small ? 512 : 0).then((i) => (i ? ok(i) : new THREE.ImageLoader().load(url, ok, undefined, no))); } };
const photos = (p: any) => ({ name: 'EXT_texture_webp', loadTexture: (i: number) => p.loadTextureImage(i, p.json.textures[i].extensions?.EXT_texture_webp?.source ?? p.json.textures[i].source, pictures) as Promise<THREE.Texture> });
/** The files have weights that add up to one. three.js would go over each corner to make sure. */
THREE.SkinnedMesh.prototype.normalizeSkinWeights = () => { /* nothing to do */ };
export const loadChar = (n: string) => { let p = cache.get(n); if (!p) { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.register(photos); void light(); p = l.loadAsync(`models/${n}.glb`).then(async (g) => { await lighten(g.scene, n); await ease(); oneSkeleton(g.scene); const seen = new Map<THREE.Material, THREE.Material>(); g.scene.traverse((o: any) => { if (!o.isMesh) return; o.castShadow = !/eye|teeth|tongue|hair$|beard|frame|lens/.test(o.name); o.receiveShadow = true; if (o.isSkinnedMesh) o.boundingSphere = AROUND; const m = o.material as THREE.MeshStandardMaterial; if (!seen.has(m)) { for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture) (v as THREE.Texture).onUpdate = letGo; if (m.alphaTest > 0) { m.alphaToCoverage = true; m.alphaTest = /beard/.test(m.name) ? (/warden|pappu/.test(n) ? 0.5 : 0.2) : 0.35; m.roughness = 0.9; m.envMapIntensity = 0.3; m.color.multiply(/hairc/.test(m.name) ? new THREE.Color(0.72, 0.68, 0.7) : new THREE.Color(0.8, 0.66, 0.56)); } if (m.name === 'skin') { m.roughness = 0.52; m.normalScale?.set(0.7, 0.7); } if (m.name === 'teeth') { m.color.multiplyScalar(0.3); m.envMapIntensity = 0.2; } if (m.name === 'tongue') m.color.multiplyScalar(0.45); if (m.name === 'lens') { m.color.setRGB(0.012, 0.022, 0.06); m.roughness = 0.08; m.metalness = 0.35; m.envMapIntensity = 1.0; } seen.set(m, lit(m, { skin: m.name === 'skin' })); } }); return { scene: g.scene }; }); cache.set(n, p); } return p; };

const FROM: Record<string, [number, number, number]> = { stud1_lo: [0.055, 0.36, 0.16], girl1_lo: [0.055, 0.36, 0.16], stud2_lo: [0.58, 0.33, 0.07], golu_lo: [0.58, 0.33, 0.07] }, CLOTH = ['#b23a2e', '#2f5d8c', '#e8e2d2', '#7a4a86', '#d98f2b', '#3f7f7a', '#c2577a', '#3a3f4a', '#8aa04a', '#9fb7cc'], dyed = new Map<string, THREE.Material>();
/** Gives a passer-by a shirt colour of their own. */
export function dress(ch: Character, model: string, k: number) { const a = FROM[model]; if (!a) return; ch.meshes.traverse((o: any) => { if (!o.isMesh || o.material.name !== 'tee') return; const id = model + (k % CLOTH.length); let m = dyed.get(id); if (!m) { m = o.material.clone() as THREE.Material; m.userData = { from: new THREE.Color(...a), to: new THREE.Color(CLOTH[k % CLOTH.length]) }; lit(m, { tint: true }); dyed.set(id, m); } o.material = m; }); }
/** One of each kind of person, for their shaders. */
export const oneOfEach = () => Promise.all([...cache].map(async ([n, p]) => { const ch = { meshes: SkeletonUtils.clone((await p).scene) } as Character; dress(ch, n, 0); return ch.meshes; }));
export type Hold = { l?: THREE.Vector3; r?: THREE.Vector3; fl?: THREE.Vector3; fr?: THREE.Vector3; hip?: THREE.Vector3; lean?: number; w: number; /** where the elbows point, as out, up, forward */ pole?: [number, number, number]; /** how closed the hands are; without it they grip */ curl?: number };
const LIMB = ['upperarm01', 'lowerarm01', 'wrist'] as const, LEG = ['upperleg01', 'lowerleg01', 'foot'] as const;

/**
 * All clothes of a person hang on the same bones. three.js would work out and send those once for each piece, and again for every picture in which the person has moved.
 * Here they are kept by where they are in the person and not in the world, so there is only something to do when the pose changes.
 */
class Bones extends THREE.Skeleton { at: THREE.Matrix4[] = []; fresh = true; update() { if (!this.fresh) return; this.fresh = false; const o = this.boneMatrices as Float32Array; for (let i = 0; i < this.at.length; i++) m1.multiplyMatrices(this.at[i], this.boneInverses[i]).toArray(o, i * 16); if (this.boneTexture) this.boneTexture.needsUpdate = true; } }
const inWorld = THREE.Object3D.prototype.updateMatrixWorld;
/** Only bones that carry something have to know where in the world they are. Whoever asks for another one uses `joint`. */
function ifSeen(this: THREE.Object3D, force?: boolean) { if (this.visible) inWorld.call(this, force); }
/** Hides bones that carry nothing, so that nobody looks through them for things to draw: there are far more bones than things in the streets. */
function carry(b: THREE.Bone) { const add = b.add; b.visible = false; b.add = function (...l) { for (let q: THREE.Object3D | null = b; q && (q as THREE.Bone).isBone; q = q.parent) q.visible = true; return add.apply(b, l); }; }

/** A posable person. All motion is computed, there are no recorded clips. */
export class Character {
  obj = new THREE.Group(); bones: Record<string, THREE.Bone> = {}; rest: Record<string, THREE.Vector3> = {}; parent: Record<string, string | null> = {}; order: string[] = [];
  pos: Record<string, THREE.Vector3> = {}; q: Record<string, THREE.Quaternion> = {}; pose: Pose = base(); private tgt: Pose = base(); act = 'idle'; a = 0; speed = 0; phase = 0; turn = 0; t = 0; seed = 0; drunk = 0; look: THREE.Vector3 | null = null; private lookY = 0; private lookP = 0; hold: Hold = { w: 0 }; blend = 9;
  /** small changes added to the pose, for two people who touch */ mod: Partial<Pose> | null = null; private morphs: { m: THREE.Mesh; d: Record<string, number> }[] = []; private blinkT = 2; rag: Ragdoll | null = null; recover = 0; private restHip = 0.93; private toe = 0.17; meshes: THREE.Object3D; lastQ: Record<string, THREE.Quaternion> = {}; mouth = 0; /** sunglasses on or off, for those who own a pair */ private cool = true; get shades() { return this.cool; } set shades(v: boolean) { if (v !== this.cool) { this.cool = v; this.lodAt = -1; } } private parts: { m: THREE.SkinnedMesh; cast: boolean; fine: number; eyewear: boolean; /** hidden in the head for all who do not see the face */ inner: boolean; g?: THREE.BufferGeometry[] }[] = []; /** every bone, what it hangs on, and its place in the person */ private tree: { b: THREE.Bone; up: THREE.Matrix4; at: THREE.Matrix4 }[] = []; private sets: Bones[] = []; private faced = true; private lodAt = -1; private loose = false; noShadow = false;
  constructor(tpl: Tpl, public name: string) {
    this.meshes = SkeletonUtils.clone(tpl.scene); this.obj.add(this.meshes); this.meshes.updateMatrixWorld(true); this.seed = Math.random() * 10; const sets = this.sets, at = new Map<THREE.Object3D, THREE.Matrix4>(); this.obj.updateMatrixWorld = ifSeen;
    this.meshes.traverse((o: any) => { if (o.isBone) { const p = o.parent?.isBone ? o.parent.name : null; this.bones[o.name] = o; this.parent[o.name] = p; this.order.push(o.name); this.rest[o.name] = o.getWorldPosition(V()); this.pos[o.name] = V(); this.q[o.name] = new THREE.Quaternion(); const m = o.matrixWorld.clone(); this.tree.push({ b: o, up: at.get(o.parent) ?? o.parent.matrixWorld.clone(), at: m }); at.set(o, m); o.updateMatrixWorld = ifSeen; } if (o.isMesh && o.morphTargetDictionary) this.morphs.push({ m: o, d: o.morphTargetDictionary }); if (o.isSkinnedMesh) { const k = o.skeleton as THREE.Skeleton; let s = sets.find((q) => q.bones.length === k.bones.length && k.bones.every((b, i) => b === q.bones[i] && k.boneInverses[i].equals(q.boneInverses[i]))); if (!s) sets.push((s = new Bones(k.bones, k.boneInverses))); o.skeleton = s; o.bindMatrixInverse.copy(o.matrixWorld).invert(); o.updateMatrixWorld = inWorld; o.updateMatrix(); o.matrixAutoUpdate = false; } if (o.isBone && !o.getObjectByProperty('isMesh', true)) carry(o);
      if (o.isMesh) { o.boundingSphere = AROUND; o.intersectsFrustum = person; o.onAfterShadow = smooth; this.parts.push({ m: o, g: LODS.get(o.geometry), cast: o.castShadow, eyewear: /^(lens|frame)/.test(o.name) || /^(lens|frame)/.test(o.parent?.name ?? ''), inner: /^eye_|teeth|tongue/.test(o.name), fine: /eye|teeth|tongue|lash/.test(o.name) ? 10 : /hair$|beard|frame|lens/.test(o.name) ? 24 : 1e9 }); } });
    for (const s of sets) s.at = s.bones.map((b) => at.get(b) ?? b.matrixWorld.clone()); this.restHip = this.rest['upperleg01_L'].y; this.toe = this.rest['toe1-1_L']?.z - this.rest['foot_L'].z || 0.15;
  }
  /** How much of a person is drawn at a distance: fewer triangles, then no lashes and loose hair, then no shadow. Far people are left out of road reflections (layer 1). */
  static scale = 1;
  lod(d: number) {
    if (d > 4) d *= Character.scale;
    const k = d < 3 ? 0 : d < 9 ? 1 : d < 13 ? 2 : d < 24 ? 3 : d < 30 ? 4 : 5; if (k === this.lodAt) return; this.lodAt = k; const g = k < 2 ? k : k === 2 ? 1 : k === 3 ? 2 : 3;
    for (const { m, cast, fine, eyewear, inner, g: l } of this.parts) { m.visible = (k < 2 || (k < 4 ? fine > 10 : fine > 24)) && (this.cool || !eyewear) && (this.faced || !inner); m.castShadow = cast && k < 5 && !this.noShadow; if (l) { m.geometry = m.userData.now = m.userData.shape = l[g]; m.userData.rough = l[g < 2 ? g + 1 : g]; } own(m); if (m.castShadow) shade(m, m.userData.rough ?? m.geometry); m.layers.set(k < 4 && fine > 24 ? 0 : 1); }
  }
  /** Eyes, teeth and tongue are left out for whoever stands behind this person. */
  face(eye: THREE.Vector3) { if (this.lodAt > 1) return; const p = this.obj.position, f = v1.set(0, 0, 1).applyQuaternion(this.q['head']).applyQuaternion(this.obj.quaternion), d = v2.set(eye.x - p.x, eye.y - p.y - 1.5, eye.z - p.z), on = d.length() < 0.6 || f.dot(d.normalize()) > -0.25; if (on !== this.faced) { this.faced = on; this.lodAt = -1; } }
  play(act: string, blend = 9) { if (this.act !== act) { this.act = act; this.a = 0; } this.blend = blend; return this; }
  private fk(b: string) { const p = this.parent[b]; if (p) this.pos[b].copy(this.rest[b]).sub(this.rest[p]).applyQuaternion(this.q[p]).add(this.pos[p]); }
  /** two-bone solve in character space */
  private limb(names: readonly string[], s: string, T: THREE.Vector3, pole: THREE.Vector3, leg: boolean) {
    const [a, b, c] = names.map((n) => n + s); const S = this.pos[a], l1 = this.rest[b].distanceTo(this.rest[a]), l2 = this.rest[c].distanceTo(this.rest[b]); const ax = v1.copy(T).sub(S); let d = ax.length(); const mx = (l1 + l2) * 0.998; if (d > mx) d = mx; if (d < Math.abs(l1 - l2) + 0.02) d = Math.abs(l1 - l2) + 0.02; ax.normalize();
    const p = v2.copy(pole).addScaledVector(ax, -pole.dot(ax)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); this.pos[b].copy(S).addScaledVector(ax, x).addScaledVector(p, h); this.pos[c].copy(S).addScaledVector(ax, d); this.aim(a, b, c, v3.crossVectors(p, ax).normalize(), leg, s);
  }
  aim(a: string, b: string, c: string, n: THREE.Vector3, leg: boolean, s: string) {
    const n0 = v4; if (leg) n0.set(1, 0, 0); else n0.crossVectors(v5.copy(this.rest[b]).sub(this.rest[a]), v6.copy(this.rest[c]).sub(this.rest[b])).normalize(); void s;
    const bas = (o: THREE.Matrix4, u: THREE.Vector3, nn: THREE.Vector3) => { const k = v6.copy(nn).addScaledVector(u, -nn.dot(u)).normalize(); const w = new THREE.Vector3().crossVectors(u, k); return o.makeBasis(u.clone(), k.clone(), w); };
    const seg = (x: string, y: string) => { const r = v5.copy(this.rest[y]).sub(this.rest[x]).normalize().clone(), t = v5.copy(this.pos[y]).sub(this.pos[x]).normalize().clone(); bas(m1, r, n0); bas(m2, t, n); this.q[x].setFromRotationMatrix(m2.multiply(m1.transpose())); }; seg(a, b); seg(b, c);
  }
  update(dt: number) {
    this.t += dt; this.a += dt; const run = this.act === 'run'; this.phase = (this.phase + cadence(this.speed, run) * dt) % 1; const T = Object.assign(this.tgt, base()); (POSES[this.act] ?? POSES.idle)(T, { t: this.t, phase: this.phase, speed: this.speed, turn: this.turn, seed: this.seed, a: this.a, drunk: this.drunk });
    if (this.drunk > 0) { T.cr += 0.18 * this.drunk * Math.sin(this.t * 1.1); T.cp += 0.12 * this.drunk * Math.sin(this.t * 0.8 + 1); T.hx += 0.06 * this.drunk * Math.sin(this.t * 1.1); T.nr += 0.25 * this.drunk * Math.sin(this.t * 0.9 + 2); }
    if (this.mod) for (const k in this.mod) T[k as keyof Pose] += this.mod[k as keyof Pose]!;
    this.blinkT -= dt; if (this.blinkT < 0.12) T.blink = 1; if (this.blinkT < 0) this.blinkT = 1.5 + Math.random() * 4; if (this.mouth > 0) { T.open = Math.max(T.open, 0.2 * Math.max(0, Math.sin(this.t * 13 + Math.sin(this.t * 7)) * 0.8 + 0.2 * Math.sin(this.t * 5.3))); this.mouth -= dt; }
    mixPose(this.pose, T, 1 - Math.exp(-this.blend * 1.6 * dt)); if (this.rag) { this.rag.apply(this); } else this.solve(this.pose, dt); this.commit(dt); const loose = !!this.rag || this.recover > 0; if (loose !== this.loose) { this.loose = loose; for (const p of this.parts) p.m.frustumCulled = !loose; } }
  private solve(p: Pose, dt: number) {
    const q = this.q, H = this.hold, w = H.w, hip = this.pos['root']; hip.copy(this.rest['root']); hip.x += p.hx; hip.y += p.hy; hip.z += p.hz; if (w > 0 && H.hip) hip.lerp(v1.copy(H.hip), w);
    const E = (x: number, y: number, z: number, o: THREE.Quaternion) => o.setFromEuler(e1.set(x, y, z, 'YXZ')); const lean = w * (H.lean ?? 0);
    E(p.hp + lean * 0.45, p.hyaw, p.hr, q['root']); this.fk('spine05'); const sp = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], rootQ = q['root'].clone(), ch = E(p.cp + p.hp * 0.3 + lean, p.cy, p.cr, q2).clone(); sp.forEach((b, i) => { this.fk(b); q[b].copy(rootQ).slerp(ch, (i + 1) / 5); });
    // look-at
    let ly = 0, lp = 0; if (this.look) { const t = v1.copy(this.look); this.obj.worldToLocal(t).sub(v2.set(0, this.rest['head'].y + p.hy, 0)); ly = Math.max(-1.1, Math.min(1.1, Math.atan2(t.x, t.z))); if (t.z < -0.2) ly *= 0.4; lp = Math.max(-0.4, Math.min(0.5, -Math.atan2(t.y, Math.hypot(t.x, t.z)))); } const k = 1 - Math.exp(-6 * dt); this.lookY += (ly - this.lookY) * k; this.lookP += (lp - this.lookP) * k;
    this.fk('neck01'); this.fk('head'); const hq = E(p.np + this.lookP + (lean > 0 ? -lean * 0.25 : 0), p.ny + this.lookY + p.cy * 0.35, p.nr + p.cr * 0.3, q['head']); q['neck01'].copy(q['spine01']).slerp(hq, 0.5); this.fk('head'); for (const b of ['jaw', 'eye_L', 'eye_R']) { q[b].copy(hq); }
    q1.setFromAxisAngle(v1.set(1, 0, 0), p.open * 0.17); q['jaw'].multiply(q1);
    for (const s of ['_L', '_R']) {
      const L = s === '_L', sg = L ? 1 : -1; q['clavicle' + s].copy(q['spine01']); this.fk('clavicle' + s); const up = L ? p.hly : p.hry; q1.setFromAxisAngle(v1.set(0, 0, 1), sg * Math.max(0, up + 0.2) * 0.35); q['clavicle' + s].multiply(q1); this.fk('shoulder01' + s); q['shoulder01' + s].copy(q['clavicle' + s]); this.fk('upperarm01' + s);
      const S = this.pos['upperarm01' + s], al = this.rest['lowerarm01' + s].distanceTo(this.rest['upperarm01' + s]) + this.rest['wrist' + s].distanceTo(this.rest['lowerarm01' + s]); const yawQ = q2.setFromAxisAngle(v2.set(0, 1, 0), p.cy * 0.6);
      const t = v3.set(L ? p.hlx : p.hrx, L ? p.hly : p.hry, L ? p.hlz : p.hrz).multiplyScalar(al).applyQuaternion(yawQ).add(S).clone(); const g = L ? H.l : H.r; if (g && w > 0) t.lerp(g, w); const pole = new THREE.Vector3(L ? p.elx : p.erx, L ? p.ely : p.ery, L ? p.elz : p.erz); if (g) pole.lerp(H.pole ? new THREE.Vector3(sg * H.pole[0], H.pole[1], H.pole[2]) : new THREE.Vector3(sg * 0.8, -0.8, -0.3), w); this.limb(LIMB, s, t, pole.normalize(), false);
      q['lowerarm02' + s].copy(q['lowerarm01' + s]); this.fk('lowerarm02' + s); const wq = q['wrist' + s].copy(q['lowerarm01' + s]); const fa = v1.copy(this.rest['wrist' + s]).sub(this.rest['lowerarm01' + s]).normalize(), kn = v2.copy(this.rest['finger4-1' + s]).sub(this.rest['finger2-1' + s]).normalize(); q1.setFromAxisAngle(fa, L ? p.wlr : p.wrr); wq.multiply(q1); q1.setFromAxisAngle(kn, (L ? p.wlp : p.wrp) * (L ? 1 : -1)); wq.multiply(q1);
      const curl = Math.max(L ? p.cl : p.cr2, g ? w * (H.curl ?? 1.2) : 0); for (let f = 1; f <= 4; f++) for (let j = 1; j <= 3; j++) { const b = `finger${f}-${j}${s}`; if (!this.bones[b]) continue; this.fk(b); q1.setFromAxisAngle(kn, (L ? -1 : 1) * curl * (f === 1 ? 0.25 : 0.62) * (j === 1 ? 0.8 : 1)); q[b].copy(q[this.parent[b]!]).multiply(q1); }
      // legs
      q['upperleg01' + s].copy(q['root']); this.fk('upperleg01' + s); const F = this.rest['foot' + s], ft = new THREE.Vector3(F.x + (L ? p.flx : p.frx), F.y + (L ? p.fly : p.fry), F.z + (L ? p.flz : p.frz)); const fg = L ? H.fl : H.fr; if (fg && w > 0) ft.lerp(fg, w); const fp = L ? p.flp : p.frp, yaw = L ? p.fly2 : p.fry2; this.limb(LEG, s, ft, v5.set(sg * (0.12 + Math.sin(yaw) * 0.5) + (L ? p.klx : p.krx), 0.05, 1).normalize(), true); E(fp * (1 - w * 0.8), yaw * 0.6, 0, q['foot' + s]); this.fk('toe1-1' + s); E(Math.min(fp * 0.3, 0), yaw * 0.6, 0, q['toe1-1' + s]);
    }
  }
  private commit(dt: number) {
    const f = this.recover > 0 ? 1 - Math.exp(-7 * dt) : 1; if (this.recover > 0) this.recover -= dt;
    for (const b of this.order) { const o = this.bones[b], p = this.parent[b]; if (p) q1.copy(this.q[p]).invert().multiply(this.q[b]); else { q1.copy(this.q[b]); const t = v1.copy(this.pos[b]); if (f < 1) o.position.lerp(t, f); else o.position.copy(t); } if (f < 1) o.quaternion.slerp(q1, f); else o.quaternion.copy(q1); }
    this.settle(); const P = this.pose; for (const { m, d } of this.morphs) { const I = m.morphTargetInfluences!; const set = (n: string, v: number) => { if (d[n] !== undefined) I[d[n]] = Math.max(0, Math.min(1.2, v)); }; set('smile', P.smile); set('open', P.open * 0.8); set('blink', P.blink); set('brow_up', P.brow); set('brow_down', -P.brow); set('pucker', P.pucker); set('sad', P.sad); }
  }
  /** Works out where the bones are. Also needed after one was moved by hand. */
  settle() { for (const { b, up, at } of this.tree) { b.updateMatrix(); at.multiplyMatrices(up, b.matrix); } for (const s of this.sets) s.fresh = true; }
  /** Where the lips are, from the joint of the head (measured on the model). */
  lips(out = V()) { const o = this.bones['head']; o.updateWorldMatrix(true, false); return out.set(0, -0.0265, this.name === 'ira' ? 0.1155 : 0.13).applyMatrix4(o.matrixWorld); }
  /** world position of a joint */
  joint(b: string, out = V()) { const o = this.bones[b]; o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); }
  startRagdoll(vel: THREE.Vector3, spin = 1) { this.obj.updateMatrixWorld(true); this.rag = new Ragdoll(this, vel, spin); if (this.obj.position.y > 0.4) this.rag.floor = this.obj.position.y - 0.05; }
  stopRagdoll() { this.rag = null; this.recover = 0.7; }
}

/** Verlet-point ragdoll, solved in world space then mapped back on the skeleton. */
const RP = ['head', 'neck01', 'upperarm01_L', 'upperarm01_R', 'lowerarm01_L', 'lowerarm01_R', 'wrist_L', 'wrist_R', 'upperleg01_L', 'upperleg01_R', 'lowerleg01_L', 'lowerleg01_R', 'foot_L', 'foot_R'];
const RC: [number, number, number][] = [[0, 1, 1], [1, 2, 1], [1, 3, 1], [2, 3, 1], [2, 8, 1], [3, 9, 1], [2, 9, 1], [3, 8, 1], [8, 9, 1], [1, 8, 1], [1, 9, 1], [2, 4, 1], [4, 6, 1], [3, 5, 1], [5, 7, 1], [8, 10, 1], [10, 12, 1], [9, 11, 1], [11, 13, 1], [0, 2, 0.5], [0, 3, 0.5], [4, 5, 0.05], [10, 11, 0.12], [6, 1, 0.02], [7, 1, 0.02], [12, 1, 0.03], [13, 1, 0.03]];
export class Ragdoll {
  p: THREE.Vector3[] = []; o: THREE.Vector3[] = []; L: number[] = []; age = 0; collide?: (p: THREE.Vector3, r: number) => unknown; onHit?: (v: number, p: THREE.Vector3) => void; still = 0; /** height of the floor it falls on */ floor = 0; private hitCd = 0;
  constructor(c: Character, vel: THREE.Vector3, spin: number) { const com = c.obj.position.clone().add(new THREE.Vector3(0, 1, 0)); for (const b of RP) { const w = c.pos[b].clone().applyMatrix4(c.obj.matrixWorld); this.p.push(w); const r = w.clone().sub(com), v = vel.clone().add(new THREE.Vector3().crossVectors(new THREE.Vector3(vel.z, 0, -vel.x).normalize().multiplyScalar(3.5 * spin), r)).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5)); this.o.push(w.clone().addScaledVector(v, -1 / 120)); } this.L = RC.map(([a, b]) => c.rest[RP[a]].distanceTo(c.rest[RP[b]])); }
  step(dt: number) {
    this.age += dt; this.hitCd -= dt; const n = Math.max(1, Math.min(4, Math.round(dt * 120))); let mv = 0; for (let s = 0; s < n; s++) { this.p.forEach((p, i) => { const o = this.o[i], vx = (p.x - o.x) * 0.999, vy = (p.y - o.y) * 0.999, vz = (p.z - o.z) * 0.999; o.copy(p); p.x += vx; p.y += vy - 9.8 / 14400; p.z += vz; mv += Math.hypot(vx, vy, vz); });
      for (let it = 0; it < 7; it++) { RC.forEach(([a, b, k], i) => { const A = this.p[a], B = this.p[b], d = v1.copy(B).sub(A), l = d.length() || 1e-4, L = this.L[i]; if (k < 0.2 && l > L * (k < 0.04 ? 0.45 : 0.6)) return; const e = ((l - L * (k < 0.2 ? 0.6 : 1)) / l) * 0.5 * Math.min(1, k * (k < 0.2 ? 4 : 1)); A.addScaledVector(d, e); B.addScaledVector(d, -e); }); this.p.forEach((p, i) => { const r = i === 0 ? 0.13 : i < 4 ? 0.12 : 0.07; if (p.y < r + 0.04 + this.floor) { const o = this.o[i], imp = (o.y - p.y) * 120; if (it === 0 && imp > 2.2 && this.hitCd < 0) { this.hitCd = 0.15; this.onHit?.(imp, p); } p.y = r + 0.04 + this.floor; o.y = p.y + (o.y - p.y) * -0.25; o.x += (p.x - o.x) * 0.09; o.z += (p.z - o.z) * 0.09; } }); }
      if (this.collide) for (const i of [0, 1, 8, 9, 6, 7, 12, 13]) this.collide(this.p[i], 0.14); } this.still = mv / n / 14 < 0.0012 ? this.still + dt : 0;
  }
  centre(o = V()) { return o.copy(this.p[8]).add(this.p[9]).multiplyScalar(0.5); }
  apply(c: Character) {
    const inv = m1.copy(c.obj.matrixWorld).invert().clone(), P = this.p.map((p) => p.clone().applyMatrix4(inv)), R = c.rest, q = c.q; const frame = (l: THREE.Vector3, r: THREE.Vector3, u: THREE.Vector3) => { const x = l.clone().sub(r).normalize(), y = u.clone().addScaledVector(x, -u.dot(x)).normalize(), z = new THREE.Vector3().crossVectors(x, y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
    const midH = P[8].clone().add(P[9]).multiplyScalar(0.5), up = P[1].clone().sub(midH), hq = frame(P[8], P[9], up), cq = frame(P[2], P[3], up); const rh = R['upperleg01_L'].clone().add(R['upperleg01_R']).multiplyScalar(0.5); q['root'].copy(hq); c.pos['root'].copy(midH).add(R['root'].clone().sub(rh).applyQuaternion(hq)); ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((b, i) => { q[b].copy(hq).slerp(cq, (i + 1) / 5); }); const hd = P[0].clone().sub(P[1]).normalize(); const headQ = q1.setFromUnitVectors(v1.set(0, 1, 0).applyQuaternion(cq), hd).multiply(cq).clone(); q['neck01'].copy(cq).slerp(headQ, 0.5); for (const b of ['head', 'jaw', 'eye_L', 'eye_R']) q[b].copy(headQ);
    for (const s of ['_L', '_R']) { const o = s === '_L' ? 0 : 1; q['clavicle' + s].copy(cq); q['shoulder01' + s].copy(cq); const set = (a: string, b: string, d: string, i: number, j: number, k: number, leg: boolean) => { c.pos[a].copy(P[i]); c.pos[b].copy(P[j]); c.pos[d].copy(P[k]); const u = P[j].clone().sub(P[i]), l = P[k].clone().sub(P[j]), n = new THREE.Vector3().crossVectors(u, l); const ref = leg ? new THREE.Vector3(1, 0, 0).applyQuaternion(hq) : new THREE.Vector3().crossVectors(R[b].clone().sub(R[a]), R[d].clone().sub(R[b])).normalize().applyQuaternion(cq); if (n.length() < 0.02 || n.dot(ref) < 0) n.copy(ref); c.aim(a, b, d, n.normalize(), leg, s); }; set('upperarm01' + s, 'lowerarm01' + s, 'wrist' + s, 2 + o, 4 + o, 6 + o, false); set('upperleg01' + s, 'lowerleg01' + s, 'foot' + s, 8 + o, 10 + o, 12 + o, true); for (const b of ['lowerarm02', 'wrist']) q[b + s].copy(q['lowerarm01' + s]); for (let f = 1; f <= 4; f++) for (let j = 1; j <= 3; j++) { const b = `finger${f}-${j}${s}`; if (q[b]) q[b].copy(q['wrist' + s]); } q['foot' + s].copy(q['lowerleg01' + s]); q['toe1-1' + s].copy(q['foot' + s]); }
  }
}
