import * as THREE from 'three';
import { h } from '../ui/ui';
import type { Chaser, Game } from './game';
import type { Npc } from './people';
import { count } from './awards';
import type { Weapon } from './weapons';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)], wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Somebody who hits back. */
type Foe = { n: Npc; hp: number; max: number; stun: number; cd: number; wind: number; strike: number; side: number; bar?: HTMLElement; left: number };
/** One blow of Arpit's: when it lands, how long it takes, how hard it is. */
type Blow = { act: string; at: number; end: number; reach: number; arc: number; dmg: number; push: number; down: boolean; t: number; done: boolean; w: Weapon | null };
const FISTS = [{ act: 'jab', at: 0.09, end: 0.27, dmg: 13, push: 1.2, down: false }, { act: 'cross', at: 0.12, end: 0.33, dmg: 17, push: 1.8, down: false }, { act: 'upper', at: 0.2, end: 0.5, dmg: 26, push: 5.5, down: true }];
const START = ['Aaja {bhosdike}, aaj dekhte hain!', 'Haath kaise lagaya?', 'Akele mein mil!', 'Tu jaanta nahi mera bhai kaun hai!'], HELP = ['Bhai ko haath lagaya?!', 'Hostel ke ladke aa gaye!', 'Pakad isko!'], RUN = ['Maaf kar do bhaiya!', 'Mummy!', 'Main toh Commerce ka hoon!', 'Kal test hai, jaane do!'], LOST = ['Bas bhai bas!', 'Haar gaya, video mat daalna!', 'Meri rank gir gayi!', 'Papa ko mat batana!'], WON = ['Ghar ja, mummy bula rahi hai!', 'Dropper hai, dropper hi rahega!', 'Agli baar helmet pehen ke aana!'];

/** Street fights: punches, kicks, blocking, and people who defend themselves. */
export class Fight {
  hp = 100; foes: Foe[] = []; private blow: Blow | null = null; private next = false; private step = 0; private since = 9; guard = false; private guardT = 9; private hurtT = 9; private mine: string | null = null; private el: HTMLElement; private bar: HTMLElement; private shown = false; private won = 0;
  constructor(private g: Game) { this.el = h('<div id="war" class="hide"><span>DUM</span><div class="hpb"><i></i></div></div>'); this.bar = this.el.querySelector('i')!; g.ui.$.hud.append(this.el); }
  /** Ira is with him: no weapons then, and she is never part of a fight. */
  get withIra() { return this.g.love.state === 'with' || this.g.love.state === 'down' || this.g.love.state === 'ride'; }
  /** People can be hit at all: outside, on foot, nobody talking. */
  get may() { const { g } = this, P = g.P; return !P.veh && !P.ch.rag && !P.frozen && !g.busy && !g.place; }
  clear() { for (const f of [...this.foes]) this.drop(f, false); this.blow = null; this.next = false; this.guard = false; this.release(); this.hp = 100; }
  /** Somebody has hold of him: no blows and no cover. */
  hold() { this.blow = null; this.next = false; this.guard = false; this.release(); }
  /** Takes the pose back, unless something else has set one since. */
  private release() { const P = this.g.P; if (this.mine && P.override === this.mine) P.override = null; this.mine = null; P.snap = 9; P.heavy = 1; P.aim = null; }
  private pose(a: string, snap = 26) { const P = this.g.P; if (P.override && P.override !== this.mine) return false; this.mine = P.override = a; P.snap = snap; if (P.ch.act === a) P.ch.a = 0; return true; }

