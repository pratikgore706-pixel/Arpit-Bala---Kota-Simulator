import * as THREE from 'three';
import { beam, own, shade, sorted, zone } from '../gfx/beam';
import { chores, crowd, Painted } from '../gfx/shared';
import { ease } from '../gfx/slices';
import RAPIER from '@dimforge/rapier3d-compat';
import type { City, PropSpot } from '../world/city';
import * as Props from '../world/props';
import { hex } from '../world/geo';

type Kind = { geo: () => THREE.BufferGeometry; h: [number, number, number]; off: number; mass: number; cost: number; max: number; heavy: number; r: number; tint?: boolean; sound: 'metal' | 'plastic' | 'wood' | 'soft'; name: string; /** too big to kick over: people and two-wheelers bump into it. Circles along its length. */ solid?: [number, number][] };
export const KINDS: Record<string, Kind> = {
  cycle: { geo: () => Props.cycle('#ffffff'), h: [0.12, 0.5, 0.85], off: 0.5, mass: 14, cost: 450, max: 260, heavy: 0.22, r: 0.55, sound: 'metal', name: 'Cycle' },
  scooter: { geo: () => Props.scooter('#ffffff'), h: [0.24, 0.5, 0.9], off: 0.5, mass: 70, cost: 2800, max: 200, heavy: 0.6, r: 0.6, sound: 'metal', name: 'Scooty' },
  bike: { geo: () => Props.bike('#ffffff'), h: [0.2, 0.5, 0.95], off: 0.5, mass: 85, cost: 3600, max: 160, heavy: 0.62, r: 0.6, sound: 'metal', name: 'Bike' },
  car: { geo: () => Props.car('#ffffff'), h: [0.8, 0.62, 1.8], off: 0.66, mass: 900, cost: 14000, max: 60, heavy: 0.42, r: 1.5, sound: 'metal', name: 'Gaadi', solid: [[-1.2, 0.92], [0, 0.92], [1.2, 0.92]] },
  auto: { geo: () => { const g = Props.auto(); g.scale(0.9, 0.9, 0.9); return g; }, h: [0.55, 0.72, 1.15], off: 0.76, mass: 380, cost: 9000, max: 40, heavy: 0.4, r: 1.2, sound: 'metal', name: 'Auto', solid: [[-0.75, 0.72], [0.45, 0.72]] },
  chair: { geo: () => Props.chair('#ffffff'), h: [0.22, 0.42, 0.22], off: 0.42, mass: 2, cost: 250, max: 220, heavy: 0.03, r: 0.3, sound: 'plastic', name: 'Kursi' },
  stool: { geo: () => Props.stool('#ffffff'), h: [0.17, 0.21, 0.17], off: 0.21, mass: 1.4, cost: 120, max: 220, heavy: 0.02, r: 0.25, sound: 'plastic', name: 'Stool' },
  crate: { geo: () => Props.crate('#ffffff'), h: [0.22, 0.15, 0.165], off: 0.15, mass: 2.5, cost: 180, max: 320, heavy: 0.03, r: 0.28, sound: 'plastic', name: 'Crate' },
  carton: { geo: () => Props.carton(), h: [0.2, 0.16, 0.15], off: 0.16, mass: 1.5, cost: 60, max: 320, heavy: 0.02, r: 0.28, sound: 'soft', name: 'Dabba' },
  thela: { geo: () => Props.thela(), h: [0.98, 1.05, 0.6], off: 1.08, mass: 45, cost: 3500, max: 60, heavy: 0.5, r: 1.0, sound: 'wood', name: 'Thela' },
  bin: { geo: () => Props.bin(), h: [0.26, 0.38, 0.26], off: 0.38, mass: 5, cost: 350, max: 80, heavy: 0.06, r: 0.32, sound: 'plastic', name: 'Kachre ka dabba' },
  books: { geo: () => Props.books(), h: [0.13, 0.125, 0.16], off: 0.125, mass: 2, cost: 900, max: 120, heavy: 0.02, r: 0.25, sound: 'soft', name: 'Module' },
  gas: { geo: () => Props.gas('#ffffff'), h: [0.17, 0.33, 0.17], off: 0.33, mass: 12, cost: 1100, max: 80, heavy: 0.05, r: 0.32, sound: 'metal', name: 'Cylinder' },
  fruit: { geo: () => new THREE.SphereGeometry(0.05, 8, 6), h: [0.05, 0.05, 0.05], off: 0, mass: 0.2, cost: 0, max: 300, heavy: 0, r: 0.08, sound: 'soft', name: '' },
};
export type Item = { k: string; s: PropSpot; p: THREE.Vector3; q: THREE.Quaternion; body: RAPIER.RigidBody | null; hit: boolean; col: THREE.Color; chunk: unknown; ttl: number; off?: () => void; gone?: boolean; /** 0 full, 1 full with a simple shadow, 2 simple */ shape?: number; fuse?: number; /** hits taken, and burnt out */ harm?: number; burnt?: boolean };
/** everything that can be ridden or driven away */
export const RIDES = ['cycle', 'scooter', 'bike', 'car', 'auto'];
const FAR = new Set([...RIDES, 'thela']), SHAPE = ['', '_dim', '_far'];
const R_ON = 34;
let up: Promise<void> | null = null;
/** Starts the physics engine, or waits for the start that is under way. After a failure, such as a lost connection, the next call tries again. */
export const physicsUp = () => (up ??= RAPIER.init().catch((e) => { up = null; throw e; }));
/** Loose street objects. Far away they are only drawn; near the player they are real rigid bodies. */
export class Physics {
  /** where the camera looks, so that things far behind it are not drawn */
  look = new THREE.Vector3(); eye = new THREE.Vector3();
  /** closer than this (squared) things are drawn with every detail */
  close = 196; private rows: Item[][] = [[], [], []]; private put(m: THREE.InstancedMesh, i: Item) { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, this.dummy.compose(i.p, i.q, this.one)); m.setColorAt(m.count++, i.col); }
  world!: RAPIER.World; items: Item[] = []; private im: Record<string, THREE.InstancedMesh> = {}; private statics = new Map<number, RAPIER.RigidBody>(); private acc = 0; paper: Paper; onSmash?: (i: Item, v: number, p: THREE.Vector3) => void; private dummy = new THREE.Matrix4(); private one = new THREE.Vector3(1, 1, 1); private tick = 0;
  constructor(private city: City, private scene: THREE.Scene) { this.paper = new Paper(scene); }
  async init() {
    await physicsUp(); this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.world.timestep = 1 / 60; this.ground(); /* After every step rapier looks through all bodies for new ones that a soft body has brought along. There are none here. */ (this.world as unknown as { mapNewSoftBodies(): void }).mapNewSoftBodies = () => {}; await ease(); this.world.step(); /* the first one takes much longer than all others */ this.rehearse();
    for (const k of [...Object.keys(KINDS), ...[...FAR].flatMap((k) => [k + '_far', k + '_dim'])]) { await ease(); const n = k.replace(/_far|_dim/, ''), g = k === n ? KINDS[n].geo() : k.endsWith('_dim') ? this.im[n + '_far'].geometry : Props.lowPoly(KINDS[n].geo); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); if (!k.endsWith('_dim')) g.translate(0, -KINDS[n].off, 0); const m = new THREE.InstancedMesh(g, this.city.mats.prop, KINDS[n].max); m.count = 0; m.castShadow = m.receiveShadow = true; m.setColorAt(0, new THREE.Color(1, 1, 1)); sorted(own(m)); shade(m); this.im[k] = m; this.scene.add(m); }
    this.city.onChunk = (c) => { for (const s of c.dyn) this.add(s, c); }; this.city.onDrop = (c) => { this.dirty = true; this.items = this.items.filter((i) => { if (i.chunk !== c) return true; i.off?.(); if (i.body) this.world.removeRigidBody(i.body); return false; }); };
  }
  add(s: PropSpot, chunk: unknown = null, ttl = 0) { const K = KINDS[s.type], q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry), h = hex(s.col ?? '#ffffff'); const i: Item = { k: s.type, s, p: new THREE.Vector3(s.x, s.y + K.off + (chunk ? this.city.lift(s.x, s.z) : 0), s.z), q, body: null, hit: false, col: new THREE.Color(h[0], h[1], h[2]), chunk, ttl }; this.items.push(i); this.dirty = true; if (K.solid) this.stand(i); return i; }
  /** A browser translates the engine piece by piece, each when it is first needed. The first thing that was knocked over made the whole game stand still that way. So some boxes and balls fall down in a world of their own while the menu is open. */
  private rehearse() {
    let W: RAPIER.World, all: RAPIER.RigidBody[]; const D = RAPIER.ColliderDesc, drop = (c: RAPIER.ColliderDesc, x: number, y: number) => { const b = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, 0).setLinearDamping(0.12).setAngularDamping(0.35).setCanSleep(true)); W.createCollider(c.setMass(3).setFriction(0.55).setRestitution(0.35), b); b.sleep(); b.wakeUp(); b.setLinvel({ x: 1.5, y: 1, z: 0.5 }, true); b.setAngvel({ x: 2, y: 1, z: 3 }, true); return b; };
    chores.push(() => { W = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); W.timestep = 1 / 60; for (const c of [D.cuboid(9, 0.5, 9).setTranslation(0, -0.5, 0), D.heightfield(2, 2, new Float32Array(9), { x: 18, y: 1, z: 18 }).setTranslation(18, 0, 0), D.cylinder(0.5, 9).setTranslation(-18, -0.5, 0)]) W.createCollider(c.setFriction(0.8)); });
    chores.push(() => { all = [-18, 0, 18].flatMap((x) => [drop(D.cuboid(0.2, 0.3, 0.2), x, 0.5), drop(D.cuboid(0.2, 0.1, 0.2), x, 1.1), drop(D.ball(0.05), x, 1.5)]); });
    for (let n = 0; n < 150; n++) chores.push(() => W.step()); chores.push(() => { for (const b of all) { b.linvel(); b.translation(); b.rotation(); b.isSleeping(); W.removeRigidBody(b); } W.step(); W.free(); });
  }
  /** Flat ground everywhere, with a height map where the land rises, and a hole under one that also sinks. */
  private ground() {
    let flat = [[-3400, -3400, 3400, 3400]]; for (const p of this.city.relief.list) { const X = (p.nx - 1) * p.s, Z = (p.nz - 1) * p.s, h = new Float32Array(p.nx * p.nz); let low = 0; for (let j = 0; j < p.nz; j++) for (let i = 0; i < p.nx; i++) { const v = p.h[j * p.nx + i]; h[i * p.nz + j] = v; low = Math.min(low, v); } this.world.createCollider(RAPIER.ColliderDesc.heightfield(p.nz - 1, p.nx - 1, h, { x: X, y: 1, z: Z }).setTranslation(p.x + X / 2, 0.06, p.z + Z / 2).setFriction(0.8)); if (low > -0.3) continue; const [a, b, c, d] = [p.x, p.z, p.x + X, p.z + Z]; flat = flat.flatMap(([x0, z0, x1, z1]) => [[x0, z0, Math.min(x1, a), z1], [Math.max(x0, c), z0, x1, z1], [Math.max(x0, a), z0, Math.min(x1, c), Math.min(z1, b)], [Math.max(x0, a), Math.max(z0, d), Math.min(x1, c), z1]].filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01)); }
    for (const [x0, z0, x1, z1] of flat) this.world.createCollider(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, 0.5, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, -0.42, (z0 + z1) / 2).setFriction(0.8));
    // the famous places far away and the rooms have floors of their own
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(6000, 0.5, 6000).setTranslation(9400, -0.42, 5000).setFriction(0.8));
  }
  /** Paving and steps of the riverfront, as soon as it is built. */
  banks() {
    const fix = (d: RAPIER.ColliderDesc) => this.world.createCollider(d.setFriction(0.8)); for (const s of this.city.river?.slabs() ?? []) fix(RAPIER.ColliderDesc.cuboid(s.l, 0.25, s.w).setTranslation(s.x, s.y, s.z).setRotation({ x: Math.sin(s.a / 2), y: 0, z: 0, w: Math.cos(s.a / 2) })); for (const t of this.city.river?.tops ?? []) fix(RAPIER.ColliderDesc.cylinder(t.h / 2, t.r).setTranslation(t.x, t.h / 2 + 0.06, t.z));
  }
  /** Lets people and wheels bump into a parked car, as long as it stands still. */
  private stand(i: Item) { const K = KINDS[i.k]; i.off?.(); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(i.q), l = K.solid!.map(([d, r]) => this.city.addCircle(i.p.x + f.x * d, i.p.z + f.z * d, r)); i.off = () => { l.forEach((o) => o()); i.off = undefined; }; }
  remove(i: Item) { this.dirty = true; i.off?.(); if (i.body) this.world.removeRigidBody(i.body); i.body = null; i.gone = true; this.items.splice(this.items.indexOf(i), 1); }
  private wake(i: Item) { const K = KINDS[i.k]; const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(i.p.x, i.p.y, i.p.z).setRotation(i.q).setLinearDamping(0.12).setAngularDamping(0.35).setCanSleep(true)); this.world.createCollider((i.k === 'fruit' ? RAPIER.ColliderDesc.ball(0.05) : RAPIER.ColliderDesc.cuboid(...K.h)).setMass(K.mass).setFriction(0.55).setRestitution(K.sound === 'plastic' ? 0.35 : 0.12), b); i.body = b; if (!i.hit) b.sleep(); return b; }
  onBoom?: (p: THREE.Vector3, r: number) => void; /** places where nothing may blow up */ quiet?: (p: THREE.Vector3) => boolean; onHiss?: (p: THREE.Vector3) => void;
  /** Push everything near a point outwards. Other cylinders catch fire a moment later. */
  blast(p: THREE.Vector3, r = 7.5) {
    if (this.quiet?.(p)) return;
    for (const i of [...this.items]) {
      const dx = i.p.x - p.x, dz = i.p.z - p.z, d = Math.hypot(dx, dz); if (d > r || i.gone) continue;
      const k = 1 - d / r, n = d || 1, v = 5 + 15 * k; if (i.k === 'gas' && !i.fuse) i.fuse = 0.12 + d * 0.07; this.smash(i, (dx / n) * v, (dz / n) * v, p);
      const b = i.body; if (b) { const l = b.linvel(); b.setLinvel({ x: l.x, y: l.y + 3 + 7 * k * Math.min(1, 20 / KINDS[i.k].mass), z: l.z }, true); }
    }
    this.onBoom?.(p, r);
  }
  /** A burning cylinder shoots around like a rocket, then goes off. */
  private burn(dt: number) {
    for (const i of this.items.filter((q) => q.fuse)) { i.fuse! -= dt; if (i.body && i.fuse! > 0.05) { const l = i.body.linvel(); i.body.setLinvel({ x: l.x + (Math.random() - 0.5) * 5, y: Math.max(l.y, 1.5) + 14 * dt, z: l.z + (Math.random() - 0.5) * 5 }, true); } this.onHiss?.(i.p); if (i.fuse! <= 0) { const p = i.p.clone(); this.remove(i); this.blast(p); } }
  }
  /** Send an object flying. */
  smash(i: Item, vx: number, vz: number, by: THREE.Vector3) { const b = i.body ?? this.wake(i), K = KINDS[i.k], v = Math.hypot(vx, vz), first = !i.hit; i.hit = true; i.off?.(); b.wakeUp(); const l = K.solid ? 0.75 : Math.min(1, 26 / K.mass + 0.25); b.setLinvel({ x: vx * l + (Math.random() - 0.5) * v * 0.25, y: v * (0.12 + 0.35 * l * Math.random()) + 0.6, z: vz * l + (Math.random() - 0.5) * v * 0.25 }, true); b.setAngvel({ x: (Math.random() - 0.5) * v * 1.3 * l, y: (Math.random() - 0.5) * v * l, z: (Math.random() - 0.5) * v * 1.3 * l }, true); if (first) { for (const o of this.items) if (o !== i && !o.hit && !o.body && Math.hypot(o.p.x - i.p.x, o.p.z - i.p.z) < 1.1 && KINDS[o.k].mass < 10) this.wake(o).wakeUp(); if (i.k === 'thela') for (let n = 0; n < 34; n++) { const f = this.add({ type: 'fruit', x: i.p.x + (Math.random() - 0.5) * 1.5, y: 1 + Math.random() * 0.4, z: i.p.z + (Math.random() - 0.5) * 0.8, ry: 0, col: ['#e2761b', '#c62828', '#7cb342', '#fbc02d'][n % 4] }, null, 25); f.hit = true; this.wake(f).setLinvel({ x: vx * (0.4 + Math.random() * 0.7), y: 1.5 + Math.random() * 3.5, z: vz * (0.4 + Math.random() * 0.7) }, true); } if (i.k === 'gas' && !i.fuse && v > 2.5) i.fuse = 0.75; if (i.k === 'books') this.paper.burst(i.p, 40, vx, vz); if (i.k === 'carton') this.paper.burst(i.p, 14, vx, vz); this.onSmash?.(i, v, by); } }
  /** Anything touching a moving circle? Returns slow-down. */
  sweep(p: THREE.Vector3, r: number, vx: number, vz: number, min = 1.5, skip?: Item, big = false) { const v = Math.hypot(vx, vz); let slow = 0; if (v < min) return 0; for (const i of this.items) { if (i === skip || i.k === 'fruit') continue; const K = KINDS[i.k]; if (K.solid && !big) continue; const dx = i.p.x - p.x, dz = i.p.z - p.z, R = r + K.r; if (dx * dx + dz * dz > R * R || i.p.y > 1.6) continue; if (dx * vx + dz * vz < 0) continue; const lv = i.body?.linvel(); if (lv && lv.x * vx + lv.z * vz > v * v * 0.6) continue; slow = Math.max(slow, i.hit ? K.heavy * 0.4 : K.heavy); this.smash(i, vx, vz, p); } return slow; }
  /** something was added, taken away or painted: what is drawn has to be put together again */ dirty = true; private had = [1e9, 0, 0, 0, 0, 0, 0];
  /** Has anything changed since the last time that can be seen in what is drawn? */
  private same(f: THREE.Vector3) { const h = this.had, l = this.look, lamp = beam.on ? beam.x + beam.z * 7 : 0; if (!this.dirty && Math.hypot(f.x - h[0], f.z - h[1]) < 0.4 && l.x * h[2] + l.y * h[3] + l.z * h[4] > 0.98 && h[5] === lamp && h[6] === this.close && h[7] === beam.at) return true; this.had = [f.x, f.z, l.x, l.y, l.z, lamp, this.close, beam.at]; this.dirty = false; return false; }
  private decks = false;
  /** Flyover floors, so a dropped scooter stays up there. */
  private buildDecks() { this.decks = true; for (const r of this.city.roads) if (r.y) for (let k = 0; k < r.p.length - 2; k += 2) { const a = new THREE.Vector3(r.p[k], r.y[k / 2], r.p[k + 1]), b = new THREE.Vector3(r.p[k + 2], r.y[k / 2 + 1], r.p[k + 3]); if (Math.max(a.y, b.y) < 0.2) continue; const L = a.distanceTo(b), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize()), m = a.add(b).multiplyScalar(0.5); const o = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(m.x, m.y - 0.17, m.z).setRotation(q)); this.world.createCollider(RAPIER.ColliderDesc.cuboid(L / 2 + 0.1, 0.2, r.w / 2), o); } }
  private buildStatics(x: number, z: number) { if (!this.decks) this.buildDecks(); const keep = new Set<number>(); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const w of (this.city as any).walls.get(`${Math.floor(x / 12) + a},${Math.floor(z / 12) + b}`) ?? []) { if (w.lo > 1) continue; const id = w.b.id * 16 + Math.floor((w.x0 * 7 + w.z0 * 3) % 16); const key = id * 1000 + Math.floor(Math.abs(w.x1 * 13 + w.z1) % 1000); keep.add(key); if (this.statics.has(key)) continue; const L = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), h = Math.min(w.h, 8); const b0 = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation((w.x0 + w.x1) / 2 - w.nx * 0.25, h / 2, (w.z0 + w.z1) / 2 - w.nz * 0.25).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(w.z1 - w.z0, w.x1 - w.x0)))); this.world.createCollider(RAPIER.ColliderDesc.cuboid(L / 2, h / 2, 0.25), b0); this.statics.set(key, b0); } for (const [k, b] of this.statics) if (!keep.has(k)) { this.world.removeRigidBody(b); this.statics.delete(k); } }
  update(dt: number, f: THREE.Vector3) {
    this.burn(dt); if (this.tick++ % 20 === 0) this.buildStatics(f.x, f.z); for (let n = this.items.length - 1; n >= 0; n--) { const i = this.items[n]; if (i.hit && !i.off && i.body?.isSleeping() && KINDS[i.k].solid) this.stand(i); if (i.ttl) { i.ttl -= dt; if (i.ttl <= 0) { this.remove(i); continue; } } const d = Math.hypot(i.p.x - f.x, i.p.z - f.z); if (i.hit && d < R_ON && !i.body) this.wake(i); else if (d > R_ON + 6 && i.body) { this.world.removeRigidBody(i.body); i.body = null; } }
    this.acc = Math.min(this.acc + dt, 0.05); let moving = false; for (const i of this.items) if (i.body && !i.body.isSleeping()) { moving = true; break; } while (this.acc >= 1 / 60) { if (moving) this.world.step(); this.acc -= 1 / 60; } this.paper.update(dt, f); if (moving) this.dirty = true; if (this.same(f)) return; for (const k in this.im) this.im[k].count = 0; for (const l of this.rows) l.length = 0; for (const i of this.items) { if (i.body && !i.body.isSleeping()) { const t = i.body.translation(), r = i.body.rotation(); i.p.set(t.x, t.y, t.z); i.q.set(r.x, r.y, r.z, r.w); } if (Math.abs(i.p.x - f.x) > 95 || Math.abs(i.p.z - f.z) > 95) continue; const fx = i.p.x - f.x, fz = i.p.z - f.z, d = fx * fx + fz * fz, far = d > this.close; if (far && (i.p.x - this.eye.x) * this.look.x + (i.p.z - this.eye.z) * this.look.z < -6) continue; const K = KINDS[i.k]; i.shape = !FAR.has(i.k) || d < 100 ? 0 : far ? 2 : 1; this.rows[zone(i.p.x, i.p.y - K.off, i.p.z, K.r + 0.9, 2)].push(i); }
    // First those in the light of the lamp, then those in the picture of the sun: each light draws only its own. From ten metres on the simple shape will do for shadows and wet roads.
    const im = this.im, mark = (z: number) => { for (const k in im) im[k].userData.n[z] = im[k].count; }; for (let z = 0; z < 3; z++) { for (const i of this.rows[z]) this.put(im[i.k + SHAPE[i.shape!]], i); mark(z); }
    mark(3); for (const l of this.rows) for (const i of l) if (i.shape === 1) this.put(im[i.k], i); mark(2); for (const k of FAR) im[k + '_dim'].userData.n[2] = 0;
    for (const k in this.im) crowd(this.im[k], this.im[k].count);
  }
  nearest(p: THREE.Vector3, r: number, k?: string) { let b: Item | null = null, bd = r; for (const i of this.items) { if (k && i.k !== k) continue; const d = Math.hypot(i.p.x - p.x, i.p.z - p.z); if (d < bd) { bd = d; b = i; } } return b; }
}

