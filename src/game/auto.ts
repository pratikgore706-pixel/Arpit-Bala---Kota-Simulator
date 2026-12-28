import { h } from '../ui/ui';
import { PINS } from '../world/names';
import type { Game } from './game';
import { AutoRoute, SPEC } from './ride';
import { tour } from './tour';

export type Stop = { t: string; x: number; z: number };
/** Everywhere the vehicle can drive to by itself: Arpit's own places first, then the real spots, nearest first. */
export function stops(g: Game): Stop[] {
  const P = g.P.pos, far = (s: Stop) => Math.hypot(s.x - P.x, s.z - P.z), o = (t: string, d: { x: number; z: number; nx: number; nz: number }) => ({ t, x: d.x + d.nx * 2, z: d.z + d.nz * 2 });
  const own: Stop[] = [o('Ira ka PG', g.iraDoor), o('Mera hostel (Sapna Niwas)', g.homeDoor), { t: 'Pappu ki tapri', ...(({ x, z }) => ({ x, z }))(g.T.W(0.5, 0, 3.4)) }, o('Ira Xerox', g.ira), o('AILAAN (meri coaching)', g.coaching)];
  return [...own, ...PINS.map(([t, x, z]) => ({ t, x, z })).sort((a, b) => far(a) - far(b))].filter((s) => far(s) > 25);
}
/** The list of places. Resolves with null when the player changes their mind. */
export function pickStop(g: Game): Promise<Stop | null> {
  return new Promise((ok) => {
    const p = g.ui.panel('<div class="phone" style="width:min(620px,100%)"><header><span>KAHAN CHALNA HAI?</span><button class="x">Band karo</button></header><div class="body"><h3>Gaadi khud chalegi</h3><div class="list"></div></div></div>'), l = p.e.querySelector('.list')!;
    const done = (s: Stop | null) => { p.close(); ok(s); }, row = (t: string, s: string, f: () => void) => { const b = h<HTMLButtonElement>('<button class="set"><div><span></span><small></small></div></button>'); b.querySelector('span')!.textContent = t; b.querySelector('small')!.textContent = s; b.onclick = f; l.append(b); };
    if (g.mark) row('Mere nishaan tak', g.mark.label, () => done({ t: g.mark!.label, x: g.mark!.p.x, z: g.mark!.p.z }));
    for (const s of stops(g)) { const d = Math.hypot(s.x - g.P.pos.x, s.z - g.P.pos.z); row(s.t, d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m', () => done(s)); }
    row('Kota Darshan', 'Seven Wonders, Chambal, Garh Palace, station. Alag naksha', () => { done(null); void tour(g); });
    p.e.querySelector<HTMLElement>('.x')!.onclick = () => done(null);
  });
}
/** T in free roam: the vehicle takes over the wheel until any driving key is pressed. */
export async function autoDrive(g: Game) {
  const { P, ui } = g; if (P.auto) { P.auto = null; ui.toast('Ab tum chalao'); return; } if (!g.free) { ui.toast('Kahani ke task mein khud chalao', 'bad'); return; } if (g.place) { void tour(g); return; } if (g.love.resume()) return; if (g.cops.length) { ui.toast('Police peeche hai, khud bhagao!', 'bad'); return; }
  const s = await pickStop(g); if (!s) return; const r = g.e.city.nearest(s.x, s.z); if (r.d > 9) { s.x = r.x; s.z = r.z; } g.markAt(s.x, s.z, s.t); if (!P.veh) { ui.toast('Nishaan lag gaya. Koi gaadi lo ([[ride]]), phir [[auto]] dabao', '', 4200); return; } startAuto(g, s);
}
export function startAuto(g: Game, s: Stop, turbo = false) {
  const { P } = g; if (!P.veh) return false; const path = g.e.city.path(P.pos.x, P.pos.z, s.x, s.z, P.pos.y); if (path.length < 2 || Math.hypot(s.x - P.pos.x, s.z - P.pos.z) < 18) { g.ui.toast('Yahin toh hai!'); return false; }
  P.auto = new AutoRoute(g.e.city, path, P.pos, s.t, s, P.speed, turbo ? 75 : SPEC[P.veh.kind].open * 1.35, turbo); g.ui.toast(`Gaadi khud ja rahi hai: ${s.t}. Koi bhi chalane wali key dabao toh control wapas`, 'good', 4200); return true;
}
/** Leaves out the middle of a long trip: a short blink, and the bike is on the last street before the place, still moving. */
export async function cutAhead(g: Game, rest = 230) {
  const A = g.P.auto; if (!A || g.busy || A.left < rest + 150) return; g.busy = true; const v = A.speed; await g.black('', async () => { A.s = A.len - rest; const e = A.at(A.s), b = A.at(A.s - 3); await g.stream(e.x, e.z, 110); g.P.teleport(e.x, e.z, Math.atan2(e.x - b.x, e.z - b.z)); A.speed = Math.min(v, A.v[Math.floor(A.s)]); g.P.auto = A; g.people.noCars(); }, 0.05); g.busy = false;
}
/** Skips the rest of the ride: the screen goes dark and the vehicle is there. */
export async function skipRide(g: Game) {
  const A = g.P.auto; if (!A || g.busy) return; g.busy = true; const mins = Math.max(2, Math.round(A.left / 260)); await g.black(`<h2></h2><p>${mins} minute baad</p>`, async () => { g.ui.$.fade.querySelector('h2')!.textContent = A.label; const e = A.at(A.len), b = A.at(A.len - 3); g.P.auto = null; await g.stream(e.x, e.z, 110); g.P.teleport(e.x, e.z, Math.atan2(e.x - b.x, e.z - b.z)); g.hour((g.s.hour + mins / 60) % 24); g.people.noCars(); }, 0.4); g.busy = false;
}