  /** Reads the keys. Runs with the other actions, so never in a talk or a menu. */
  actions() {
    const { g } = this, { P, input: I } = g, arms = g.arms, w = arms.w; let hit = I.eat('hit'); const mouse = I.hit('lmb');
    if (mouse && (w || this.foes.length || (!g.hot && !P.veh))) { I.eat('lmb'); I.eat('use'); hit = true; }
    arms.actions(hit, I.down.has('hit') || I.down.has('lmb')); if (w && w.kind !== 'melee') hit = false;
    if (I.eat('kick') && !P.veh) this.strike({ act: 'kick', at: 0.3, end: 0.62, reach: 1.7, arc: 0.2, dmg: 22, push: 6.5, down: true, w: null });
    else if (hit && !P.veh) { if (this.blow) { if (this.blow.t > this.blow.at * 0.6) this.next = true; } else this.swing(); }
    const G = I.down.has('guard') && this.may && !this.blow; if (G && !this.guard) this.guardT = 0; this.guard = G;
  }
  private swing() {
    const w = this.g.arms.w; if (w?.blow) { this.strike({ ...w.blow, w }); return; }
    this.step = this.since < 0.75 ? (this.step + 1) % 3 : 0; this.strike({ ...FISTS[this.step], reach: 1.45, arc: 0.35, w: null });
  }
  private strike(b: Omit<Blow, 't' | 'done'>) {
    const { g } = this, P = g.P; if (this.blow || P.ch.rag || g.place?.room) return; if (g.arms.holy(P.pos) && b.act !== 'kick') { g.ui.toast('Mandir ke saamne nahi, bhai.', 'bad'); return; }
    if (!this.pose(b.act)) return; this.blow = { ...b, t: 0, done: false }; P.heavy = b.act === 'slam' ? 0.1 : 0.35; g.a.fxs('whoosh', b.w ? 0.9 : 0.5);
    // turns to whoever is meant: the closest one in front
    const n = this.target(b.reach + 1.4), y = P.speed > 0.4 ? P.yaw : this.foes.length || b.w ? P.camYaw + Math.PI : P.yaw; P.aim = n ? Math.atan2(n.x - P.pos.x, n.z - P.pos.z) : y; if (n) { const d = Math.hypot(n.x - P.pos.x, n.z - P.pos.z), l = Math.max(0, Math.min(5, (d - b.reach * 0.62) * 7)); P.vel.x += ((n.x - P.pos.x) / (d || 1)) * l; P.vel.z += ((n.z - P.pos.z) / (d || 1)) * l; }
  }
  /** Whoever stands closest, people who fight first. */
  private target(r: number) { const { g } = this, P = g.P, look = P.camYaw + Math.PI; let b: THREE.Vector3 | null = null, bs = 1e9; const see = (p: THREE.Vector3, k: number) => { const d = p.distanceTo(P.pos); if (d > r) return; const a = Math.atan2(p.x - P.pos.x, p.z - P.pos.z), o = Math.min(Math.abs(wrap(a - look)), Math.abs(wrap(a - P.yaw))); if (o > 1.5) return; const s = d * k + o * 0.8; if (s < bs) { bs = s; b = p; } }; for (const f of this.foes) if (!f.n.ch.rag) see(f.n.pos, 0.5); for (const n of this.people()) see(n.pos, 1); for (const c of g.cops) see(c.p, 0.8); return b as THREE.Vector3 | null; }
  /** Everybody who can be hit: grown-up passers-by and drivers thrown out of their car. Never Ira, Pappu or anyone else of the story. */
  people() { const P = this.g.people; return [...P.crowd, ...P.cast.filter((n) => n.name === 'driver')].filter((n) => !n.ch.rag && n.ch.obj.visible); }

