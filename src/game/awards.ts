import { h } from '../ui/ui';
import type { Game } from './game';
import { ENDS } from './levels';
import { MEMES } from './meme';
import { rec, saveRec } from './state';
import { PLACES } from '../world/landmarks';

/** What the player has done, over all stories. */
export const R = rec(); let dirty = false, wait = 0;
export const count = (k: string, n = 1) => { R.n[k] = (R.n[k] ?? 0) + n; dirty = true; };
export const best = (k: string, v: number) => { if (v > (R.n[k] ?? 0)) { R.n[k] = v; dirty = true; } };
export const keepRec = () => { if (dirty) { dirty = false; saveRec(R); } };
const n = (k: string) => R.n[k] ?? 0, RIDES = ['cycle', 'scooter', 'bike', 'auto', 'car'], km = () => RIDES.reduce((a, k) => a + n('m_' + k), 0) / 1000;
const kinds = (g: Game) => RIDES.filter((k) => n('m_' + k) > 50).length + (g ? 0 : 0), ends = (g: Game) => Object.keys(ENDS).filter((k) => g.s.flags['end_' + k]).length, been = (g: Game) => PLACES.filter((p) => g.s.flags['been_' + p.id]).length, lvl = (g: Game) => Math.max(g.s.level, g.s.flags.top ?? 0);
/** Name, what to do, how far, how much is needed. */
type Award = [id: string, name: string, how: string, now: (g: Game) => number, need: number];
export const AWARDS: Award[] = [
  ['dhuan', 'Pehla Dhuan', 'Pehla sutta jalao', () => n('sutta'), 1], ['chimney', 'Chalti Phirti Chimney', '25 sutte', () => n('sutta'), 25], ['quit', 'Nimbu Toffee', 'Sutta chhod do', (g) => g.s.flags.quit ?? 0, 1],
  ['murga', 'Naya Murga', 'Pehla adhyay poora karo', lvl, 1], ['aadha', 'Aadha Syllabus', '4 adhyay poore karo', lvl, 4], ['poora', 'Syllabus Poora Hai', 'Saare 8 adhyay poore karo', lvl, 8], ['end1', 'Result Aa Gaya', 'Koi ek ending dekho', ends, 1], ['end6', 'Chhe Zindagiyan', 'Saari 6 endings dekho', ends, 6],
  ['ira', 'Neeche Aa Jao', 'Ira ko phone karke bulao', () => n('call'), 1], ['hug', 'Jaadu Ki Jhappi', '10 jhappi', () => n('hug'), 10], ['kiss', 'Dil 140 Par', 'Ira ko kiss karo', () => n('kiss'), 1], ['trip', 'Pichhli Seat Uski', 'Ira ke saath ek trip', () => n('trip'), 1], ['trips', 'Poora Kota, Do Helmet', 'Ira ke saath 8 trips', () => n('trip'), 8], ['ira100', 'Dil Ka Topper', 'Ira ka rishta 100', (g) => g.s.ira, 100],
  ['km10', 'RC Mat Poochhna', '10 km gaadi chalao', km, 10], ['km60', 'Rapido Captain', '60 km gaadi chalao', km, 60], ['all5', 'Sab Chala Leta Hoon', 'Cycle, scooty, bike, auto aur car chalao', kinds, 5], ['fast', 'Challan Pakka', '130 km/h', () => n('top'), 130], ['walk', 'Paidal Dropper', '5 km paidal', () => n('m_foot') / 1000, 5], ['crash', 'Ye Kaise Ho Gaya', '15 baar giro', () => n('crash'), 15], ['steal', 'EMI Baaki Hai Uski', '5 chalti gaadiyan chheeno', () => n('snatch'), 5],
  ['bomb', 'Diwali Saal Bhar', '30 sutli bomb', () => n('bomb'), 30], ['tab', 'Bill Papa Ko Bhejna', 'Tabahi mein ₹50,000', (g) => g.s.best.quick ?? 0, 50000], ['mukka', 'Chhota Pandit Nahi Hoon', '10 logon ko chit karo', () => n('dhulai'), 10], ['roka', 'Deewar', '10 waar sahi waqt par roko', () => n('parry'), 10], ['mode', 'Poora Kota Band', 'Tabahi mode mein ₹10 lakh', (g) => g.s.best.mode ?? 0, 1000000], ['khamba', 'Bijli Gul', '25 khambe ya ped giraao', () => n('fell'), 25], ['jalao', 'Insurance Claim', '20 gaadiyan uda do', () => n('burnt'), 20], ['holi', 'Bura Na Maano', '10 logon ko pichkari se rango', () => n('holi'), 10], ['meme5', 'Meme Lord', '8 meme kholo', (g) => g.s.memes.length, 8], ['memes', 'Poora Template', 'Saare meme kholo', (g) => g.s.memes.length, Object.keys(MEMES).length], ['tour', 'Kota Darshan', 'Saari khaas jagahein dekho', been, PLACES.length], ['photo', 'Photographer', 'Photo mode mein 5 photo', () => n('photo'), 5], ['cash', 'Lakshmi Aayi', 'Jeb mein ₹5,000', (g) => g.s.cash, 5000], ['dimaag', 'Dimaag Ki Batti', 'Dimaag 90', (g) => g.s.dimaag, 90], ['time', 'Padhai Kab Karega', '3 ghante khelo', () => n('time') / 3600, 3],
];
const line: Award[] = []; let busy = false;
function pop(g: Game) { if (busy || !line.length || g.ui.modal || g.paused) return; busy = true; const a = line.shift()!, e = h('<div class="award"><i>★</i><div><small>Uplabdhi</small><b></b><span></span></div></div>'); e.querySelector('b')!.textContent = a[1]; e.querySelector('span')!.textContent = a[2]; g.ui.root.append(e); g.a.fxs('level', 0.7); setTimeout(() => e.classList.add('gone'), 4200); setTimeout(() => { e.remove(); busy = false; }, 4800); }
/** Once per frame while playing. */
export function follow(g: Game, dt: number) {
  const P = g.P, v = P.speed; R.n.time = n('time') + dt; if (v > 0.4 && v < 90) R.n['m_' + (P.veh?.kind ?? 'foot')] = n('m_' + (P.veh?.kind ?? 'foot')) + v * dt; if (P.veh && !P.auto) best('top', Math.round(v * 3.6)); if ((wait -= dt) > 0) return; wait = 1; dirty = true;
  for (const a of AWARDS) if (!R.got[a[0]] && a[3](g) >= a[4]) { R.got[a[0]] = Date.now(); line.push(a); saveRec(R); } pop(g); if (Math.floor(n('time')) % 15 === 0) keepRec();
}
export const got = () => AWARDS.filter((a) => R.got[a[0]]).length;
const num = (v: number) => (v >= 100 ? Math.floor(v).toLocaleString('en-IN') : String(Math.floor(v * 10) / 10));
/** The page with all achievements and the player's numbers. */
export function awardsPage(g: Game, el: HTMLElement) {
  el.innerHTML = `<div class="awh"><b></b><div class="prog"><i style="width:${(got() / AWARDS.length) * 100}%"></i></div></div><div class="aws"></div><h4>Tumhara record</h4><div class="recs"></div>`; el.querySelector('.awh b')!.textContent = `${got()} / ${AWARDS.length} uplabdhiyan`; const L = el.querySelector('.aws')!, S = el.querySelector('.recs')!;
  for (const a of [...AWARDS].sort((p, q) => +!!R.got[q[0]] - +!!R.got[p[0]])) { const ok = !!R.got[a[0]], v = ok ? a[4] : Math.min(a[4], a[3](g)), e = h(`<div class="aw${ok ? ' ok' : ''}"><i>${ok ? '★' : '☆'}</i><div><b></b><span></span></div><small></small></div>`); e.querySelector('b')!.textContent = a[1]; e.querySelector('span')!.textContent = a[2]; e.querySelector('small')!.textContent = ok ? 'Mil gayi' : `${num(v)} / ${num(a[4])}`; L.append(e); }
  const t = n('time'); for (const [a, b] of [['Khela', `${Math.floor(t / 3600)} gh ${Math.floor((t % 3600) / 60)} min`], ['Gaadi chalayi', `${km().toFixed(1)} km`], ['Paidal chala', `${(n('m_foot') / 1000).toFixed(1)} km`], ['Sabse tez', `${n('top')} km/h`], ['Sutte', num(n('sutta'))], ['Giraavat', num(n('crash'))], ['Bomb', num(n('bomb'))], ['Jhappi aur kiss', `${n('hug')} + ${n('kiss')}`], ['Ira ke saath trips', num(n('trip'))], ['Log chit', num(n('dhulai'))], ['Khud pite', num(n('pit'))], ['Tabahi mode record', '₹' + (g.s.best.mode ?? 0).toLocaleString('en-IN')], ['90 second record', '₹' + (g.s.best.quick ?? 0).toLocaleString('en-IN')]]) { const e = h('<div><span></span><b></b></div>'); e.querySelector('span')!.textContent = a; e.querySelector('b')!.textContent = b; S.append(e); }
}
