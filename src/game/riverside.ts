import * as THREE from 'three';
import { boat } from '../world/river';
import type { Game } from './game';
import { tour } from './tour';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** In front of the great bell, where Arpit stands to ring it. */
export const BELL = { x: -564, z: -1668 };

/** Takes a seat on a bench and looks out over the water. */
async function sit(g: Game, x: number, z: number, side: 1 | -1, lines: string[], gain: () => void) {
  const P = g.P, y = g.e.city.height(x, z, 0.1), yaw = side > 0 ? Math.PI : 0; g.busy = true; P.carried = { pos: V(x, y + 0.06, z - side * 0.02), yaw }; P.frozen = true; P.override = P.smoking ? 'sitSutta' : 'sit'; P.cine = { pos: V(x - 2.6, y + 1.35, z + side * 2.7), look: V(x + 6, y + 1.5, z - side * 30), fov: 50, drift: V(0.05, 0.01, 0) }; g.ui.bars(true);
  try { await g.wait(1); await g.talk([pick(lines)], [], { cam: false }); } finally { P.carried = null; P.frozen = false; P.override = null; P.cine = null; g.busy = false; g.ui.bars(false); } gain();
}
/** Across the front of the ghats by boat, from one landing to the other. */
async function ride(g: Game, from: [number, number], to: [number, number], lines: [number, string][]) {
  const P = g.P, s = g.s; if (s.cash < 50) { g.ui.toast('Naavik: ₹50. Udhaar pe sirf doobta hai aadmi.', 'bad'); return; } s.cash -= 50; const o = boat(g.e.city, 0), c = g.e.city, y = -4.5, dir = Math.sign(to[0] - from[0]), way = new THREE.CatmullRomCurve3([V(from[0], 0, from[1]), V(from[0] + dir * 14, 0, from[1] - 14), V(from[0] + dir * 60, 0, -1776), V((from[0] + to[0]) / 2, 0, -1792), V(to[0] - dir * 60, 0, -1772), V(to[0] - dir * 14, 0, to[1] - 12), V(to[0], 0, to[1])], false, 'centripetal'), L = way.getLength();
  let d = 0, v = 0, t = 0; const at = V(), n = V(), seat = V(), eye = V(), look = V(), left = [...lines]; g.e.scene.add(o); g.busy = true; P.dismount(false); P.frozen = true; P.override = 'sit'; g.ui.bars(true); g.a.fxs('drag'); P.cine = { pos: eye, look, fov: 58 };
  const place = (dt: number) => { t += dt; v += ((L - d < 34 ? Math.max(0.7, (L - d) * 0.26) : 9) - v) * Math.min(1, dt * 0.7); d = Math.min(L, d + v * dt); const u = d / L; way.getPointAt(u, at); way.getTangentAt(Math.min(0.9999, u), n); const a = Math.atan2(n.x, n.z); o.position.set(at.x, y + Math.sin(t * 1.3) * 0.05, at.z); o.rotation.set(Math.sin(t * 1.1) * 0.02 - v * 0.004, a, Math.sin(t * 0.9) * 0.025); seat.set(0, 0.04, -0.55).applyEuler(o.rotation).add(o.position); P.carried = { pos: seat, yaw: a }; const w = a + 2.55 + Math.sin(t * 0.11) * 1.15, r = 5.6 + Math.sin(t * 0.07) * 1.2; eye.set(at.x + Math.sin(w) * r, y + 2.3 + Math.sin(t * 0.13) * 0.5, at.z + Math.cos(w) * r); look.set(at.x + n.x * 5, y + 2.1, at.z + n.z * 5); };
  place(0); try { await g.run((dt) => { place(dt); if (left.length && d / L > left[0][0]) g.ui.toast('Naavik: ' + left.shift()![1], '', 5200); return d >= L - 0.4; }); }
  finally { g.e.scene.remove(o); o.geometry.dispose(); P.carried = null; P.frozen = false; P.override = null; P.cine = null; g.busy = false; g.ui.bars(false); P.teleport(to[0], to[1] + 23, Math.PI * (to[1] > -1800 ? 0 : 1)); void c; } g.gain({ josh: 12, saans: 4 });
}
/** Things to do at the riverfront, the barrage and out on the highway. They wait there in free roam, whatever else is going on. */
export function riverside(g: Game) {
  const c = g.e.city, s = g.s; if (!c.river || !c.highway) return;
  const spot = (x: number, z: number, label: string, fn: () => unknown, r = 2, car = false) => { g.spot(x, z, label, fn, r, () => g.free && !g.place && !g.cops.length && (car || !g.P.veh)); Object.assign(g.spots[g.spots.length - 1], { keep: true }); }, first = (k: string) => { const q = `done_${g.s.level}_${k}`, n = !g.s.flags[q]; g.s.flags[q] = 1; return n; }, say = (l: string[]) => g.talk(l, [], { cam: false }), pay = (n: number) => { if (g.s.cash < n) { g.ui.toast(`₹${n} chahiye`, 'bad'); return false; } g.s.cash -= n; return true; }; void s;
  // the great bell
  spot(BELL.x, BELL.z, 'Ghanta bajao', async () => { c.river!.ring(); g.a.fxs('ghanta'); g.P.kick(0.8); g.people.panic(g.P.pos, 60); for (const n of g.people.crowd) if (n.pos.distanceTo(g.P.pos) < 40 && Math.random() < 0.6) g.shout(n, pick(['KYAAA?', 'Kaan gaye!', 'Exam shuru ho gaya kya?', 'Chhutti! Chhutti!'])); g.reel.cap('Ye lo ghanta'); if (!g.s.flags.bell) { g.s.flags.bell = 1; await g.wait(1.4); await g.talk(['Arpit[point]: Papa ne poocha tha result kya aaya. Ye aaya.', '!samjh']); g.gain({ izzat: 5 }); } }, 13);
  spot(-388, -1676, 'Chambal Mata ko pranaam', async () => { g.a.fxs('bell'); g.P.override = 'maaf'; await g.wait(1.6); g.P.override = null; if (first('mata')) g.gain({ josh: 12, saans: 4 }); g.ui.toast(pick(['Mann shaant hua', 'Mata ne suna. Rank ka promise nahi kiya.']), 'good'); }, 5);
  // the benches
  const calm = ['Arpit[sit]: Nadi ko dekho. Na attendance, na internal. Bas beh rahi hai.', 'Arpit[sit]: Chambal mein ghadiyal hain. Coaching mein bhi. Wahan fees lete hain.', 'Arpit[sit]: Is paar Kota, us paar bhi Kota. Bhaag ke jaaoge kahan?', 'Arpit[sit]: Paani ulta nahi behta. Fees bhi nahi.'], rest = () => { if (first('ghat')) g.gain({ josh: 10, saans: 2 }); };
  // every bench of the promenades: 13 m from the corner, then one every 12.57 m
  for (const q of c.river.sec) for (let i = 0; i < 6; i++) { const u = 13 + i * 12.57, x = q.side > 0 ? q.a + u : q.b - u, z = q.q + q.side * 8.6; spot(x, z - q.side * 0.5, 'Baith ke nadi dekho', () => sit(g, x, z, q.side, calm, rest), 1.3); }
  spot(-652, -1676, 'Jagmandir dekho', async () => { await say(['Arpit: Jagmandir. Rani ne jheel ke beech mahal maanga, raja ne bana diya. Maine Ira se notes maange, usne ₹40 le liye.']); if (first('jag')) g.gain({ dimaag: 1 }); }, 3);
  spot(-476, -1678, 'Hathi se poocho', async () => { await say(['Arpit: Hathi bhaiya, rank aayegi?', 'Hathi: ...', 'Arpit[stare]: Isne bhi seen karke chhod diya.', '!bolu']); if (first('hathi')) g.gain({ dimaag: 1 }); }, 4);
  spot(-300, -1672, 'Darwaza dekho', () => say([pick(['Arpit: Itna bada gate. Aur meri coaching ka gate 7:01 pe band ho jata hai.', 'Arpit: Raja log andar aate the, haathi pe. Main aaya hoon, scooty pe. Petrol khatam.'])]), 4);
  // boats and snacks
  const east: [number, number] = [221, -1744], west: [number, number] = [-388, -1712];
  spot(220.8, -1686, 'Naav: Chambal Mata tak · ₹50', () => ride(g, east, west, [[0.1, 'Life jacket hai. Career jacket nahi hai.'], [0.3, 'Right mein Kanak Mahal. Itna sona sirf coaching ke owner ke paas hota hai.'], [0.55, 'Chambal mein ghadiyal hain. Daro mat, fees nahi maangte.'], [0.8, 'Saamne Chambal Mata. Itni oonchi toh papa ki umeed bhi nahi.']]), 2.6);
  spot(-388, -1689.5, 'Naav: Boat Club tak · ₹50', () => ride(g, west, east, [[0.1, 'Peeche mat dekho beta. Backlog wahi khada hai.'], [0.3, 'Left mein Mukut Mahal. Taj rank ek ko milta hai, baaki sab ticket lete hain.'], [0.55, 'Barrage ke 19 gate hain. Entrance ek ka bhi nahi.'], [0.8, 'Boat Club aa gaya. Utarna padega. Drop hona toh tumhe aata hai.']]), 2.6);
  spot(195, -1686, 'Kachori · ₹20', () => { if (!pay(20)) return; g.a.fxs('sip'); g.gain({ josh: 8 }); g.react('eat'); g.ui.toast(pick(['Kota ki kachori. Hing itni ki doubt bhi clear', 'Do kachori aur sab maaf']), '', 2600); });
  spot(203.6, -1686, 'Kulhad chai · ₹15', () => { if (!pay(15)) return; g.a.fxs('sip'); g.gain({ josh: 9 }); g.react('eat'); g.ui.toast('Kulhad garam, zindagi thandi', '', 2600); });
  spot(212.2, -1686, 'Ice cream · ₹30', () => { if (!pay(30)) return; g.a.fxs('sip'); g.gain({ josh: 10, saans: -1 }); g.react('eat'); g.ui.toast('Pighal gayi. Jaise mera study plan.', '', 2600); });
  spot(-985, -1700, 'Barrage dekho', async () => { await say([pick(['Arpit: 19 gate. Aur ek bhi IIT ka nahi.', 'Arpit: Paani rokna aasan hai. Reel dekhna rok ke dikhao.'])]); if (first('barrage')) g.gain({ dimaag: 1 }); }, 5, true);
  // the way out of town
  const out = async () => { const r = await g.ask(null, 'Constable Meena', 'Ruko! Kota se bahar? Selection letter dikhao.', [{ t: 'Dropper hoon. Bas hawa khaane aaya tha.' }, { t: 'Letter raaste mein hai. Do saal se.', s: 'Izzat +1' }, { t: 'Papa se baat karni hai.', s: 'Josh +4' }]); await say([['Constable Meena: Hawa free hai. Aage ka raasta nahi. Chalo wapas.', 'Constable Meena: Mera bhi beta wahi bolta hai. Chai pi ke jaana.', 'Constable Meena: Phone karo, beta. Phir seedha hostel. Dono khush rahenge.'][r]]); if (first('seema')) g.gain(r === 1 ? { izzat: 1 } : r === 2 ? { josh: 4 } : { josh: 1 }); };
  spot(232, -2914, 'Kota se bahar?', out, 14, true); spot(629.5, 1569, 'Kota se bahar?', out, 14, true);
  const T = (f: [number, number, number], x: number, z: number): [number, number] => [f[0] + x * Math.cos(f[2]) + z * Math.sin(f[2]), f[1] - x * Math.sin(f[2]) + z * Math.cos(f[2])], toll: [number, number, number] = [251.45, -2408, 0.0046], dhaba: [number, number, number] = [258.41, -2266, 0.1063], pump: [number, number, number] = [258.84, -2262, 0.11];
  for (const [x, z] of [[-6.3, 1.6], [6.3, -1.6]]) spot(...T(toll, x, z), 'Toll uncle', () => say([pick(['Toll Uncle: Car ₹75, truck ₹250. Dropper free hai beta, tumne bahut de diya.', 'Toll Uncle: FASTag hai? Nahi? Selection bhi nahi? Jao, jao.', 'Toll Uncle: Roz hazaar log Kota aate hain. Jaate waqt sab chup rehte hain.'])]), 3, true);
  spot(...T(dhaba, -30.5, -2), 'Khaat par leto', async () => { const P = g.P; g.busy = true; P.frozen = true; P.override = 'sleep'; g.ui.bars(true); await g.wait(0.6); await g.black('<h2>Ek ghante baad</h2><p>Truck wale ne kambal odha diya</p>', () => { g.s.hour = (g.s.hour + 1) % 24; }, 0.8); P.frozen = false; P.override = null; g.busy = false; g.ui.bars(false); if (first('khaat')) g.gain({ josh: 12, saans: 5 }); }, 2.2);
  spot(...T(dhaba, -18.6, -7), 'Truck ke peeche padho', () => say([pick(['Arpit: "Buri nazar wale, pehle selection le le." Truck wale bhi mock lete hain?', 'Arpit: "Horn OK Please." Bas yahi ek cheez hai jo OK hai.'])]), 3);
  spot(...T(pump, 20, 6), 'Tank full karo', () => say([pick(['Pump Wala: Petrol, diesel ya syllabus? Syllabus ka tank kabhi full nahi hota.', 'Pump Wala: Zero dekh lo sir. Arpit: Roz dekhta hoon. Test mein.'])]), 4, true);
  // the auto that goes to the other sights
  spot(-318, -1650, 'Auto: kahin aur chalo', () => void tour(g), 2.6);
  // the Chambal is deep: whoever goes in is pulled out again, without the vehicle
  const dip = async () => {
    const P = g.P, x = P.pos.x, south = P.pos.z > -1807, had = P.veh?.kind; g.busy = true; g.a.fxs('splash'); P.kick(0.5); P.dismount(false); P.frozen = true;
    await g.black(`<h2>CHHAPAAK!</h2><p>${pick(['Machhuare ne baal pakad ke nikaala', 'Tairna syllabus mein nahi tha', 'Ghadiyal ne dekha, socha, chhod diya', 'Chambal ne bhi reject kar diya'])}</p>`, async () => { const q = c.river!.sec.find((o) => o.side === (south ? 1 : -1) && x >= o.a && x <= o.b), n = c.nearest(x, south ? -1650 : -1965), z = q ? q.q + (south ? 6 : -6) : n.z; g.P.teleport(q ? x : n.x, z, south ? 0 : Math.PI); await g.stream(q ? x : n.x, z, 90); }, 0.7);
    P.frozen = false; g.busy = false; g.gain({ josh: -4, saans: -3, izzat: -1 }); g.react('crash'); if (had) g.ui.toast(had === 'cycle' ? 'Cycle Chambal mein. Wapas nahi aayegi.' : 'Gaadi Chambal mein. EMI phir bhi chalegi.', 'bad', 3600);
  };
  // whoever strolls here has been here
  let t = 0, u = 0; g.shore = (dt) => {
    const P = g.P, p = P.pos; if ((u += dt) > 0.2) { u = 0; const q = c.river!.pool(p.x, p.z); if (q !== null && p.y < q - 1 && !g.busy && !P.carried && !P.ch.rag && !g.place) { void dip(); return; } }
    if ((t += dt) < 1.5) return; t = 0; if (!g.free || g.s.flags.been_river || p.x < -960 || p.x > 272 || p.z > -1652 || p.z < -1960) return; g.s.flags.been_river = 1; g.gain({ josh: 10 }); g.react('place'); g.ui.toast('CHAMBAL RIVERFRONT. Itna saaf ki lagta hi nahi Kota hai.', 'good', 4200);
  };
}