  update(dt: number) {
    const { g } = this, P = g.P; this.since += dt; this.guardT += dt; this.hurtT += dt; if (this.hurtT > 4 && this.hp < 100) this.hp = Math.min(100, this.hp + dt * 14);
    if (P.ch.rag || P.veh) { this.blow = null; this.next = false; if (this.mine) this.release(); }
    const b = this.blow;
    if (b) { b.t += dt; if (!b.done && b.t >= b.at) { b.done = true; this.land(b); } if (b.t > b.at + 0.05) P.heavy = 0.6; if (b.t >= b.end || (this.next && b.done && b.t > b.end * 0.82)) { this.blow = null; this.since = 0; this.release(); if (this.next) { this.next = false; this.swing(); } } }
    else if (this.guard && this.may) { if (this.pose('blockF', 20)) P.heavy = 0.4; const f = this.near(); P.aim = f ? Math.atan2(f.n.pos.x - P.pos.x, f.n.pos.z - P.pos.z) : P.camYaw + Math.PI; }
    else if (this.mine === 'hurtF') { if (this.hurtT > 0.32) this.release(); }
    else if (this.foes.length && this.may && !g.arms.w && !P.smoking && this.near()!.n.pos.distanceTo(P.pos) < 5) { const f = this.near()!; if (P.speed < 0.5) { if (this.mine !== 'guardF') this.pose('guardF', 12); } else if (this.mine) this.release(); P.aim = P.speed < 2.6 ? Math.atan2(f.n.pos.x - P.pos.x, f.n.pos.z - P.pos.z) : null; }
    else if (this.mine) this.release(); else if (!g.arms.aiming && P.aim !== null) P.aim = null;
    for (const f of [...this.foes]) this.mind(f, dt);
    g.input.war = this.foes.length > 0 || !!g.arms.w || g.arms.on; document.documentElement.classList.toggle('war', g.input.war); const show = this.foes.length > 0 || this.hp < 99.5; if (show !== this.shown) { this.shown = show; this.el.classList.toggle('hide', !show); } if (show) { this.bar.style.transform = `scaleX(${this.hp / 100})`; this.el.classList.toggle('low', this.hp < 35); }
  }
  private near() { let b: Foe | null = null, d = 1e9; for (const f of this.foes) { const q = f.n.pos.distanceTo(this.g.P.pos) + (f.n.ch.rag ? 20 : 0); if (q < d) { d = q; b = f; } } return b; }

