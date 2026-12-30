import * as THREE from 'three';
import { Arena, Cell, stage, type Item } from './arena';
import type { Steps } from './slices';

/**
 * What stands still and belongs to no block of houses: the riverfront, the highway, parks, flyovers. All of it is put together from ordinary things, some seven hundred of them, and three.js would go through each of them
 * for every picture, also when the player stands at the other end of the town. So they move into the shared buffers of `arena.ts` as soon as they are built, and only what moves or has a picture of its own stays behind.
 */
const homes = new Map<THREE.Material, { a: Arena; sheet: number }>();
/** Whatever is made of `m` goes into these buffers from now on, as this sheet of `skin.ts`. */
export const house = (m: THREE.Material, a: Arena, sheet = 0) => { homes.set(m, { a, sheet }); };
const PLAIN = new Set(['position', 'normal', 'uv', 'color']), HERE = new THREE.Matrix4();
/** A thing that looks the same wherever it is drawn from: nothing of its own happens while it is drawn. */
const plain = (m: THREE.Mesh) => { const g = m.geometry, k = m.material as THREE.Material; return !!g && m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !m.children.length && !m.renderOrder && m.frustumCulled && !Object.hasOwn(m, 'onBeforeRender') && !Array.isArray(k) && !k.transparent && !g.morphAttributes.position && Object.keys(g.attributes).every((n) => PLAIN.has(n)); };

/**
 * Moves everything under `root` that never changes its place into the shared buffers, in small steps. `reach` says from how far each child of `root` is worth drawing, `moves` names those that move.
 * A material gets buffers of its own when at least two things are made of it. With `known` only buffers are used that are there already, because only their shaders are.
 * It is seen as long as what it hung on is visible. Where that says `userData.apart`, each thing can be switched by itself, through its `userData.cell`. Letting `root` go with `free` takes it off the graphics card again.
 */
export function* absorb(root: THREE.Object3D, o: { reach?: Map<THREE.Object3D, number>; moves?: Set<THREE.Object3D>; known?: boolean } = {}): Steps {
  root.updateMatrixWorld(true); const l: { m: THREE.Mesh; r: number }[] = [], uses = new Map<THREE.Material, number>(), cells = new Map<string, Cell>(), at = new THREE.Vector3(), to = new Map<Arena, Item[]>();
  const look = (q: THREE.Object3D, r: number) => { if (o.moves?.has(q)) return; r = o.reach?.get(q) ?? r; const m = q as THREE.Mesh; if (m.isMesh && plain(m)) { const k = m.material as THREE.Material; l.push({ m, r }); uses.set(k, (uses.get(k) ?? 0) + 1); } for (const c of q.children) look(c, r); }; look(root, 1e9);
  root.userData.free = () => { for (const c of cells.values()) c.free(); }; const gone: THREE.Mesh[] = [];
  for (const { m, r } of l) {
    const k = m.material as THREE.Material; let h = homes.get(k); if (!h) { if (o.known || uses.get(k)! < 2) continue; yield; house(k, new Arena(k, m.geometry, { name: 'still', cast: true, order: 4 }).warm()); h = homes.get(k)!; }
    // what hangs on the same thing and stands close together is seen together
    const p = m.parent!; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.geometry.boundingBox!.getCenter(at).applyMatrix4(m.matrixWorld); const key = p === root || p.userData.apart ? m.uuid : `${p.uuid} ${Math.round(at.x / 96)},${Math.round(at.z / 96)}`; let c = cells.get(key); if (!c) { cells.set(key, (c = new Cell())); c.owner = p; c.reach = r; c.cast = false; } m.userData.cell = c; if (m.castShadow) c.cast = true;
    let i = to.get(h.a); if (!i) to.set(h.a, (i = [])); i.push({ cell: c, geo: m.geometry, m: m.matrixWorld.equals(HERE) ? undefined : m.matrixWorld, cast: m.castShadow, mirror: (m.layers.mask & 1) > 0, sheet: h.sheet }); gone.push(m);
  }
  yield; for (const [a, i] of to) yield* a.lay(i);
  // an empty group stays the owner of its cells, but nobody has to go through it any more
  for (const m of gone) { const p = m.parent!, i = p.children.indexOf(m); p.children.splice(i, 1); m.geometry.dispose(); } const prune = (q: THREE.Object3D) => { for (const c of [...q.children]) prune(c); if (q !== root && !q.children.length && (q as THREE.Group).isGroup && !o.moves?.has(q) && q.parent) q.parent.children.splice(q.parent.children.indexOf(q), 1); }; prune(root); stage.fresh = false;
  /* `free` keeps this function alive, but not the shapes it has moved */ l.length = gone.length = 0; to.clear(); uses.clear(); o.reach?.clear();
}
/** Nothing under `o` moves except these, so only they are gone through before each picture. */
export function rest(o: THREE.Object3D, moves: () => Iterable<THREE.Object3D> = () => []) { o.updateMatrixWorld(true); o.updateMatrixWorld = () => { if (o.visible) for (const m of moves()) m.updateMatrixWorld(); }; }
