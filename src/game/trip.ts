import * as THREE from 'three';
import { h } from '../ui/ui';
import type { Game } from './game';
import { startAuto } from './auto';
import { roomOf } from './rooms';

/** Places for a trip with Ira. `x, z` is in the city; `far` is a sight outside it, reached at the end of a fast ride along the main road. */
export type Trip = { t: string; s: string; x: number; z: number; far?: string; door?: RegExp; /** where the two walk to for the picture, and what is seen behind them there */ stand?: [number, number, number, number]; say: [string, string] };
const EXITS: [number, number][] = [[42, -1215], [-330, 584], [492, -623], [535, 266], [-904, -1140]];
const L: Omit<Trip, 'x' | 'z'>[] = [
  { t: 'Seven Wonders', s: 'Taj Mahal ke saamne photo', far: 'wonders', say: ['Taj Mahal! Chhota hai, par feeling poori.', 'Tumhare aage woh bhi chhota hai.'] },
  { t: 'Garh Palace', s: 'Raja rani wali feeling', far: 'garh', say: ['Rani jaisa feel ho raha hai.', 'Rani toh tum ho. Main bas auto wala.'] },
  { t: 'Hanging Bridge', s: 'Sabse unchi, sabse tez', far: 'bridge', say: ['Itni oonchai! Haath pakdo mera.', 'Bas yahi toh sunna tha.'] },
];
export const trips = (g: Game): Trip[] => {
  const P = g.P.pos, far = EXITS.map(([x, z]) => ({ x, z, d: Math.hypot(x - P.x, z - P.z) })).sort((a, b) => Math.abs(a.d - 750) - Math.abs(b.d - 750))[0];
  return ([
    { t: 'City Mall', s: 'Escalator, film, food court. Andar bhi jaayenge', x: 519, z: -111, door: /^city mall/i, say: ['Shopping! Tumhara wallet ro raha hai?', 'Wallet hai hi kahan?'] },
    { t: 'Chambal Riverfront', s: 'Nadi, roshni, thandi hawa. Lamba raasta', x: -300, z: -1640, stand: [-306, -1688.6, -306, -1900], say: ['Yahan har shaam aa sakte hain kya?', 'Har shaam. Syllabus ke baad. Matlab kabhi bhi.'] },
    ...L.map((q) => ({ ...q, x: far.x, z: far.z })),
    { t: 'Oxygen Park', s: 'Hariyali, Tree Man, shaanti', x: 197, z: -713, say: ['Kitni shaanti hai yahan.', 'Haan. Bas mera dil shor kar raha hai.'] },
    { t: 'Radha Krishna Mandir', s: 'Dua wali deewar, saath mein', x: -743, z: -1391, door: /Radha Krishna Mandir/i, say: ['Deewar par kya likhoge?', 'Tumhara naam. Rank baad mein.'] },
    { t: 'Pappu ki tapri', s: 'Do cutting, ek kulhad mein', ...(({ x, z }) => ({ x, z }))(g.T.W(0.5, 0, 3.4)), say: ['Itni door ghuma ke chai pe?', 'Kota ki sabse mehngi date. ₹20.'] },
  ] as Trip[]).filter((q) => q.far || Math.hypot(q.x - P.x, q.z - P.z) > 45);
};
export function pickTrip(g: Game): Promise<Trip | null> {
  return new Promise((ok) => {
    const p = g.ui.panel('<div class="phone" style="width:min(620px,100%)"><header><span>IRA KE SAATH TRIP</span><button class="x">Rehne do</button></header><div class="body"><h3>Kahan chalein?</h3><div class="list"></div></div></div>'), l = p.e.querySelector('.list')!, done = (t: Trip | null) => { p.close(); ok(t); };
    for (const q of trips(g)) { const b = h<HTMLButtonElement>('<button class="set"><div><span></span><small></small></div></button>'); b.querySelector('span')!.textContent = q.t; b.querySelector('small')!.textContent = q.s; b.onclick = () => done(q); l.append(b); } p.e.querySelector<HTMLElement>('.x')!.onclick = () => done(null);
  });
}
/** A bike turns up out of nowhere in front of the two, and both get on. */
export async function bikeAppears(g: Game, board: () => void) {
  const { P } = g, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); if (P.veh) { board(); return; } const q = g.e.city.nearest(P.pos.x, P.pos.z, P.pos.y), on = V(q.x, P.pos.y, q.z), ry = Math.atan2(q.tx, q.tz);
  if (Math.hypot(q.x - P.pos.x, q.z - P.pos.z) > 9) await g.black('<h2></h2>', async () => { P.teleport(q.x + Math.cos(ry) * 2.2, q.z - Math.sin(ry) * 2.2, ry - Math.PI / 2); await g.stream(q.x, q.z, 90); }, 0.1);
  g.busy = true; P.frozen = true; g.ui.bars(true); const s = V(Math.cos(ry), 0, -Math.sin(ry)), side = (P.pos.x - on.x) * s.x + (P.pos.z - on.z) * s.z > 0 ? 1 : -1, at = V(on.x, on.y + 0.7, on.z); P.yaw = Math.atan2(on.x - P.pos.x, on.z - P.pos.z);
  const cam = at.clone().addScaledVector(s, -side * 1.6).add(V(Math.sin(ry) * 4.2, 0.55, Math.cos(ry) * 4.2)), k = g.e.city.ray(at.x, at.y, at.z, cam.x, cam.y, cam.z); if (k < 1) cam.lerp(at, 1 - k + 0.08); P.cine = { pos: cam, look: at.clone().addScaledVector(s, side * 0.5), fov: 46, drift: V(-Math.sin(ry) * 0.25, 0, -Math.cos(ry) * 0.25) }; let bike: ReturnType<typeof g.ph.add> | null = null;
  try {
    await g.wait(0.35); g.a.fxs('whoosh', 1.2); for (let i = 0; i < 26; i++) g.smoke.puff(at.clone().add(V((Math.random() - 0.5) * 0.6, -0.4 + Math.random() * 0.7, (Math.random() - 0.5) * 1.6)), V((Math.random() - 0.5) * 2.4, 0.5 + Math.random(), (Math.random() - 0.5) * 2.4), 0.28, 1, 0.6, [1, 1, 1]); bike = g.ph.add({ type: 'bike', x: on.x, y: Math.max(0.05, on.y), z: on.z, ry, col: '#8e1b1b' }); g.a.fxs('metal', 0.6); g.a.fxs('ding'); await g.wait(1.5);
  } finally { P.cine = null; P.frozen = false; g.busy = false; g.ui.bars(false); } g.take(bike!); board();
}
export const hitTheRoad = (g: Game, t: Trip) => { const p = { x: t.x, z: t.z }, r = g.e.city.nearest(p.x, p.z); if (r.d > 3) { p.x = r.x; p.z = r.z; } g.markAt(p.x, p.z, t.t); return startAuto(g, { t: t.t, ...p }, true) ? p : null; };
/** The street door that belongs to a trip, if one can go in there. */
export async function doorOf(g: Game, t: Trip) { if (!t.door) return null; await g.stream(t.x, t.z, 90); for (const b of g.e.city.blds) if (b.name && t.door.test(b.name.split('|').pop()!) && Math.hypot(b.cx - t.x, b.cz - t.z) < 120 && b.doors.length) { const d = { ...b.doors[0], b }, r = roomOf(g, d as Parameters<typeof roomOf>[1]); if (r) return { d: d as Parameters<typeof roomOf>[1], r }; } return null; }
