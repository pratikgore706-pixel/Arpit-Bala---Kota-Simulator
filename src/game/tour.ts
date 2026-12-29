import * as THREE from 'three';
import { h } from '../ui/ui';
import { landmark, PLACES, type Place } from '../world/landmarks';
import type { Room } from '../world/inside';
import * as Props from '../world/props';
import type { Game } from './game';
import { goIn, inAct, goOut } from './rooms';
import type { Npc } from './people';
import { dress } from '../char/character';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SELF: Record<string, [string, string, number, number, number]> = {
  taj: ['Taj Mahal', 'Shahjahan ne pyaar mein banaya. Maine pyaar mein xerox karwaya.', 0, 10, 9], eiffel: ['Eiffel Tower', 'Paris ja raha tha. Visa ne kaha pehle graduation.', -30, 9, 14], pyramid: ['Pyramid', 'Jitna purana ye hai, utna purana mera pehla attempt.', 30, 44, 6], colosseum: ['Colosseum', 'Yahan sher se ladte the. Hum Organic se ladte hain.', -28, 45, 5], pisa: ['Leaning Tower', 'Ye bhi mere rank ki tarah jhuk gaya, par gira nahi.', 30, 10, 8], christ: ['Christ the Redeemer', 'Bhai ne haath failaye hain. Udhaar maang raha hai kya?', -17, 1, 8], liberty: ['Statue of Liberty', 'Azaadi. Sunday ko, 2 se 5. Warden ki permission se.', 17, 1, 9],
};
let folk: Npc[] = [], offs: (() => void)[] = [], old = { want: 9, cars: 5 };

