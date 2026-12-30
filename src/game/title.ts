import * as THREE from 'three';
import { h } from '../ui/ui';
import { credits } from './menus';
import { awardCount, page } from './options';
import { gamepad, K } from './keys';
import { LEVELS, ENDS } from './levels';
import { EXTRA, MEMES } from './meme';
import { PLACES } from '../world/landmarks';
import { load, once, seen, type State } from './state';
import type { Game } from './game';
import type { Npc } from './people';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), over = () => document.getElementById('over')!;
/** The street of the title picture: a real lane in Rajeev Gandhi Nagar. */
const LANE = { x: -179.26, z: -56.34, tx: -0.077, tz: -0.997 };
const TIPS = ['Sutta se Josh badhta hai, Saans ghat-ti hai. Bilkul zindagi ki tarah.', '[[phone]] dabao, Ira ko phone karo. Wo neeche aa jaayegi.', 'Kisi bhi gaadi ke paas [[ride]]. RC mat poochhna.', '[[auto]] dabao, gaadi khud chalegi. Tum bas khidki se dekho.', '[[bomb]] se sutli bomb. Diwali saal bhar.', 'Tapri par udhaar band hai. Gyaan chalu hai.', 'Naksha asli hai. Galiyan, circles, hostel. Sab.', 'Warden so raha ho toh [[sneak]] se jhuk ke chalo.'];
/** The wordmark. The line under it is the syllabus, as far as it is done. */
const mark = (done: number) => `<div class="mark"><h1 aria-label="Syllabus Baaki Hai"><span>सिलेबस</span><span>बाकी है</span></h1><div class="prog"><i style="width:${Math.max(3, done)}%"></i></div><p>Syllabus Baaki Hai<b>${Math.round(done)}% poora</b></p></div>`;
const progress = (s: State | null) => (!s ? 0 : (Math.min(32, s.level * 4 + s.task) / 32) * 100);

