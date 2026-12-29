import * as THREE from 'three';
import type { Game } from './game';
import type { Npc } from './people';
import { Cast, seat } from './levels';
import { enter, leavePlace, quiet } from './tour';
import { BELL } from './riverside';
import { landmark, type Place } from '../world/landmarks';
import { h } from '../ui/ui';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ENDS: Record<string, { t: string; x: string }> = {
  topper: { t: 'TOPPER', x: 'AIR 1. Coaching ne poster chhapa: "Hamara Arpit". Paanch aur coaching ne bhi. Tumne interview mein bola: "Sab Pappu bhaiya ki chai ka kamaal hai." Papa roye. Is baar khushi se.' },
  empire: { t: 'COPY SHOP EMPIRE', x: 'Ira & Arpit Xerox. 14 branches, ek machine abhi bhi 1998 model. Coaching ₹2 lakh leti hai, tum ₹200. Dono ko sab "sir" aur "madam" bulate hain. Warden ne franchise maangi.' },
  tapri: { t: 'TAPRI TYCOON', x: 'Pappu bhaiya retire hue. Bench par roz ek naya ladka baithta hai jiski aankhein purani hain. Tum chai rakhte ho aur bas itna poochte ho: "Kaunsa attempt?"' },
  reel: { t: 'REEL STAR', x: '4 million followers. Bio: "Dropper. Crasher. Lauki survivor." Tumhari wo crash wali reel ab bhi har hafte viral hoti hai. Warden comment karta hai: "Ye mera hostel hai."' },
  lungs: { t: 'CLEAN LUNGS', x: 'Rank 48,212. Lekin aaj tum teen floor chadhe aur saans nahi phooli. Pappu bhaiya ne dukaan par toffee ka naya jar lagaya. Naam: ARPIT SPECIAL.' },
  drop: { t: 'PHIR SE DROP', x: 'Result aaya. Tumne screen dekhi. Phir chai dekhi. Pappu bhaiya ne bench saaf kiya. Golu ne pani puri bheji. Kal se naya batch hai. "Naya chehra?" "Nahi bhaiya. Wahi purana."' },
};
/** Which ending this year earned. */
export function ending(g: Game) { const f = g.s.flags, s = g.s; if (f.want === 2 && s.izzat >= 45) return 'tapri'; if (f.want === 3 && s.izzat >= 55) return 'reel'; if (f.exam >= 80 && s.dimaag >= 60) return 'topper'; if (f.notes === 2 && f.ira !== 2) return 'empire'; if (f.quit) return 'lungs'; return 'drop'; }

type Shot = { pos: number[]; look: number[]; fov?: number; drift?: number[] };
/** Goes to a landmark for a scene. Points are measured from the middle of the place. */
async function stage(g: Game, id: string, hour: number, at: [number, number, number], act: string, s: Shot) {
  g.P.dismount(false); const L = landmark(g.e, id); g.hour(hour); g.P.teleport(L.X + at[0], L.Z + at[1], at[2]); enter(g, L); g.P.frozen = true; g.P.override = act; shot(g, L, s); await g.stream(g.P.pos.x, g.P.pos.z, 90); quiet(g); return L;
}
const shot = (g: Game, L: Place | null, s: Shot) => { const o = L ?? { X: 0, Z: 0 }; g.P.cine = { pos: V(o.X + s.pos[0], s.pos[1], o.Z + s.pos[2]), look: V(o.X + s.look[0], s.look[1], o.Z + s.look[2]), fov: s.fov ?? 45, drift: V(...((s.drift ?? [0.05, 0.01, 0]) as [number, number, number])) }; };
const say = (g: Game, lines: string[], who: Npc[] = []) => g.talk(lines, who, { cam: false });