/** Everything a landmark switched on is switched off again. */
export function leavePlace(g: Game) {
  const L = g.place; if (!L) return; g.place = null; g.placeTick = null; g.e.scene.remove(L.g); g.e.far = []; g.e.water = false; g.e.mirrorY = 0.02; for (const w of L.water) g.e.hideInRefl.splice(g.e.hideInRefl.indexOf(w), 1); offs.forEach((f) => f()); offs = []; folk.forEach((n) => g.people.drop(n)); folk = []; g.people.want = old.want; g.people.wantCars = old.cars; g.people.noCars(); g.people.dogsOn = true; g.e.sky.room = null; g.e.sky.update(g.P.pos, true); g.rain.off = false;
}
export function enter(g: Game, L: Place) {
  leavePlace(g); g.place = L; g.e.scene.add(L.g); g.e.far = L.lamps; g.e.water = L.water.length > 0; g.e.mirrorY = L.water.length ? L.waterY : 0.02; g.e.hideInRefl.push(...L.water); old = { want: g.people.want, cars: g.people.wantCars }; g.people.want = L.crowd; g.people.wantCars = L.cars; g.people.noCars(); g.people.dogsOn = false; g.e.sky.room = L.room ?? null; L.who = g.P.pos; g.rain.off = !!L.room; const cap = L.room ? { lite: 10, low: 14, medium: 24, high: 60 }[g.e.quality] : 99;
  for (const [m, x, z, ry, act, y] of L.people) { if (folk.length >= cap) break; const n = g.people.add(m, 'visitor', L.X + x, L.Z + z, ry, act); n.at(L.X + x, L.Z + z, ry); if (y) n.pos.y = y; if (L.room) n.still = act.startsWith('sit') || act === 'study' || act === 'cheat'; dress(n.ch, m, L.id === 'in:ward' && !folk.length ? 2 : folk.length * 3 + 1); folk.push(n); }
  if (L.room) (L.walkers ?? []).slice(0, { lite: 2, low: 3, medium: 5, high: 6 }[g.e.quality]).forEach((w, i) => { const n = g.people.add(w.model, 'visitor', L.X + w.pts[0][0], L.Z + w.pts[0][1]); n.pos.y = w.y; dress(n.ch, w.model, i * 4 + 2); folk.push(n); let k = 1 + (i % 2); const next = (): void => { if (g.place !== L) return; const p = w.pts[k++ % w.pts.length]; void n.walkTo(L.X + p[0], L.Z + p[1], 1.05 + (i % 3) * 0.15).then(next); }; next(); });
  for (const s of L.spots) offs.push(keep(g, L.X + s.x, L.Z + s.z, s.label, () => void (L.room ? inAct(g, L as Room, s.id) : act(g, L, s.id)), s.r ?? 2, () => !g.P.veh || s.id === 'race')); const a = L.start; if (L.room) offs.push(keep(g, L.X + a[0], L.Z + a[1] + 0.5, 'Bahar jao', () => void goOut(g), 1.7, () => true)); else { offs.push(keep(g, L.X + a[0], L.Z + a[1], 'Auto: kahin aur chalo', () => void tour(g), 2.6, () => !g.P.veh)); autoAt(g, L, a); }
  let t = 0, tr = 0, said = false; g.placeTick = (dt) => {
    t += dt; if (Math.abs(g.P.pos.x - L.X) > 900 || Math.abs(g.P.pos.z - L.Z) > 900) { leavePlace(g); return; } for (const f of L.tick) f(dt, t); if (L.room) { const b = g.e.city.belt(g.P.pos.x, g.P.pos.z, g.P.pos.y); if (b) g.P.pos.z += b * dt; } if (L.birds?.update(dt, V(g.P.pos.x - L.X, 0, g.P.pos.z - L.Z), g.P.speed)) g.a.fxs('whoosh', 0.5);
    if (L.bell && swing > 0.001) { swing *= Math.exp(-dt * 0.22); L.bell.rotation.x = Math.sin(t * 1.5) * swing; }
    if (L.train) { tr = (tr + dt) % 78; const k = tr < 14 ? -Math.pow(1 - tr / 14, 2) * 420 : tr < 40 ? 0 : Math.pow((tr - 40) / 20, 2) * 420; L.train.position.x = 96 + k; L.train.visible = tr < 66; if (tr < dt * 2) { g.a.fxs('train'); said = false; } if (!said && tr > 15) { said = true; g.a.fxs('ding'); g.ui.toast(pick(['Kripya dhyan dein: sapno ki gaadi 27 saal late hai', 'Kripya dhyan dein: gaadi number 11, aap khud hain', 'Yatri apne saamaan aur umeed ki raksha swayam karein']), '', 4200); } if (tr > 40 && tr - dt <= 40) g.a.fxs('train', 0.8); }
  };
}
/** Clears the view around the player for a scene and adds a soft light on the faces. */
export function quiet(g: Game, r = 16) { const L = g.place!; g.people.want = 0; if (auto) auto.visible = false; for (const n of folk) if (n.pos.distanceTo(g.P.pos) < r) n.at(n.pos.x + 90, n.pos.z + 90); for (const n of g.people.crowd) n.at(g.P.pos.x + 95, g.P.pos.z + 95); const c = g.P.cine!.pos; g.e.far = [...L.lamps, { x: (c.x + g.P.pos.x) / 2, y: 2.6, z: (c.z + g.P.pos.z) / 2, color: new THREE.Color(1, 0.86, 0.7), power: 1.1 * g.e.sky.night, radius: 7, w: 1 }]; }
export const ringBell = (g: Game) => { swing = 0.16; g.a.fxs('ghanta'); };
export const swingBell = () => { swing = 0.35; };
export const visitors = () => folk;
let swing = 0, before = '', auto: THREE.Mesh | null = null;
function autoAt(g: Game, L: Place, a: [number, number, number]) { auto ??= new THREE.Mesh(Props.auto(), g.e.city.mats.prop); auto.castShadow = true; auto.visible = true; const c = Math.cos(a[2]), s = Math.sin(a[2]); auto.position.set(a[0] + s * 1.5 - c * 5, 0.04, a[1] + c * 1.5 + s * 5); auto.rotation.y = a[2] - 0.5; L.g.add(auto); }
const keep = (g: Game, x: number, z: number, label: string, fn: () => unknown, r: number, when: () => boolean) => { const off = g.spot(x, z, label, fn, r, () => !!g.place && g.free && when()); Object.assign(g.spots[g.spots.length - 1], { keep: true }); return off; };