const MAXP = 700;
/** Flying notes. */
export class Paper {
  m: THREE.InstancedMesh; p = new Float32Array(MAXP * 3); v = new Float32Array(MAXP * 3); r = new Float32Array(MAXP * 4); life = new Float32Array(MAXP); wind = new THREE.Vector3(0.6, 0, 0.3); private n = 0; private e = new THREE.Euler(); private q = new THREE.Quaternion(); private mm = new THREE.Matrix4(); private one = new THREE.Vector3(1, 1, 1); private pv = new THREE.Vector3();
  constructor(scene: THREE.Scene) { const c = document.createElement('canvas'); c.width = 128; c.height = 180; const g = c.getContext('2d')!; g.fillStyle = '#f6f1df'; g.fillRect(0, 0, 128, 180); g.strokeStyle = '#a9c4e0'; for (let y = 24; y < 180; y += 11) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } g.strokeStyle = '#1b3f9c'; g.lineWidth = 2; for (let y = 22; y < 170; y += 11) { g.beginPath(); let x = 16; g.moveTo(x, y); const e = 60 + ((y * 37) % 50); while (x < e) { x += 5; g.lineTo(x, y - ((x * y) % 7)); } g.stroke(); } g.strokeStyle = '#c62828'; g.strokeRect(20, 60, 70, 34); const t = new Painted(c); t.colorSpace = THREE.SRGBColorSpace; const geo = new THREE.PlaneGeometry(0.21, 0.297, 2, 3); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.03 * Math.sin(P.getY(i) * 9)); geo.computeVertexNormals(); this.m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9, emissive: 0xfff0d0, emissiveIntensity: 0.05, emissiveMap: t }), MAXP); this.m.frustumCulled = false; this.m.count = 0; this.m.castShadow = true; scene.add(this.m); }
  burst(at: THREE.Vector3, n: number, vx = 0, vz = 0, up = 3) { for (let k = 0; k < n; k++) { const i = this.n++ % MAXP; this.p.set([at.x + (Math.random() - 0.5) * 0.6, Math.max(0.2, at.y + Math.random() * 0.4), at.z + (Math.random() - 0.5) * 0.6], i * 3); this.v.set([vx * 0.5 * Math.random() + (Math.random() - 0.5) * 3, up * (0.5 + Math.random()), vz * 0.5 * Math.random() + (Math.random() - 0.5) * 3], i * 3); this.r.set([Math.random() * 6, Math.random() * 6, Math.random() * 6, 2 + Math.random() * 5], i * 4); this.life[i] = 14 + Math.random() * 10; } }
  update(dt: number, f: THREE.Vector3) { const N = Math.min(this.n, MAXP); let c = 0; for (let i = 0; i < N; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const a = i * 3, b = i * 4; const fly = this.p[a + 1] > 0.06; if (fly) { this.v[a + 1] -= 3.2 * dt; const dr = 1 - Math.min(1, 1.8 * dt); this.v[a] = this.v[a] * dr + this.wind.x * dt * 1.8; this.v[a + 2] = this.v[a + 2] * dr + this.wind.z * dt * 1.8; if (this.v[a + 1] < -1.1) this.v[a + 1] = -1.1; const s = Math.sin(this.life[i] * this.r[b + 3]); this.p[a] += (this.v[a] + s * 0.8) * dt; this.p[a + 1] += this.v[a + 1] * dt * (0.7 + 0.5 * s * s); this.p[a + 2] += this.v[a + 2] * dt; this.r[b] += this.r[b + 3] * dt * 0.8; this.r[b + 1] += dt * 2; if (this.p[a + 1] < 0.06) { this.p[a + 1] = 0.05 + (i % 9) * 0.002; this.r[b] = -Math.PI / 2; this.r[b + 1] = 0; } } else { const dx = this.p[a] - f.x, dz = this.p[a + 2] - f.z; if (dx * dx + dz * dz < 1.2 && Math.random() < 0.03) { this.p[a + 1] = 0.1; this.v[a + 1] = 1.5; } } this.e.set(this.r[b], fly ? this.r[b + 1] : 0, this.r[b + 2]); this.m.setMatrixAt(c++, this.mm.compose(this.pv.set(this.p[a], this.p[a + 1], this.p[a + 2]), this.q.setFromEuler(this.e), this.one)); } crowd(this.m, c); }
}