/** Every ending closes at its own spot in Kota. */
const SCENES: Record<string, (g: Game, C: Cast) => Promise<void>> = {
  topper: async (g, C) => {
    const at = (x: number, z: number) => V(BELL.x + x, g.e.city.height(BELL.x + x, BELL.z + z, 1), BELL.z + z), film = (p: number[], l: number[], fov: number, drift: number[]) => shot(g, null, { pos: [BELL.x + p[0], p[1], BELL.z + p[2]], look: [BELL.x + l[0], l[1], BELL.z + l[2]], fov, drift });
    await g.black('<h2>RESULT DAY</h2><p>Chambal Riverfront, shaam 6:20</p>', async () => {
      const a = at(4.5, -9.5); g.P.dismount(false); g.hour(18.35); g.P.teleport(a.x, a.z, -0.94); g.P.frozen = true; g.P.override = 'talk'; film([10, 1.5, -15], [1.5, 3.6, -6], 50, [-0.12, 0.03, 0]); await g.stream(BELL.x, BELL.z, 130);
      for (const n of g.people.crowd) if (n.pos.distanceTo(a) < 24) n.at(a.x - 60, a.z - 14); for (const [m, n, x, z] of [['golu', 'Golu', 6.4, -9.0], ['stud2_lo', 'Vicky', 3.4, -11.4], ['pappu', 'Pappu', 6.5, -7.1]] as const) C.add(m, n, at(x, z), a, 'talk'); C.lamp(at(7, -12).setY(3.2));
    }, 1);
    await g.wait(1); await say(g, ['Golu: Bhai. Site khul gayi. Tera naam... pehle page par hai.', 'Vicky: Pehle page par? PEHLI LINE par hai!', 'Arpit[point]: Ek saal se sab pooch rahe the result mein kya aayega. Ab suno.'], C.list); g.e.city.river?.ring(); g.a.fxs('ghanta'); g.P.kick(0.8); film([11.5, 1.2, -13.5], [1, 6, -2], 62, [0.12, 0.06, -0.3]); C.list.forEach((n) => n.do('dance')); g.P.override = 'dance'; await g.wait(2.6);
  },
  empire: async (g, C) => {
    let L!: Place; await g.black('<h2>RESULT DAY</h2><p>Seven Wonders Park, raat 8 baje</p>', async () => { L = await stage(g, 'wonders', 20, [-0.7, 30, 0.6], 'talk', { pos: [4.2, 1.35, 34.2], look: [-1.4, 3.1, 22], fov: 48, drift: [-0.08, 0.02, 0] }); C.add('ira', 'Ira', V(L.X + 0.6, 0, L.Z + 30), V(L.X - 0.7, 0, L.Z + 30), 'talk'); }, 1);
    await g.wait(1); await say(g, ['Ira: Rank aayi?', 'Arpit: Nahi. Par aaj 1,140 page ka order aaya.', 'Ira: Shahjahan ne pyaar mein Taj Mahal banaya tha.', 'Arpit: Humne copy shop banayi. Uska maintenance kam hai.', 'Ira: Machine phir atak gayi hai.', 'Arpit: Chalo, theek karte hain.'], C.list); shot(g, L, { pos: [0, 2.2, 39], look: [0, 7.5, 0], fov: 46, drift: [0, 0.35, 0.5] }); g.P.override = 'idle'; await g.wait(2.6);
  },
  tapri: async (g, C) => {
    await g.black('<h2>RESULT DAY</h2><p>Tapri, raat 2 baje. Ek saal baad.</p>', () => { const p = seat(g, -0.2), a = g.T.W(1.5, 0, 2.7); g.hour(2); g.P.dismount(false); g.P.teleport(a.x, a.z, 0); g.P.frozen = true; g.P.override = 'idle'; const k = C.add('stud2_lo', 'Naya Ladka', p, g.T.W(0, 0, 6), 'sit'); k.pos.copy(p); g.P.yaw = Math.atan2(p.x - a.x, p.z - a.z); const c = g.T.W(-2.1, 1.35, 5), l = g.T.W(0.6, 1.1, 1.9); g.P.cine = { pos: c, look: l, fov: 40, drift: V(0.03, 0.01, 0) }; }, 1);
    await g.wait(1); await say(g, ['Arpit: Naya chehra?', 'Naya Ladka: Haan bhaiya. Aaj hi aaya hoon.', 'Arpit: Kaunsa attempt?', 'Naya Ladka: Pehla. Aur aakhri. Is baar pakka.', 'Arpit[stare]: ...Chai ₹10. Pakka wali baat muft.'], C.list); await g.wait(0.8);
  },
  reel: async (g, C) => {
    let L!: Place; await g.black('<h2>RESULT DAY</h2><p>Seven Wonders Park. Result kisne dekha?</p>', async () => { L = await stage(g, 'wonders', 17.3, [-26, 29, 0.2], 'dance', { pos: [-24.4, 1.2, 33.4], look: [-29, 5.4, 12], fov: 56, drift: [-0.1, 0.02, 0] }); for (const [m, n, x, z] of [['stud1_lo', 'Fan', -28.4, 30.6], ['girl1_lo', 'Fan 2', -23.6, 30.2], ['warden', 'Warden', -22.9, 28.2]] as const) C.add(m, n, V(L.X + x, 0, L.Z + z), V(L.X - 26, 0, L.Z + 29), 'phone'); }, 1);
    const flash = () => { g.a.fxs('shutter'); const f = h('<div style="position:fixed;inset:0;background:#fff;opacity:.8;pointer-events:none;transition:opacity .45s"></div>'); g.ui.$.over.append(f); requestAnimationFrame(() => (f.style.opacity = '0')); setTimeout(() => f.remove(), 520); };
    for (let i = 0; i < 3; i++) { await g.wait(0.7); flash(); } await say(g, ['Fan: Bhaiya ek photo! Meri mummy aapki reel dekhkar roti hain!', 'Arpit: Hansi wali thi woh.', 'Fan: Haan, isiliye.', 'Warden: Beta, mera hostel tag kar dena. Do room khaali hain.'], C.list); g.P.override = 'dance'; shot(g, L, { pos: [-19, 3.2, 38], look: [-29, 7, 10], fov: 52, drift: [0.4, 0.15, 0] }); flash(); await g.wait(2.2);
  },
  lungs: async (g) => {
    let L!: Place; await g.black('<h2>RESULT DAY</h2><p>Garh Palace, subah 6:50</p>', async () => { L = await stage(g, 'garh', 6.9, [3, 14, 2.9], 'idle', { pos: [7, 1.5, 21], look: [0.5, 5, 4], fov: 50, drift: [-0.1, 0.03, 0] }); }, 1);
    await g.wait(1); await say(g, ['Arpit: Rank 48,212. Papa ne poocha "aage kya?"', 'Arpit: Aage yeh ki main yahan tak daud kar aaya. Aur zinda hoon. Saans bhi chal rahi hai.', 'Arpit: Lighter Pappu bhaiya ko de diya. Unhone kaha "customer khoya, ladka paaya".']); g.P.override = 'idle'; L.birds?.update(0, V(0, 0, 14), 0, true); g.a.fxs('whoosh', 0.6); shot(g, L, { pos: [2, 1.6, 24], look: [0, 12, -10], fov: 55, drift: [0, 0.4, 0.4] }); await g.wait(2.6);
  },
  drop: async (g) => {
    let L!: Place; await g.black('<h2>RESULT DAY</h2><p>Kota Junction, subah 5:55</p>', async () => { L = await stage(g, 'station', 5.95, [-3.5, 8.2, 0.7], 'call', { pos: [0.6, 1.5, 11.6], look: [-6, 1.5, 3], fov: 46, drift: [0.04, 0.01, 0] }); const T = L.train; g.placeTick = () => { if (T) { T.visible = true; T.position.x = 96; } }; }, 1);
    await g.wait(1); await say(g, ['Mummy: Result dekha?', 'Arpit: Haan. Nahi hua, mummy.', 'Mummy: Theek hai. Rank se rishta nahi hai tera hamara. Khaana khaya?', 'Arpit: ...Lauki thi.', 'Mummy: Ghar aa ja. Kheer hai. Phir jo karna ho karna. Kota, college, dukaan. Jo bhi.']); g.a.fxs('train'); let v = 0; g.placeTick = (dt) => { v = Math.min(9, v + dt * 1.6); if (L.train) L.train.position.x += v * dt; }; shot(g, L, { pos: [-8.5, 1.7, 11.5], look: [4, 1.6, 1], fov: 52, drift: [-0.12, 0.02, 0.05] }); await g.wait(2.4); await say(g, ['Arpit: Agli gaadi 9 baje hai. Pehle ek chai.']);
  },
};
export async function finale(g: Game) {
  const k = ending(g), E = ENDS[k], C = new Cast(g); g.s.ending = k; g.s.flags['end_' + k] = 1; g.busy = true; g.ui.hud(false); g.a.play(k === 'drop' || k === 'empire' || k === 'lungs' ? 'love' : 'title');
  try {
    await SCENES[k](g, C); g.P.frozen = true; const n = Object.keys(ENDS).filter((q) => g.s.flags['end_' + q]).length;
    await g.ui.card(`Exam ${g.s.flags.exam ?? 0}% · Ending ${n} / 6`, E.t, E.x, [`Tabahi ka kul bill: ₹${g.s.bill.toLocaleString('en-IN')}`, `Sutte: ${g.s.smoked}`, g.s.flags.ira === 2 ? 'Ira: ek yaad' : 'Ira: abhi bhi machine theek karwati hai', `Golu Ki Pani Puri: 4.8 star`], 'Khula Kota ghoomo');
  } finally {
    await g.black('<h2>Khula Kota</h2><p>Kahani khatam. Sheher baaki hai.</p>', async () => { C.end(); leavePlace(g); g.P.cine = null; g.P.override = null; const p = g.T.W(0.5, 0, 3.4); g.P.teleport(p.x, p.z, g.T.ry + Math.PI); await g.stream(p.x, p.z, 90); }, 0.6); g.ui.hud(true); g.P.frozen = false; g.busy = false;
  }
}