/** Pick a place, ride there. */
export async function tour(g: Game) {
  if (g.place?.room) { g.ui.toast('Pehle bahar niklo', 'bad'); return; }
  if (!g.free || g.cops.length) { g.ui.toast(g.cops.length ? 'Pehle police se bacho' : 'Pehle task khatam karo', 'bad'); return; }
  const n = await new Promise<number>((r) => { const p = g.ui.panel('<div class="phone" style="width:min(620px,100%)"><header><span>KOTA DARSHAN</span><button class="x">Band karo</button></header><div class="body"><h3>Auto bhaiya, chalo</h3><div class="list"></div></div></div>'), l = p.e.querySelector('.list')!; const add = (t: string, s: string, i: number) => { const b = h<HTMLButtonElement>('<button class="set"><div><span></span><small></small></div></button>'); b.querySelector('span')!.textContent = t; b.querySelector('small')!.textContent = s; b.onclick = () => { p.close(); r(i); }; l.append(b); }; if (g.place || Math.hypot(g.P.pos.x - g.T.g.position.x, g.P.pos.z - g.T.g.position.z) > 900) add('Wapas tapri', 'Pappu bhaiya intezaar kar rahe hain', -1); PLACES.forEach((q, i) => { if (q.id !== g.place?.id) add(q.name, `${q.sub}${g.s.flags['been_' + q.id] ? ' · Ho aaye' : ''}`, i); }); p.e.querySelector<HTMLElement>('.x')!.onclick = () => { p.close(); r(-2); }; });
  if (n === -2) return; if (n === -1) { await home(g); return; } await go(g, PLACES[n].id);
}
/** The riverfront is part of the town, so the auto simply drops you at its gate. */
async function river(g: Game, sub: string) {
  g.a.horn(0.1, 340); if (!g.place) before = g.mark ? g.ui.$.todo.innerHTML : ''; g.busy = true;
  await g.black(`<h2>Chambal Riverfront</h2><p>${sub}</p>`, async () => { await new Promise((r) => setTimeout(r, 60)); leavePlace(g); g.P.dismount(false); g.P.teleport(-300, -1650, Math.PI); await g.stream(-300, -1690, 200); }, 0.9);
  g.busy = false; g.ui.todo('Chambal Riverfront', 'Ghanta, naav, seedhiyan, aur Chambal Mata'); g.react('place');
}
export async function go(g: Game, id: string) {
  if (id === 'river') { await river(g, PLACES.find((p) => p.id === id)!.sub); return; }
  const q = PLACES.find((p) => p.id === id)!; g.a.horn(0.1, 340); if (!g.place) before = g.mark ? g.ui.$.todo.innerHTML : ''; g.busy = true; const first = !g.s.flags['been_' + id]; g.s.flags['been_' + id] = 1;
  await g.black(`<h2>${q.name}</h2><p>${q.sub}</p>`, async () => { await new Promise((r) => setTimeout(r, 60)); const L = landmark(g.e, id); g.P.dismount(false); g.P.teleport(L.X + L.start[0], L.Z + L.start[1], L.start[2]); enter(g, L); await g.stream(g.P.pos.x, g.P.pos.z, 90); g.people.crowd.forEach((n) => n.at(g.P.pos.x + 90, g.P.pos.z + 90)); }, 0.9);
  g.busy = false; g.ui.todo(q.name, 'Ghoomo, chhedo, selfie lo'); if (first) { g.gain({ josh: 10 }); if (PLACES.every((p) => g.s.flags['been_' + p.id])) { g.gain({ izzat: 8, cash: 300 }); g.ui.toast('KOTA DARSHAN COMPLETE. Coaching ke alawa bhi sheher hai.', 'good', 5000); } } g.react('place');
}
export async function home(g: Game) { g.busy = true; await g.black('<h2>Wapas tapri</h2><p>Chai thandi ho rahi thi</p>', async () => { leavePlace(g); const p = g.T.W(0.5, 0, 3.4); g.P.dismount(false); g.P.teleport(p.x, p.z, g.T.ry + Math.PI); await g.stream(p.x, p.z, 90); }, 0.6); g.busy = false; if (g.mark && before) g.ui.$.todo.innerHTML = before; else if (!g.mark) g.rest(); }