  /** The moment the blow arrives. */
  private land(b: Blow) {
    const { g } = this, P = g.P, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), all = !!b.w; let n = 0, things = 0;
    const inArc = (p: THREE.Vector3, r: number) => { const dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz); return d < r && Math.abs(p.y - P.pos.y) < 2.2 && (d < 0.45 || (dx * fx + dz * fz) / d > b.arc); };
    if (!g.place) for (const q of this.people().sort((a, c) => a.pos.distanceTo(P.pos) - c.pos.distanceTo(P.pos))) if (inArc(q.pos, b.reach) && (all || n === 0)) { const d = V().copy(q.pos).sub(P.pos).setY(0).normalize().multiplyScalar(0.5).add(V(fx * 0.5, 0, fz * 0.5)).normalize(); if (this.hurt(q, b.dmg, d.x * b.push, d.z * b.push, b.down, b.w)) n++; }
    for (const c of g.cops) if (inArc(c.p, b.reach + 0.5) && (all || !n)) { this.cop(c, fx * b.push, fz * b.push, b.w ? 4 : 2.2); n++; }
    for (const i of [...g.ph.items]) if (i.p.y < P.pos.y + 1.7 && inArc(i.p, b.reach + (b.w ? 0.7 : 0)) && things < (b.w ? 6 : b.act === 'kick' ? 3 : 1)) { if (b.act !== 'kick' && !b.w && (i.k === 'car' || i.k === 'auto')) continue; things++; const v = b.act === 'kick' ? 9 : b.w ? b.push * 1.2 : 5; g.ph.smash(i, fx * v, fz * v, P.pos); if (b.w) g.arms.wreck(i, b.w.id === 'hathauda' ? 3 : 1); }
    if (b.w) for (const c of g.people.cars) if (!c.fly && inArc(c.pos, b.reach + 1.1)) { g.people.ram(c, V(fx * b.push, 0, fz * b.push)); g.a.fxs('crash'); things++; g.arms.add(9000, c.pos, 'Gaadi'); }
    if (b.w?.id === 'hathauda') g.arms.slam(); if (n || things) { P.kick(b.down || b.w ? 0.45 : 0.2); if (n && P.slowmo <= 0) P.slowmo = b.down ? 0.16 : 0.05; if (b.w && n + things) g.a.fxs(b.w.id === 'bat' ? 'crack' : 'metal', 0.8); }
  }
  /** A comic word where it hits. */
  pow(p: THREE.Vector3, t: string, big = false) { const { g } = this, e = h(`<div class="pow${big ? ' xl' : ''}"></div>`); e.textContent = t; const v = p.clone().setY(p.y + 1.55 + Math.random() * 0.2).project(g.e.cam); if (v.z > 1 || this.g.ui.$.mini.querySelectorAll('.pow').length > 5) return; e.style.left = ((v.x + 1) / 2) * 100 + '%'; e.style.top = ((1 - v.y) / 2) * 100 + '%'; e.style.setProperty('--r', (Math.random() - 0.5) * 26 + 'deg'); g.ui.$.mini.append(e); setTimeout(() => e.remove(), 620); }
  /** Somebody is hit. False if it did not count. */
  hurt(n: Npc, dmg: number, vx: number, vz: number, down: boolean, w: Weapon | null = null) {
    const { g } = this, P = g.P; if (n.ch.rag) return false; const f0 = this.foes.find((f) => f.n === n);
    // she sees it coming every single time
    if (n.model === 'girl1_lo') { const d = n.pos.distanceTo(P.pos); if (d < 2.6 && !w && this.hurtT > 0.8) { n.lead = null; n.goal = null; n.mood = 1.6; n.do('point', P.pos); g.a.fxs('slap'); this.pow(P.pos, 'CHATAAK!', true); g.shout(n, pick(['Haath toh laga ke dikha!', 'Karate, brown belt.', 'Aur ek chahiye?'])); this.take(14, n.pos, true); g.react('slapped'); } else if (n.mood <= 0) g.people.scare(n, P.pos); return false; }
    // they can cover up too, and a light punch does not always stop a swing
    if (f0 && f0.stun <= 0 && !w && !n.ch.rag && f0.wind <= 0 && f0.strike <= 0 && Math.random() < (down ? 0.12 : 0.24) * g.level.time) { f0.hp -= dmg * 0.2; f0.stun = 0.3; n.do('blockF', P.pos); n.ch.a = 0; f0.cd = Math.min(f0.cd, 0.35); g.a.fxs('shield'); this.pow(n.pos, 'ROK LIYA!'); return true; }
    const s = Math.min(1.6, dmg / 20), tough = !!f0 && !down && !w && f0.wind > 0 && Math.random() < 0.45; g.a.fxs('punch', 0.7 + s * 0.4); this.pow(n.pos, pick(down ? ['DHISHUM!', 'DHADAAM!', 'PATAAK!', 'UDD GAYA!'] : ['DHAP!', 'THAAD!', 'DHISH!']), down); g.smoke.puff(V(n.pos.x, n.pos.y + 1.35, n.pos.z), V(vx * 0.15, 0.5, vz * 0.15), 0.16, 0.35, 0.6, [1.4, 1.3, 1]);
    const f = f0 ?? this.meet(n); f.hp -= dmg; if (!tough) f.wind = f.strike = 0; g.wild += g.free ? 500 : 0; g.wildT = 14; g.arms.add(300 + Math.round(dmg * 12), n.pos, 'Dhulai');
    if (f.hp <= 0 || down) { const k = Math.hypot(vx, vz), m = Math.max(k, 3.4) / (k || 1); n.lead = null; n.knock(vx * m, vz * m); f.stun = 0.5; if (f.hp <= 0) { this.won++; count('dhulai'); g.arms.add(1500, n.pos, 'Chit'); if (Math.random() < 0.8) setTimeout(() => g.shout(n, pick(LOST)), 900); this.drop(f, true); } }
    else if (!tough) { f.stun = 0.36; f.cd = Math.min(f.cd, 0.9); n.do('hurtF', P.pos); n.ch.a = 0; n.pos.x += vx * 0.09; n.pos.z += vz * 0.09; g.e.city.collide(n.pos, 0.28); }
    g.people.panic(n.pos, 10); return true;
  }
  /** Makes up their mind: fight, or run. In the story they only run, so that a stray punch never spoils a task. */
  private meet(n: Npc): Foe {
    const { g } = this, brave = g.free && this.foes.length < 4 && Math.random() < 0.72, hp = brave ? 75 + Math.random() * 45 : 25, f: Foe = { n, hp, max: hp, stun: 0, cd: 0.5 + Math.random() * 0.7, wind: 0, strike: 0, side: Math.random() < 0.5 ? 1 : -1, left: 0 }; if (!brave) return f; this.enlist(f); g.shout(n, pick(START)); count('fight'); g.react('fight'); g.tip('fight', g.input.touch ? 'MAARO: ghoonsa · LAAT: laat · ROKO: dabaye rakho. Sahi waqt par roka toh saamne wala ladkhada jaayega' : '[[hit]] ya left click: ghoonsa · [[kick]]: laat · [[guard]]: roko. Sahi waqt par roka toh saamne wala ladkhada jaayega');
    let k = 0; for (const q of g.people.crowd) if (q !== n && !q.ch.rag && !q.lead && q.model !== 'girl1_lo' && k < 2 && q.pos.distanceTo(n.pos) < 15 && Math.random() < 0.35 && this.foes.length < 4) { k++; const o = 55 + Math.random() * 30; this.enlist({ n: q, hp: o, max: o, stun: 0, cd: 1.6 + k, wind: 0, strike: 0, side: k % 2 ? 1 : -1, left: 0 }); if (k === 1) setTimeout(() => g.shout(q, pick(HELP)), 700); } return f;
  }
  private enlist(f: Foe) { const n = f.n; n.goal = null; n.path = []; n.onArrive = undefined; n.mood = 99; n.lead = (dt) => this.move(f, dt); this.foes.push(f); f.bar = h('<div class="fhp"><i></i></div>'); this.g.ui.$.mini.append(f.bar); }
  private drop(f: Foe, run: boolean) { f.bar?.remove(); this.foes = this.foes.filter((q) => q !== f); const n = f.n; n.lead = null; n.act = 'idle'; n.face = null; n.mood = n.ch.rag ? 6 : 0.1; if (run && !n.ch.rag) { n.mood = 0; this.g.people.scare(n, this.g.P.pos); } if (run && !this.foes.length && this.won) { const { g } = this; if (g.free) g.react('won'); if (g.free && this.won > 1) g.ui.toast(`Jeet gaye! ${this.won} log chit`, 'good'); if (g.free) g.gain({ izzat: Math.min(4, this.won), josh: 4 }, false); this.won = 0; } }
  /** Counts down for one of them and shows how much is left in them. */
  private mind(f: Foe, dt: number) {
    const { g } = this, n = f.n, P = g.P, d = n.pos.distanceTo(P.pos); if (!g.people.crowd.includes(n) && !g.people.cast.includes(n)) { this.drop(f, false); return; } n.mood = 99; if (n.gone > 0) n.gone = Math.max(n.gone, 5); f.stun -= dt; if (!g.busy && !g.ui.modal) f.cd -= dt;
    if (n.ch.rag) f.stun = 0.5; else if (!n.lead) { n.lead = (q) => this.move(f, q); if (f.hp < f.max * 0.35 && Math.random() < 0.35) { g.shout(n, pick(RUN)); this.drop(f, true); return; } }
    f.left = d > 16 || P.veh ? f.left + dt : 0; if (d > 30 || f.left > 5) { if (d < 40) g.shout(n, 'Bhaag gaya darpok!'); this.drop(f, false); return; }
    if (f.bar) { const v = V(n.pos.x, n.pos.y + 1.98, n.pos.z).project(g.e.cam); f.bar.style.opacity = v.z > 1 || d > 14 || n.ch.rag ? '0' : '1'; f.bar.style.transform = `translate(-50%,0) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`; (f.bar.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, f.hp / f.max)})`; }
  }
  /** Moves one of them for this frame and gives back the speed of the feet. */
  private move(f: Foe, dt: number) {
    const { g } = this, n = f.n, P = g.P, L = g.level, dx = P.pos.x - n.pos.x, dz = P.pos.z - n.pos.z, d = Math.hypot(dx, dz) || 1e-3, ux = dx / d, uz = dz / d; n.yaw += wrap(Math.atan2(dx, dz) - n.yaw) * (1 - Math.exp(-10 * dt)); if (f.stun > 0) return 0; if (g.busy || g.ui.modal) { n.act = 'angry'; return 0; }
    if (P.ch.rag) { n.act = 'joke'; f.cd = Math.max(f.cd, 1.2); return 0; }
    if (f.strike > 0) { f.strike -= dt; if (f.strike <= 0) { n.act = 'guardF'; f.cd = (0.9 + Math.random() * 1.3) / L.time; } return 0; }
    if (f.wind > 0) { f.wind -= dt; if (f.wind <= 0) { n.act = 'cross'; n.ch.a = 0; f.strike = 0.42; g.a.fxs('whoosh', 0.5); if (d < 1.75 && Math.abs(P.pos.y - n.pos.y) < 1) { n.pos.x += ux * Math.max(0, d - 0.95); n.pos.z += uz * Math.max(0, d - 0.95); this.take((9 + Math.random() * 6) * L.time, n.pos, false, f); } } return 0; }
    // only one swings at a time, the others keep their distance
    const first = !this.foes.some((o) => o !== f && !o.n.ch.rag && (o.wind > 0 || o.strike > 0 || (o.stun <= 0 && o.n.pos.distanceTo(P.pos) < d - 0.01))), want = first ? 1.05 : 2.5;
    if (first && d < 1.45 && f.cd <= 0) { f.wind = 0.46 / L.time; n.act = 'windF'; n.ch.a = 0; return 0; }
    let mx = 0, mz = 0; if (d > want + 0.12) { const v = d > 4 ? 4.3 : 2.1; mx = ux * v; mz = uz * v; } else if (!first) { mx = -uz * f.side * 0.7; mz = ux * f.side * 0.7; if (d < want - 0.5) { mx -= ux * 1.1; mz -= uz * 1.1; } }
    for (const o of this.foes) if (o !== f) { const ox = n.pos.x - o.n.pos.x, oz = n.pos.z - o.n.pos.z, q = Math.hypot(ox, oz) || 1e-3; if (q < 1.1) { mx += (ox / q) * (1.1 - q) * 3; mz += (oz / q) * (1.1 - q) * 3; } }
    const x = n.pos.x, z = n.pos.z; n.pos.x += mx * dt; n.pos.z += mz * dt; if (g.e.city.collide(n.pos, 0.28)) f.side = -f.side; const v = Math.hypot(n.pos.x - x, n.pos.z - z) / Math.max(dt, 1e-3); if (v < 0.35) { n.act = 'guardF'; return 0; } return Math.min(v, 4.6);
  }
  /** Arpit is hit. */
  take(dmg: number, from: THREE.Vector3, slap = false, f?: Foe) {
    const { g } = this, P = g.P; if (P.ch.rag || g.busy) return; const dx = P.pos.x - from.x, dz = P.pos.z - from.z, l = Math.hypot(dx, dz) || 1;
    if (this.guard && !slap) { g.a.fxs('shield'); if (this.guardT < 0.32 && f) { f.stun = 1.3; f.n.do('hurtF', P.pos); f.n.ch.a = 0; f.cd = 1.6; this.pow(f.n.pos, 'ROKA!', true); count('parry'); P.kick(0.2); P.slowmo = Math.max(P.slowmo, 0.12); return; } this.hp -= dmg * 0.18; P.kick(0.12); this.hurtT = Math.min(this.hurtT, 1); return; }
    this.hp -= dmg; this.hurtT = 0; g.a.fxs(slap ? 'slap' : 'punch', 0.9); if (!slap) this.pow(P.pos, pick(['DHAP!', 'AAH!', 'THAAD!'])); P.kick(0.4); this.blow = null; this.next = false; if (this.mine) this.release(); if (this.pose('hurtF')) P.ch.a = 0; P.vel.x += (dx / l) * 2.2; P.vel.z += (dz / l) * 2.2;
    if (this.hp > 0) return; this.hp = 55; this.release(); P.crash(4.5, dx / l, dz / l); count('pit'); g.react('beaten'); if (g.free) { const c = Math.min(g.s.cash, 100); g.gain({ izzat: -3, ...(c ? { cash: -c } : {}) }, false); g.ui.toast(c ? `Pit gaye. ₹${c} bhi gir gaye.` : 'Pit gaye. Jeb pehle se khaali thi.', 'bad'); } const w = this.near(); if (w) setTimeout(() => g.shout(w.n, pick(WON)), 700); for (const q of [...this.foes]) setTimeout(() => this.drop(q, false), 2600);
  }
  /** A policeman on a scooty is knocked back for a while. */
  cop(c: Chaser, vx: number, vz: number, secs = 3) { const { g } = this; c.hit(vx, vz, secs); g.a.fxs('metal', 0.9); this.pow(c.p, 'WARDI PE HAATH?!', true); g.wild += 2500; g.arms.add(2500, c.p, 'Police'); }
}