// ---------- loading
export function loading() {
  const s = load(), e = h(`<div id="load">${mark(progress(s))}<div class="foot"><p class="tip"></p><div class="bar"><i></i></div><p class="say"></p></div></div>`); over().append(e); const b = e.querySelector<HTMLElement>('.bar i')!, p = e.querySelector('.say')!, tip = e.querySelector('.tip')!; let k = Math.floor(Math.random() * TIPS.length); const next = () => { tip.textContent = K(TIPS[k++ % TIPS.length]); }; next(); const t = setInterval(next, 3600);
  return { set: (n: number, w: string) => { b.style.transform = `scaleX(${n / 10})`; p.textContent = w; }, end: () => { clearInterval(t); e.classList.add('gone'); setTimeout(() => e.remove(), 1100); } };
}
/** 18+ once, then "press anything". Also the click that lets the sound start. */
export function entry(g: Game): Promise<void> {
  for (const p of Object.values(POSTER)) new Image().src = p; /* so the posters are there when the menu opens */
  return new Promise((ok) => {
    if (!seen('18')) { const e = h('<div id="gate"><div class="box"><b>18+</b><h2>Sirf adults ke liye</h2><p>Is game mein gaali, sutta, daru aur ghatiya faisle hain. Fan-made parody hai, kisi coaching ya brand se rishta nahi. Asli zindagi mein ye sab mat karna.</p><div class="row"><button class="go">Main 18+ hoon</button><button>Mummy aa gayi</button></div></div></div>'); over().append(e); const [y, n] = Array.from(e.querySelectorAll('button')); y.focus(); y.onclick = () => { once('18'); g.a.start(); g.a.fxs('ok'); e.remove(); ok(); }; n.onclick = () => { e.querySelector('p')!.textContent = 'Jaldi tab band karo. Padhai ka tab kholo. Muskurana mat.'; }; return; }
    const e = h(`<div id="press"><p>${g.input.touch ? 'Shuru karne ke liye tap karo' : 'Shuru karne ke liye koi bhi key dabao'}</p></div>`), pad = window.setInterval(() => { if (gamepad()?.buttons.some((b) => b.pressed)) go(); }, 60), go = () => { clearInterval(pad); removeEventListener('keydown', go); e.remove(); g.a.start(); g.a.fxs('ok'); ok(); }; e.addEventListener('pointerdown', go); addEventListener('keydown', go); over().append(e);
  });
}
// ---------- the live street behind the menu
type Shot = 'hero' | 'drone' | 'ira' | 'rush';
export class Stage {
  private raf = 0; private shot: Shot = 'hero'; private t0 = 0; private ira: Npc | null = null; private lamp: any; private f = V(LANE.tx, 0, LANE.tz); private s = V(LANE.tz, 0, -LANE.tx); private dip = h('<div class="dip"></div>');
  constructor(private g: Game) {}
  async open() {
    const { g, f, s } = this, P = g.P; g.busy = true; g.hour(21.5); g.hourLock = true; G_wet(g); g.ui.hud(false); P.dismount(false); P.teleport(LANE.x, LANE.z, Math.atan2(f.x, f.z)); P.frozen = true; P.override = null; await g.stream(LANE.x, LANE.z, 120); const q = P.pos.clone().addScaledVector(f, 15).addScaledVector(s, 1.2); this.ira = g.people.add('ira', 'Ira', q.x, q.z, Math.atan2(-f.x, -f.z), 'poise'); this.ira.close = true;
    this.lamp = { x: q.x - f.x * 1.6 + s.x, y: 2.3, z: q.z - f.z * 1.6 + s.z, color: new THREE.Color(1, 0.62, 0.62), power: 0.05, radius: 6, w: 1, always: true }; g.e.extra.push(this.lamp); over().append(this.dip); this.t0 = performance.now(); const run = () => { this.raf = requestAnimationFrame(run); this.frame(); }; run();
  }
  show(k: Shot) { if (k === this.shot) return; this.dip.classList.remove('on'); void this.dip.offsetWidth; this.dip.classList.add('on'); setTimeout(() => { this.shot = k; this.t0 = performance.now(); }, 170); }
  frame() {
    const { g, f, s } = this, P = g.P, t = (performance.now() - this.t0) / 1000, at = (a: number, b: number, y: number) => V(LANE.x, P.pos.y + y, LANE.z).addScaledVector(f, a).addScaledVector(s, b); let pos: THREE.Vector3, look: THREE.Vector3, fov = 46;
    if (this.shot === 'hero') { const w = Math.sin(t * 0.12); pos = at(-2.75 + 0.12 * w, 0.62 + 0.08 * Math.sin(t * 0.17), 1.3 + 0.05 * w); look = at(6, 0.05, 1.95); } else if (this.shot === 'drone') { const k = 1 - Math.exp(-t * 0.35); pos = at(-10 + 14 * k + t * 0.35, 2 * Math.sin(t * 0.1), 9 + 13 * k); look = at(46 + t * 0.35, 0, 3); fov = 58; } else if (this.shot === 'ira') { const w = t * 0.05; pos = at(15 - 2.25 + 0.1 * Math.sin(w * 3), 1.05 + 0.45 * Math.sin(0.5 + w), 1.5); look = at(15, 1.28, 1.36); fov = 34; } else { const L = 62, d = (t * 9) % L; pos = at(-4 + d, -1.1, 0.62); look = at(12 + d, -0.4, 1.35); fov = 72; if (d < 0.3 && t > 1) { this.dip.classList.remove('on'); void this.dip.offsetWidth; this.dip.classList.add('on'); } }
    P.cine = { pos, look, fov, t: 1 }; if (this.ira) this.ira.ch.look = this.shot === 'ira' ? g.e.cam.position : null;
  }
  close() { const { g } = this; cancelAnimationFrame(this.raf); if (this.ira) g.people.drop(this.ira); this.ira = null; g.e.extra = g.e.extra.filter((l) => l !== this.lamp); this.dip.remove(); const P = g.P; P.cine = null; P.frozen = false; P.override = null; g.busy = false; g.hourLock = false; g.ui.hud(true); }
}
const G_wet = (g: Game) => { g.wetTo = 1; g.rainTo = 0; };
// ---------- the menu
/** One poster per mode, filmed in the game itself. */
const POSTER = { kahani: new URL('../ui/modes/kahani.webp', import.meta.url).href, kota: new URL('../ui/modes/kota.webp', import.meta.url).href, ira: new URL('../ui/modes/ira.webp', import.meta.url).href, tabahi: new URL('../ui/modes/tabahi.webp', import.meta.url).href, nabbe: new URL('../ui/modes/nabbe.webp', import.meta.url).href, adhyay: new URL('../ui/modes/adhyay.webp', import.meta.url).href };
type Item = { t: string; k?: string; shot?: Shot; head: string; text: string; stat?: [string, string][]; bar?: number; sub?: () => Item[]; run?: () => void; off?: boolean; pic?: string };
export function menu(g: Game, st: Stage): Promise<string> {
  return new Promise((ok) => {
    const s = load(), prog = progress(s), top = Math.max(s?.flags.top ?? 0, s?.level ?? 0), n = (o: Record<string, unknown>, p = '') => Object.keys(o).filter((k) => s?.flags[p + k]).length, story = !!s && (s.level > 0 || s.task > 0), lv = s && s.level < 8 ? LEVELS[s.level] : null;
    const e = h(`<div id="title">${mark(prog)}<nav></nav><aside></aside><div class="low"><div class="more"></div><p>18+ · Fan-made parody. Kisi coaching, brand ya vyakti ne ise endorse nahi kiya. Smoking kills. Map © OpenStreetMap, Overture · <a href="/about" target="_blank">Game ke baare mein</a></p></div></div>`), N = e.querySelector('nav')!, A = e.querySelector('aside')!, M = e.querySelector('.more')!; let list: Item[] = [], at = 0; const stack: Item[][] = [];
    const chapters = (): Item[] => LEVELS.map((L, i) => ({ t: `${i + 1}. ${L.name}`, k: i <= top ? 'ch:' + i : undefined, off: i > top, shot: 'hero' as Shot, head: L.name, text: i > top ? 'Abhi band hai. Pehle pichhla adhyay poora karo.' : L.line, stat: L.tasks.map((t) => [t.when === 'DIN' ? 'Din' : 'Raat', t.name] as [string, string]) }));
    const kahani = (): Item[] => [...(story ? [{ t: 'Naya game', k: 'new', shot: 'hero' as Shot, head: 'Shuru se', text: 'Purani kahani mit jaayegi. Khuli hui endings bani rahengi.' }] : []), { t: 'Adhyay chuno', shot: 'hero', head: '8 adhyay, 32 kaam', text: 'Jo khul chuke hain unhe phir se khelo.', sub: chapters }];
    const main: Item[] = [
      { t: story ? (lv ? 'Kahani jaari rakho' : 'Kahani khatam. Ghoomo') : 'Kahani shuru karo', k: story ? 'cont' : 'new', pic: POSTER.kahani, shot: 'hero', head: lv && story ? `Adhyay ${s!.level + 1}: ${lv.name}` : 'Umar 27. Attempt number: chhodo.', text: lv && story ? `Agla kaam: ${lv.tasks[s!.task]?.name}. ${lv.tasks[s!.task]?.brief}` : 'Ek saal, 8 adhyay, din aur raat ke 32 kaam, 6 endings. Aur ek ladki jo ₹1 mein xerox karti hai.', stat: story ? [['Dimaag', String(Math.round(s!.dimaag))], ['Izzat', String(Math.round(s!.izzat))], ['Jeb', '₹' + Math.round(s!.cash).toLocaleString('en-IN')]] : undefined, bar: story ? prog : undefined },
      { t: 'Khula Kota', k: 'free', pic: POSTER.kota, shot: 'drone', head: 'Poora sheher tumhara', text: 'Koi bhi gaadi uthao, khud chalao ya auto-drive par chhod do. Rajeev Gandhi Nagar se Talwandi tak, asli galiyan.', stat: [['Ilaake', '6'], ['Asli sadkein', '47 km'], ['Alag jagahein', String(PLACES.length)]] },
      { t: 'Ira se milo', k: 'ira', pic: POSTER.ira, shot: 'ira', head: 'Ira, 25', text: 'Gulmohar Girls PG. Phone karo, neeche aayegi. Phir Kota tumhara, aur pichhli seat uski.', stat: [['Dil ka rishta', `${Math.round(s?.ira ?? 0)} / 100`]], bar: s?.ira ?? 0 },
      { t: 'Tabahi Mode', k: 'mode', pic: POSTER.tabahi, shot: 'rush', head: 'Koi bhi hathiyaar. Poora Kota.', text: 'Bat, hathauda, chappal, Diwali rocket, pressure cooker... Todo, jalao, udaao. Police aayegi, phir aur aayegi.', stat: [['Hathiyaar', '10'], ['Record', '₹' + (s?.best.mode ?? 0).toLocaleString('en-IN')]] },
      { t: '90 second Tabahi', k: 'tab', pic: POSTER.nabbe, shot: 'rush', head: '90 second. Sab tod do.', text: 'Gas cylinder, carton, gaadiyan. Jitna bada bill, utna bada naam.', stat: [['Record', '₹' + (s?.best.quick ?? 0).toLocaleString('en-IN')]] },
      { t: 'Adhyay aur naya game', pic: POSTER.adhyay, shot: 'hero', head: '8 adhyay, 32 kaam', text: story ? `${Math.min(8, top + 1)} adhyay khul chuke hain.` : 'Kahani shuru karte hi pehla adhyay khulega.', stat: [['Endings', `${n(ENDS, 'end_')} / 6`], ['Memes', `${s?.memes.length ?? 0} / ${Object.keys(MEMES).length}`], ['Kota Darshan', `${PLACES.filter((p) => s?.flags['been_' + p.id]).length} / ${PLACES.length}`]], sub: kahani },
    ];
    const detail = (i: Item) => { A.innerHTML = '<h2></h2><p></p><dl></dl>'; A.querySelector('h2')!.textContent = i.head; A.querySelector('p')!.textContent = i.text; const d = A.querySelector('dl')!; for (const [a, b] of i.stat ?? []) { const r = h('<div><dt></dt><dd></dd></div>'); r.querySelector('dt')!.textContent = a; r.querySelector('dd')!.textContent = b; d.append(r); } if (i.bar !== undefined) A.append(h(`<div class="prog"><i style="width:${Math.max(2, Math.min(100, i.bar))}%"></i></div>`)); A.classList.remove('in'); void A.offsetWidth; A.classList.add('in'); };
    const focus = (i: number, snd = true) => { at = (i + list.length) % list.length; N.querySelectorAll('button').forEach((b, k) => { b.classList.toggle('on', k === at); if (k === at) b.scrollIntoView({ block: 'nearest' }); }); detail(list[at] ?? main[0]); if (list[at]?.shot) st.show(list[at].shot!); if (snd) g.a.fxs('click'); };
    const pick = (i: Item) => { if (i.off) { g.a.fxs('bad'); return; } g.a.fxs('ok'); if (i.sub) { stack.push(list); draw(i.sub()); return; } if (i.run) { i.run(); return; } if (!i.k) return; if (i.k === 'new' && story && !stack.length) return; removeEventListener('keydown', key); clearInterval(pad); e.classList.add('gone'); setTimeout(() => e.remove(), 450); ok(i.k); };
    const back = () => { const l = stack.pop(); if (l) { g.a.fxs('click'); draw(l); } };
    const draw = (l: Item[]) => { list = l[l.length - 1]?.t === 'Wapas' || l === main ? l : [...l, { t: 'Wapas', head: list[at]?.head ?? '', text: '', run: back }]; N.innerHTML = ''; N.classList.toggle('long', list.length > 6); e.classList.toggle('posters', l === main); list.forEach((i, k) => { const b = h<HTMLButtonElement>('<button></button>'); b.innerHTML = i.pic ? '<img alt="" decoding="async" draggable="false"><span></span>' : '<span></span>'; if (i.pic) b.querySelector('img')!.src = i.pic; b.querySelector('span')!.textContent = i.t; b.disabled = false; b.classList.toggle('off', !!i.off); b.onpointerenter = () => { if (at !== k) focus(k); }; b.onclick = () => { focus(k, false); pick(i); }; N.append(b); }); focus(0, false); };
    const panel = (f: () => void) => () => { g.a.start(); g.a.fxs('ok'); f(); };
    for (const [t, f] of [['Settings', () => page(g, 'set')], ['Controls', () => page(g, 'set', 'controls')], ['Save', () => page(g, 'set', 'save')], [`Uplabdhiyan ${awardCount()}`, () => page(g, 'awards')], ['Kaise khelein', () => page(g, 'help')], [`Meme pack${g.pack.count ? ` (${g.pack.count})` : ''}`, () => g.pack.screen(g.ui, () => 0)], ['Credits', () => credits(g)]] as [string, () => void][]) { const b = h<HTMLButtonElement>('<button></button>'); b.textContent = t; b.onclick = panel(f); M.append(b); } void EXTRA;
    /* the posters stand in one row, or in several on an upright phone */ const row = () => { const b = [...N.children] as HTMLElement[]; return e.classList.contains('posters') ? b.filter((q) => q.offsetTop === b[0].offsetTop).length : 1; }, down = (d: number) => { const c = row(); focus(c >= list.length ? at + d : at + d * c); }, side = (d: number) => { if (row() > 1) focus(at + d); };
    const key = (ev: KeyboardEvent) => { if (g.ui.modal) return; const c = ev.code; if (['ArrowDown', 'KeyS'].includes(c)) down(1); else if (['ArrowUp', 'KeyW'].includes(c)) down(-1); else if (['ArrowRight', 'KeyD'].includes(c)) side(1); else if (['ArrowLeft', 'KeyA'].includes(c)) side(-1); else if (['Enter', 'Space', 'KeyE'].includes(c) && !ev.repeat) pick(list[at]); else if (['Escape', 'Backspace'].includes(c)) back(); else return; ev.preventDefault(); }; addEventListener('keydown', key);
    let held = true; const pad = window.setInterval(() => { const p = gamepad(); if (!p || g.ui.modal) return; const y = p.axes[1] + (p.buttons[13]?.pressed ? 1 : 0) - (p.buttons[12]?.pressed ? 1 : 0), x = p.axes[0] + (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0), a = p.buttons[0]?.pressed, b = p.buttons[1]?.pressed, c = p.buttons[2]?.pressed || p.buttons[9]?.pressed; if (!held) { if (Math.abs(y) > 0.5) down(Math.sign(y)); else if (Math.abs(x) > 0.5) side(Math.sign(x)); else if (a) pick(list[at]); else if (b) back(); else if (c) page(g, 'set'); } held = Math.abs(y) > 0.5 || Math.abs(x) > 0.5 || !!a || !!b || !!c; }, 60);
    draw(main); over().append(e);
  });
}