async function act(g: Game, L: Place, id: string) {
  if (id === 'andar') { await goIn(g, 'garh'); return; }
  const s = g.s, P = g.P, k0 = `done_${s.level}_${id}`, once = !s.flags[k0]; s.flags[k0] = 1;
  if (id.startsWith('selfie:')) {
    const k = id.slice(7), [name, line, x, z, top] = SELF[k], c = V(L.X + x, 0, L.Z + z), d = c.clone().sub(P.pos).setY(0).normalize(); g.busy = true; P.frozen = true; P.yaw = Math.atan2(-d.x, -d.z); P.override = pick(['point', 'talk']); g.ui.bars(true); const hd = V(P.pos.x, 1.62, P.pos.z), sd = V(d.z, 0, -d.x); P.cine = { pos: hd.clone().addScaledVector(d, -1.55).addScaledVector(sd, 0.55).setY(1.32), look: hd.clone().addScaledVector(d, 5).setY(1.32 + 5 * Math.tan(Math.min(0.62, Math.atan(top / Math.hypot(c.x - P.pos.x, c.z - P.pos.z)) * 0.55))), fov: 72 };
    const fl = { x: P.cine.pos.x, y: 1.75, z: P.cine.pos.z, color: new THREE.Color(1, 0.95, 0.88), power: 0.9 * g.e.sky.night, radius: 5, w: 1 }; g.e.far = [...L.lamps, fl]; await g.wait(0.9); g.a.fxs('shutter'); const f = h('<div style="position:fixed;inset:0;background:#fff;pointer-events:none;transition:opacity .5s"></div>'); g.ui.$.over.append(f); requestAnimationFrame(() => (f.style.opacity = '0')); setTimeout(() => f.remove(), 600); g.reel.cap(line); g.busy = false; await g.talk([`Arpit: ${line}`], [], { cam: false }); g.e.far = L.lamps; P.cine = null; P.override = null; P.frozen = false; g.ui.bars(false);
    if (!s.flags['self_' + k]) { s.flags['self_' + k] = 1; const n = Object.keys(SELF).filter((q) => s.flags['self_' + q]).length; g.gain({ izzat: 1 }); g.ui.toast(`${name}: ${n} / 7 ajoobe`, 'good'); if (n === 7) { g.gain({ cash: 700, izzat: 7 }); g.ui.toast('WORLD TOUR COMPLETE. Passport: nahi hai.', 'good', 5000); } } return;
  }
  if (id === 'bell') { swing = 0.16; g.a.fxs('ghanta'); P.kick(0.8); g.people.panic(P.pos, 60); L.birds?.update(0, P.pos, 0, true); for (const n of [...folk, ...g.people.crowd]) if (n.pos.distanceTo(P.pos) < 40 && Math.random() < 0.6) g.shout(n, ['KYAAA?', 'Kaan gaye!', 'Exam shuru ho gaya kya?', 'Chhutti! Chhutti!']); g.reel.cap('Ye lo ghanta'); if (!s.flags.bell) { s.flags.bell = 1; await g.wait(1.4); await g.talk(['Arpit[point]: Papa ne poocha tha result kya aaya. Ye aaya.', '!samjh']); g.gain({ izzat: 5 }); } return; }
  if (id === 'mata') { g.a.fxs('bell'); if (once) g.gain({ josh: 12, saans: 4 }); g.ui.toast('Mann shaant hua', 'good'); return; }
  if (id === 'ghat') { P.frozen = true; P.override = P.smoking ? 'sitSutta' : 'slouch'; P.cine = { pos: V(P.pos.x - 3.4, 1.9, P.pos.z + 3.6), look: V(P.pos.x + 6, 2.4, P.pos.z - 30), fov: 52, drift: V(0.05, 0.01, 0) }; g.ui.bars(true); await g.wait(1); await g.talk([pick(['Arpit: Nadi ko dekho. Na attendance, na internal. Bas beh rahi hai.', 'Arpit: Chambal mein ghadiyal hain. Coaching mein bhi. Wahan fees lete hain.'])], [], { cam: false }); P.frozen = false; P.override = null; P.cine = null; g.ui.bars(false); if (once) g.gain({ josh: 10, saans: 2 }); return; }
  if (id === 'jag') { P.frozen = true; P.cine = { pos: V(L.X + 7, 3.2, L.Z - 9), look: V(L.X, 6, L.Z - 110), fov: 26, drift: V(-0.25, 0.02, -0.5) }; g.ui.bars(true); g.a.fxs('drag'); await g.wait(1.2); await g.talk(['Arpit: Jagmandir. Rani ne jheel ke beech mahal maanga, raja ne bana diya. Maine Ira se notes maange, usne ₹40 le liye.'], [], { cam: false }); P.cine = null; P.frozen = false; g.ui.bars(false); if (once) g.gain({ dimaag: 1 }); return; }
  if (id === 'look') { P.frozen = true; P.cine = { pos: V(L.X - 2, 3, L.Z + 7), look: V(L.X + 175, 46, L.Z), fov: 60, drift: V(0.5, 0.3, 0) }; g.ui.bars(true); await g.wait(1.4); await g.talk(['Arpit: 350 metre ka span. Mera attention span: 4 second.', 'Arpit: Civil wale ye banate hain. Aur phir CAT dete hain.'], [], { cam: false }); P.cine = null; P.frozen = false; g.ui.bars(false); return; }
  if (id === 'race') return race(g, L);
  if (id === 'hathi') { await g.talk(['Arpit: Hathi bhaiya, rank aayegi?', 'Hathi: ...', 'Arpit[stare]: Isne bhi seen karke chhod diya.', '!bolu'], [], { cam: false }); if (once) g.gain({ dimaag: 1 }); return; }
  if (id === 'ghadi') { const H = Math.floor(s.hour); g.a.fxs('bell'); g.ui.toast(H < 5 ? 'Raat ke itne baje sirf chor aur droppers jaagte hain' : H < 12 ? 'Pehli class nikal gayi. Doosri bhi.' : H < 18 ? 'Lunch ke baad neend, neend ke baad guilt' : 'Shaam ho gayi. Aaj se padhunga. Kal se.', '', 4000); return; }
  if (id === 'rchai') { if (s.cash < 15) { g.ui.toast('₹15 chahiye', 'bad'); return; } s.cash -= 15; g.a.fxs('sip'); g.gain({ josh: 9 }); g.ui.toast('Kulhad garam, zindagi thandi', '', 2600); return; }
  if (id === 'ticket') { const r = await g.ask(null, 'Ticket Babu', 'Kahan jaana hai?', [{ t: 'Ghar. Ek din ke liye.', s: 'Mummy se baat · Josh +20' }, { t: 'IIT Bombay. Seedha.', s: 'Izzat −1' }, { t: 'Kahin nahi. Bas dekh raha tha.' }]); if (r === 0) { await g.talk(['Mummy: Aa ja beta. Kheer bani hai. Result baad mein poochenge.', 'Arpit: ...Diwali par aaunga mummy. Pakka.'], [], { cam: false }); if (once) g.gain({ josh: 20 }); } else if (r === 1) { g.ui.toast('Babu: "Wo train mein seat nahi, rank chahiye"', 'bad', 3400); g.gain({ izzat: -1 }); void g.meme('kami'); } return; }
  if (id === 'newkid') { const n = folk[0], r = await g.ask(n, 'Naya Student', 'Bhaiya, main pehli baar Kota aaya hoon. Koi tip?', [{ t: 'Khaana time pe, neend poori.', s: 'Izzat +4' }, { t: 'Lauki se dosti kar lo.', s: 'Josh +6' }, { t: 'Wapas ghar chala ja, abhi time hai.', s: 'Izzat −2' }]); await g.talk([['Naya Student: Itna accha advice Kota mein pehli baar suna.', 'Naya Student: Lauki? Kaunsi lauki? ...Bhaiya? BHAIYA?', 'Naya Student: Papa ne bola tha aap jaise log milenge.'][r]], [n]); if (!once) return; if (r === 0) g.gain({ izzat: 4 }); else if (r === 1) g.gain({ josh: 6 }); else g.gain({ izzat: -2 }); }
}
/** Six hundred metres of bridge against the clock. */
async function race(g: Game, L: Place) {
  const P = g.P, items: any[] = []; g.free = false; try {
    P.teleport(L.X - 292, L.Z + 5, Math.PI / 2); if (!P.veh) P.mount('scooter', '#c0392b'); P.frozen = true; const col = ['#b71c1c', '#1565c0', '#2e7d32', '#f9a825'];
    for (let x = -250; x < 285; x += 24) { const z = (Math.random() < 0.6 ? 5 : -5) + (Math.random() - 0.5) * 5, t = pick(['chair', 'carton', 'crate', 'gas']); for (let i = 0; i < (t === 'gas' ? 1 : 4); i++) items.push(g.ph.add({ type: t, x: L.X + x + (i % 2) * 0.6, y: 0.06 + (i > 1 ? 0.33 : 0), z: L.Z + z + (i % 2) * 0.1, ry: 0, col: t === 'gas' ? '#c4281c' : t === 'carton' ? '#ffffff' : pick(col) })); }
    const B = h('<div class="bigt" style="top:3%"></div>'); g.ui.$.mini.append(B); for (const n of ['3', '2', '1']) { B.textContent = n; g.a.fxs('click'); await g.wait(0.7); } P.frozen = false; g.a.fxs('whistle'); g.a.play('chase'); let t = 0; await g.run((dt) => { t += dt; B.textContent = t.toFixed(1) + ' s'; if (!P.veh && !P.ch.rag) { P.mount('scooter', '#c0392b'); } return P.pos.x > L.X + 290 || t > 180; }); P.vspeed *= 0.3; B.remove(); const b = g.s.best.bridge ?? 999, rec = t < b && t < 180; if (rec) g.s.best.bridge = t; g.a.fxs('level'); g.a.play(g.e.sky.night > 0.5 ? 'night' : 'day'); g.free = true; await g.ui.card('BRIDGE RACE', t < 180 ? t.toFixed(1) + ' second' : 'Bahut der', rec ? 'Naya record. Toll wale ne salaam kiya.' : `Record ${b.toFixed(1)} s hai. Scooty ka nahi, tumhara servicing due hai.`, [], 'Theek hai'); if (rec) g.gain({ izzat: 4 });
  } finally { g.free = true; P.frozen = false; items.forEach((i) => { if (!i.gone && g.ph.items.includes(i)) g.ph.remove(i); }); }
}
