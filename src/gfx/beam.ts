import * as THREE from 'three';
import { behind } from './behind';

/**
 * What is worth drawing for whom. The sun has a picture of the 90 metres around the player; the lamp the player walks under shines straight down, in a cone that is not even 30 metres wide;
 * the wet road shows a small, wavy picture of what stands on it. Only what touches the picture or the cone is drawn into it, and rougher shapes are good enough there.
 * Things of which there are many (scooters, trees, poles) are sorted by that, so that a light can stop after the first few.
 */
export const beam = { sun: null as THREE.Frustum | null, lamp: null as THREE.Frustum | null, on: false, x: 0, y: 0, z: 0, /** the road's picture is being made */ mirror: false, ex: 0, ez: 0, /** beyond this many metres the haze has swallowed everything */ reach: 1e4, /** how far away small things still throw a shadow: moonlight is so weak that nobody sees that of a railing or a scooter across the street */ small: 1e4 };
export const cone = 1.12;
const T = Math.tan(cone), ball = new THREE.Sphere();
/** Is any part of this box closer than `r` metres? Asked thousands of times per picture. */
const within = (b: THREE.Box3, x: number, z: number, r: number) => { const i = b.min, a = b.max, dx = x < i.x ? i.x - x : x > a.x ? x - a.x : 0, dz = z < i.z ? i.z - z : z > a.z ? z - a.z : 0; return r >= 0 && dx * dx + dz * dz <= r * r; };
/** Does something that stands at `y`, `r` metres wide, reach into the light of the lamp? */
export const under = (x: number, y: number, z: number, r: number) => beam.on && Math.hypot(x - beam.x, z - beam.z) < (beam.y - y) * T + r;
/** Can this box be seen by a camera or a light? Tighter than the ball three.js draws around things, which for a block of houses is mostly empty. */
export function sees(f: THREE.Frustum, b: THREE.Box3) {
  if (f === beam.lamp) { if (!within(b, beam.x, beam.z, (beam.y - b.min.y) * T)) return false; } else if (f !== beam.sun) { if (!within(b, beam.ex, beam.ez, beam.mirror ? Math.min(800, beam.reach) : beam.reach) || !f.intersectsBox(b)) return false; const i = b.min, a = b.max; return !behind.box(i.x, i.z, a.x, a.z, a.y); }
  return f.intersectsBox(b);
}
/** For meshes whose points are where they stand in the world. */
export function boxed<M extends THREE.Mesh>(m: M) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.intersectsFrustum = (f) => sees(f as THREE.Frustum, m.geometry.boundingBox!); return m; }
/** The same for everything under `root` that never moves, wherever it stands. */
export function still<O extends THREE.Object3D>(root: O) {
  root.updateMatrixWorld(true); root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || m.matrixAutoUpdate || !m.frustumCulled || (m as THREE.InstancedMesh).isInstancedMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld); m.intersectsFrustum = (f) => sees(f as THREE.Frustum, b); }); return root;
}
/** A box that stands where the world begins. Its place is never worked out again, and so neither is that of the thousand things in it. */
export function fixed<O extends THREE.Object3D>(o: O) { o.updateMatrix(); o.matrixAutoUpdate = false; return o; }
/** 0: in the light of the lamp, 1: in the picture of the sun, 2: throws no shadow that anyone could see. `r` is how wide it is, `h` how high. */
export function zone(x: number, y: number, z: number, r: number, h = 0) { if (under(x, y, z, r)) return 0; if (h < 4 && Math.hypot(x - beam.ex, z - beam.ez) > beam.small + r) return 2; ball.center.set(x, y + h / 2, z); ball.radius = Math.hypot(r, h / 2) + 1; return !beam.sun || beam.sun.intersectsSphere(ball) ? 1 : 2; }
/** An instanced mesh that is filled in the order of `zone`. The numbers say how many of them the lamp, the sun, the camera and the wet road get to see. */
export function sorted(m: THREE.InstancedMesh) {
  const n = [0, 0, 0, 0]; m.userData.n = n; m.frustumCulled = true; m.onBeforeRender = () => { m.count = n[beam.mirror ? 3 : 2]; }; m.intersectsFrustum = (f) => (m.count = n[f === beam.lamp ? 0 : f === beam.sun ? 1 : beam.mirror ? 3 : 2]) > 0; return n;
}
const shades = new Map<string, THREE.Material>();
/** three.js has one material for all shadows and has to look for its shader again whenever a crowd or a person follows a single thing. With one for each kind it never has to. */
export function shade(o: THREE.Mesh, g = o.geometry) {
  const m = o.material as THREE.Material, q = o as unknown as THREE.InstancedMesh & THREE.SkinnedMesh, k = [q.isInstancedMesh, !!q.instanceColor, q.isSkinnedMesh, !!g.morphAttributes.position, m.alphaTest > 0 || m.alphaToCoverage ? m.uuid : ''].join(); let s = shades.get(k); if (!s) shades.set(k, (s = new THREE.MeshDepthMaterial())); o.customDepthMaterial = s;
}
/** For people: in the light of a lamp only those who stand in it, and shadows and reflections from a shape that is no more than a finger's width off. */
export function person(this: THREE.SkinnedMesh, f: THREE.Frustum | THREE.FrustumArray) { const e = this.matrixWorld.elements, u = this.userData; if (f === beam.lamp ? !under(e[12], e[13], e[14], 1) : f === beam.sun && Math.hypot(e[12] - beam.ex, e[14] - beam.ez) > beam.small) return false; if (!(f as THREE.Frustum).intersectsObject(this)) return false; if (u.shape) { const l = f === beam.lamp || f === beam.sun; if (!l) u.now = beam.mirror ? u.rough : u.shape; this.geometry = l ? u.rough : u.now; } return true; }
/** The shadows are made between choosing what to draw and drawing it, so the shape chosen for the camera has to come back. */
export function smooth(this: THREE.Object3D) { if (this.userData.now) (this as THREE.Mesh).geometry = this.userData.now; }
