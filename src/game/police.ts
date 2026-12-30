import * as THREE from 'three';
import type { Game } from './game';
import type { Character } from '../char/character';
import * as Props from '../world/props';
import { KINDS } from './physics';
import { SPEC } from './ride';
import { h } from '../ui/ui';
import { count } from './awards';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)], wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const near = (v: number, to: number, by: number) => v + Math.max(-by, Math.min(by, to - v));
const OFF = ['Ruk {saale}!', 'Bhaag ke kahan jayega?', 'Hostel ka naam bata!'], GRAB = ['Aa gaya haath mein!', 'Ab bol, kahan bhaagega?', 'Collar idhar la!'], DOWN = ['Neeche utar!', 'Chaabi de! Utar!', 'Gaadi side mein. Tu neeche.'], PUFF = ['Haaf... ruk ja...', 'Pet nikal aaya hai mera...', 'Pension aane do bas...'], FELL = ['Meri scooty!', 'Sarkari gaadi thi!', 'Challan double hoga!'];

/** What a policeman is doing right now. */
type Doing = 'ride' | 'park' | 'foot' | 'back' | 'fall' | 'arrest' | 'watch' | 'leave';
/** The steps of an arrest, in order. */
type Step = 'halt' | 'walk' | 'pull' | 'slap' | 'end';

/** A policeman on a scooty. He follows the player's trail, parks to catch somebody on foot, and can be shaken off or made to crash. */
export class Chaser {
  /** where the man himself is, on the scooty or beside it */ p: THREE.Vector3; yaw = 0; v = 0; ch: Character; doing: Doing = 'ride'; trail: THREE.Vector3[] = []; t = 0; done = false; /** seconds in which he only follows */ grace = 0;
  /** 0 to 1: how nearly he has hold of the player */ grab = 0; /** seconds without seeing the player */ hid = 0;
  g = new THREE.Group(); private bike: THREE.Vector3 | null; private bikeYaw = 0; private lean = 0; private lamp: any; private stick: THREE.Mesh; private at = 0; private lt = 0; private see = true; private seeT = 0; private kx = 0; private kz = 0; private stun = 0; private wind = 9; private cool = 3; private wasV = 0; private act = 'idle'; private step: Step = 'halt'; private hits = 0; private stuck = 0; private out: THREE.Vector3 | null = null; private readonly side: number;
  constructor(private game: Game, model: string, p: THREE.Vector3, public max: number, private caught: () => void, private life = 1e9, private lost?: () => void) {
    const g = game; this.max *= g.level.cop; this.p = p.clone(); this.bike = p.clone(); this.side = g.cops.length % 2 ? -1 : 1; const n = g.people.make(model, 'chaser'); this.ch = n.ch; g.e.scene.remove(this.ch.obj); cap(this.ch); this.stick = lathi(this.ch); this.stick.visible = false;
    const b = new THREE.Mesh((SCOOTY ??= Props.scooter('#e8e8ea')), g.e.city.mats.prop); b.castShadow = true; const hl = new THREE.Mesh(HEAD, HEADM); hl.position.set(0, 1.03, 0.62); this.g.add(b, hl, ...beacon()); g.e.scene.add(this.g, this.ch.obj); this.lamp = { x: p.x, y: 1.6, z: p.z, color: new THREE.Color(1, 0.4, 0.35), power: 2, radius: 11, w: 1 }; g.e.extra.push(this.lamp);
    this.yaw = this.bikeYaw = Math.atan2(g.P.pos.x - p.x, g.P.pos.z - p.z); this.trail = g.e.city.path(p.x, p.z, g.P.pos.x, g.P.pos.z).map((q) => V(q[0], 0, q[1])); this.sit(); this.place(0);
  }
  /** Takes him and his scooty off the street at once. */
  remove() { const g = this.game; this.done = true; if (this.doing === 'arrest') letGo(g); g.e.scene.remove(this.g, this.ch.obj); g.e.extra = g.e.extra.filter((l) => l !== this.lamp); }
  get riding() { return this.doing === 'ride' || (this.doing === 'leave' && !!this.bike && this.ch.hold.w > 0); }
  get arresting() { return this.doing === 'arrest'; }
  private set(d: Doing) { this.doing = d; this.at = 0; if (d !== 'foot' && d !== 'ride') this.grab = 0; }
  private sit() { this.ch.hold = { w: 1, hip: V(0, 0.9, -0.42), lean: 0.12, fl: V(0.12, 0.47, 0.2), fr: V(-0.12, 0.47, 0.18), l: V(0.35, 1.05, 0.33), r: V(-0.35, 1.05, 0.33) }; this.act = 'idle'; this.stick.visible = false; }
  private stand() { this.ch.hold = { w: 0 }; this.stick.visible = true; }
  private say(t: string[]) { this.game.shout({ pos: this.p }, t); }

  /** Hit by the player, a bomb or a jet of water. */
  hit(vx: number, vz: number, secs: number) {
    if (this.doing === 'arrest' || this.ch.rag) return; if (this.riding) { this.crash(vx, vz); return; } if (this.doing === 'fall') return;
    this.grab = 0; if (secs >= 3 || Math.hypot(vx, vz) > 5) this.drop(vx, vz); else { this.stun = Math.max(this.stun, secs * 0.45); this.kx = vx; this.kz = vz; this.act = 'hurtF'; this.ch.a = 0; }
  }
  private drop(vx: number, vz: number) { this.hid = 0; this.stand(); this.place(0); const v = Math.hypot(vx, vz); this.ch.startRagdoll(V(vx * 0.8, 1.3 + v * 0.18, vz * 0.8), 0.9); this.ch.rag!.collide = (p, r) => this.game.e.city.collide(p, r); this.set('fall'); }
  /** His scooty goes down and he flies off it. The scooty stays on the road as a wreck. */
  crash(vx: number, vz: number, why = '') {
    const g = this.game; if (!this.riding || !this.bike || this.done) return; const q = this.bike; this.bike = null; this.g.visible = false; this.lamp.power = 0; const i = g.ph.add({ type: 'scooter', x: q.x, y: 0.05, z: q.z, ry: this.bikeYaw, col: '#e8e8ea' }, null, 60); g.ph.smash(i, vx, vz, g.P.pos); g.a.fxs('crash', 1);
    for (let k = 0; k < 7; k++) g.smoke.puff(V(q.x, 0.4, q.z), V((R() - 0.5) * 3 + vx * 0.2, 0.7 + R(), (R() - 0.5) * 3 + vz * 0.2), 0.35, 0.9, 0.45, k < 3 ? [14, 8, 2] : [0.7, 0.62, 0.52]); this.drop(vx, vz); count('copfall'); if (why) g.ui.toast(why, 'good'); g.react('copfall'); setTimeout(() => { if (!this.done) this.say(FELL); }, 700);
  }
  /** Gives up and rides away, out of sight before he is taken off the street. */
  quit() { if (this.doing === 'leave' || this.done) return; const g = this.game; g.cops = g.cops.filter((c) => c !== this); g.away.push(this); this.stun = 0; if (!this.ch.rag) this.set('leave'); this.out = null; if (!g.cops.length && g.free && !g.arms.on) g.a.play(g.e.sky.night > 0.5 ? 'night' : 'day'); }

  update(dt: number, g: Game) {
    if (this.done) return; const P = g.P; this.t += dt; this.at += dt; this.cool -= dt; const d = Math.hypot(this.p.x - P.pos.x, this.p.z - P.pos.z);
    if (this.ch.rag) { this.lie(dt); return; }
    // a talk or a menu: everybody waits
    if (this.doing !== 'arrest' && this.doing !== 'leave' && (g.busy || g.ui.modal > 0)) { this.v = near(this.v, 0, 16 * dt); this.show(dt, 0); return; }
    if ((this.seeT -= dt) < 0) { this.seeT = 0.2; this.see = g.e.city.ray(this.p.x, 1.2, this.p.z, P.pos.x, 1.2, P.pos.z) >= 1; }
    if ((this.lt -= dt) <= 0) { this.lt = 0.25; const l = this.trail[this.trail.length - 1]; if (!l || Math.hypot(l.x - P.pos.x, l.z - P.pos.z) > 1.5) this.trail.push(P.pos.clone().setY(0)); }
    switch (this.doing) { case 'ride': this.ride(dt, d); break; case 'park': this.park(dt); break; case 'foot': this.foot(dt, d); break; case 'back': this.back(dt, d); break; case 'arrest': this.arrest(dt, d); break; case 'watch': this.watch(dt, d); break; case 'leave': this.leave(dt, d); break; }
    if (this.done || this.doing === 'leave' || this.doing === 'arrest' || this.doing === 'watch') return;
    this.hid = d > 60 || (d > 26 && !this.see) ? this.hid + dt : Math.max(0, this.hid - dt * 2);
    if (this.life < 1e8) { if (this.hid > HIDE || this.t > this.life || (!this.bike && d > 32)) this.gone(); } else if (!this.bike && this.hid > 6 && this.doing === 'foot') { this.bike = this.p.clone(); this.g.visible = true; this.lamp.power = 2; this.sit(); this.set('ride'); /* in the story he finds another scooty, out of sight */ }
  }
  private gone() { const g = this.game; this.quit(); if (this.lost) this.lost(); else if (!g.cops.length) { g.wild = 0; count('chakma'); g.ui.toast('Police ko chakma de diya!', 'good'); g.react('lost'); } }
  /** The next point to go to: straight at the player when he is in sight, otherwise along his trail. */
  private target(d: number) { const P = this.game.P; if (this.see && d < 22) { this.trail = [P.pos.clone().setY(0)]; return P.pos; } for (let i = this.trail.length - 1; i > 0; i--) if (Math.hypot(this.trail[i].x - this.p.x, this.trail[i].z - this.p.z) < 3) { this.trail.splice(0, i); break; } const T = this.trail[0]; if (T && this.trail.length > 1 && Math.hypot(T.x - this.p.x, T.z - this.p.z) < 1.4) this.trail.shift(); return this.trail[0] ?? P.pos; }

  // ---------- on the scooty
  private ride(dt: number, d: number) {
    const g = this.game, P = g.P, soft = this.t < this.grace, T = this.target(d), pv = P.speed; let tx = T.x, tz = T.z;
    // beside the player and not into his back wheel
    if (T === P.pos && pv > 3) { tx += Math.cos(P.yaw) * 1.35 * this.side; tz -= Math.sin(P.yaw) * 1.35 * this.side; } for (const c of g.cops) if (c !== this && c.riding) { const ox = this.p.x - c.p.x, oz = this.p.z - c.p.z, q = Math.hypot(ox, oz); if (q < 2.4 && q > 0.01) { tx += (ox / q) * 2; tz += (oz / q) * 2; } }
    const dx = tx - this.p.x, dz = tz - this.p.z, l = Math.hypot(dx, dz) || 1, turn = wrap(Math.atan2(dx, dz) - this.yaw); this.stun -= dt;
    let want = this.max * (d > 45 ? 1.12 : 1); if (soft && d < 9) want = pv * 0.8; else if (d < 9 && pv > 2) want = Math.min(this.max, pv + Math.max(0.5, d * 0.7)); want *= Math.max(0.3, 1 - Math.abs(turn) * 0.55); if (this.stun > 0) want = Math.min(want, 2.5); if (l < 0.8) want = Math.min(want, pv);
    this.v = near(this.v, want, (want > this.v ? 6 : 12) * dt); this.yaw += wrap(turn * (1 - Math.exp(-(this.v > 9 ? 4.2 : 7) * dt))); this.lean += (Math.max(-0.45, Math.min(0.45, -turn * this.v * 0.06)) - this.lean) * Math.min(1, dt * 6);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), s = Math.min(this.v * dt, l); this.p.x += fx * s; this.p.z += fz * s; const wall = g.e.city.collide(this.p, 0.4); this.bike!.copy(this.p); this.bikeYaw = this.yaw;
    if (Math.abs(turn) > 0.7 && this.v > 7 && R() < dt * 18) g.smoke.puff(V(this.p.x, 0.15, this.p.z), V(0, 0.3, 0), 0.25, 0.7, 0.25, [0.7, 0.65, 0.58]);
    if (this.knocked(fx, fz, d, wall)) return; this.show(dt, 0);
    if (soft) return;
    // somebody on foot, lying on the road or standing with his vehicle: get off and fetch him
    if (d < 8.5 && this.see && (!P.veh ? true : pv < 2.2 && d < 5)) { this.set('park'); return; }
    // side by side with a slow two-wheeler he gets hold of the collar
    const slow = P.veh && !SPEC[P.veh.kind].box && pv < 7.5 && d < 2.3; this.grab = slow ? this.grab + (dt / 2.4) * g.level.time : Math.max(0, this.grab - dt * 0.8); if (this.grab >= 1) this.start();
  }
  /** Everything that throws him off his scooty. */
  private knocked(fx: number, fz: number, d: number, wall: { nx: number; nz: number } | null) {
    const g = this.game, P = g.P, pv = P.speed, drop = this.wasV - pv; this.wasV = pv; if (this.cool > 0) return false; const dx = this.p.x - P.pos.x, dz = this.p.z - P.pos.z;
    if (P.veh && !P.auto && !P.ch.rag) { const box = SPEC[P.veh.kind].box, rx = P.vel.x - fx * this.v, rz = P.vel.z - fz * this.v, into = (rx * dx + rz * dz) / (d || 1), f = (P.vel.x * dx + P.vel.z * dz) / ((pv || 1) * (d || 1));
      if (d < (box ? 2.7 : 1.45) && pv > 4.5 && ((f > 0.1 && into > (box ? 1.6 : 2.2)) || into > 7)) { P.vspeed *= box ? 0.86 : 0.8; P.kick(0.5); g.wild += 2500; g.arms.add(4000, this.p, 'Police'); this.crash(P.vel.x * 0.7 + (dx / (d || 1)) * 4, P.vel.z * 0.7 + (dz / (d || 1)) * 4, 'Police wala gaya! Bhaag!'); return true; }
      // braking hard with him right behind
      if (d < 3.4 && f < -0.5 && this.v - pv > 6 && drop > 0) { this.crash(fx * this.v * 0.7 + fz * 3 * this.side, fz * this.v * 0.7 - fx * 3 * this.side, 'Brake maara, police gir gayi!'); return true; } }
    for (const c of g.people.cars) if (!c.fly && this.v > 6 && Math.hypot(c.pos.x - this.p.x, c.pos.z - this.p.z) < (c.kind === 'car' || c.kind === 'auto' ? 1.35 : 0.85)) { const cx = Math.sin(c.yaw) * c.v, cz = Math.cos(c.yaw) * c.v; if (Math.hypot(fx * this.v - cx, fz * this.v - cz) < 5) continue; c.v = 0; this.crash(-fx * 2 + cx * 0.6, -fz * 2 + cz * 0.6, 'Traffic ne police ko rok liya!'); return true; }
    for (const i of g.ph.items) { if (!i.hit || KINDS[i.k].mass <= 1 || i.p.y > 1.4 || Math.hypot(i.p.x - this.p.x, i.p.z - this.p.z) > 0.55 + KINDS[i.k].r * 0.6) continue; if (this.v > 5.5 && (KINDS[i.k].mass > 12 || (i.body && !i.body.isSleeping()))) { this.crash(fx * this.v * 0.6, fz * this.v * 0.6, 'Raste ka saamaan kaam aaya!'); return true; } if (this.stun < -1.5) { this.stun = 1.1; g.a.fxs('metal'); this.say(OFF); } }
    if (wall && this.v > 8 && d < 30 && -(fx * wall.nx + fz * wall.nz) > 0.72) { this.crash(wall.nx * 3, wall.nz * 3, 'Police mod nahi kaat paayi!'); return true; } if (wall && -(fx * wall.nx + fz * wall.nz) > 0.5) this.v = Math.min(this.v, 4);
    return false;
  }
  /** Brakes, puts the stand down and steps off. */
  private park(dt: number) {
    if (this.v > 0.3) { this.v = near(this.v, 0, 15 * dt); const s = this.v * dt; this.p.x += Math.sin(this.yaw) * s; this.p.z += Math.cos(this.yaw) * s; this.game.e.city.collide(this.p, 0.4); this.bike!.copy(this.p); this.at = 0; this.lean *= 0.9; this.show(dt, 0); return; }
    this.lean += (0.12 - this.lean) * Math.min(1, dt * 8); if (this.at < 0.38) { this.show(dt, 0); return; } this.off(); this.game.a.fxs('metal', 0.25); this.wind = 9; this.set('foot'); if (R() < 0.7) this.say(OFF); this.show(dt, 0);
  }
  private off() { const P = this.game.P, rx = Math.cos(this.bikeYaw), rz = -Math.sin(this.bikeYaw), s = (P.pos.x - this.p.x) * rx + (P.pos.z - this.p.z) * rz > 0 ? 1 : -1; this.stand(); this.p.x += rx * s * 0.75; this.p.z += rz * s * 0.75; this.game.e.city.collide(this.p, 0.28); }

  // ---------- on foot
  /** One step towards a point. Gives back the speed of the feet. */
  private go(x: number, z: number, v: number, dt: number) { const dx = x - this.p.x, dz = z - this.p.z, l = Math.hypot(dx, dz) || 1; this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * (1 - Math.exp(-10 * dt)); const s = Math.min(v * dt, l), ax = this.p.x, az = this.p.z; let mx = (dx / l) * s, mz = (dz / l) * s; for (const c of this.game.cops) if (c !== this && !c.riding) { const ox = this.p.x - c.p.x, oz = this.p.z - c.p.z, q = Math.hypot(ox, oz); if (q < 0.9 && q > 0.01) { mx += (ox / q) * dt; mz += (oz / q) * dt; } } this.p.x += mx; this.p.z += mz; this.game.e.city.collide(this.p, 0.28); const got = Math.hypot(this.p.x - ax, this.p.z - az); this.stuck = got < s * 0.3 ? this.stuck + dt : 0; if (this.stuck > 0.4) { const a = this.yaw + 1.4 * this.side; this.p.x += Math.sin(a) * s * 2; this.p.z += Math.cos(a) * s * 2; this.game.e.city.collide(this.p, 0.28); } return Math.min(v, got / Math.max(dt, 1e-3)); }
  private foot(dt: number, d: number) {
    const g = this.game, P = g.P, pv = P.speed; if (this.stun > 0) { this.stun -= dt; const k = Math.exp(-5 * dt); this.p.x += this.kx * dt; this.p.z += this.kz * dt; this.kx *= k; this.kz *= k; g.e.city.collide(this.p, 0.28); this.grab = 0; this.show(dt, 0); return; } this.act = 'idle';
    // too far, or the player drives off: back to the scooty
    if (this.bike && (d > 15 || (P.veh && pv > 5 && d > 5))) { this.set('back'); return; }
    if (P.ch.rag) { this.grab = 0; const v = d > 2 ? this.go(P.pos.x, P.pos.z, 2.6, dt) : 0; if (!v) { this.act = 'angry'; this.face(P.pos, dt); } this.at = 0; this.show(dt, v); return; }
    // somebody else has him already
    if (g.cops.some((c) => c !== this && c.arresting)) { this.set('watch'); return; }
    // he runs out of breath, which is the chance to get away
    const T = this.target(d), was = this.wind, run = this.wind > 0; this.wind = run ? this.wind - dt * (d > 3 ? 1 : 0.4) : this.wind + 0; if (was > 0 && this.wind <= 0) { this.wind = -4; this.say(PUFF); g.react('puff'); } if (this.wind < 0) { this.wind += dt; if (this.wind >= 0) this.wind = 7; }
    const top = (run ? 4.7 : 2.9) * g.level.cop, v = d > 1.05 ? this.go(T.x, T.z, d < 3 && pv < 1 ? 2.4 : top, dt) : 0; if (!v) this.face(P.pos, dt);
    // a hand on the collar takes a moment: run, or hit him
    const reach = d < 1.55 && Math.abs(P.pos.y - this.p.y) < 1.5 && this.at > 0.9 && (!P.veh || pv < 3); this.grab = reach ? this.grab + (dt / 0.85) * g.level.time : Math.max(0, this.grab - dt * 1.4); if (this.grab > 0.05) this.act = 'haul'; this.show(dt, v, this.grab > 0.05); if (this.grab >= 1) this.start();
  }
  private face(q: THREE.Vector3, dt: number) { this.yaw += wrap(Math.atan2(q.x - this.p.x, q.z - this.p.z) - this.yaw) * (1 - Math.exp(-9 * dt)); }
  /** Runs back to the scooty and gets on. */
  private back(dt: number, d: number) {
    const P = this.game.P; if (!this.bike) { this.set('foot'); return; } if (this.stun > 0) { this.stun -= dt; this.show(dt, 0); return; } this.act = 'idle'; if (d < 7 && !P.veh) { this.set('foot'); return; }
    if (this.mount(dt)) this.set('ride');
  }
  private mount(dt: number) { const b = this.bike!, q = Math.hypot(b.x - this.p.x, b.z - this.p.z); if (q > 0.85 && this.at < 12) { this.show(dt, this.go(b.x, b.z, 4.4, dt)); return false; } this.p.copy(b); this.yaw = this.bikeYaw; this.v = 0; this.cool = 1; this.sit(); this.show(dt, 0); return true; }
  /** Lies on the road after a crash or a kick, then gets up. */
  private lie(dt: number) {
    const g = this.game, r = this.ch.rag!; r.step(dt); const c = r.centre(); this.p.set(c.x, 0.05, c.z); this.ch.update(dt); if (this.at < 3.4) return;
    g.e.city.collide(this.p, 0.3); const from = this.ch.obj.position.clone(); this.ch.stopRagdoll(); this.stand(); this.place(0); this.ch.bones['root'].position.add(from.sub(this.p).applyAxisAngle(V(0, 1, 0), -this.yaw)); this.ch.settle(); this.v = 0; this.wind = 4; this.stun = 0.6; this.act = 'hurtF'; this.set(g.away.includes(this) ? 'leave' : 'foot');
  }

  // ---------- the arrest
  private start() {
    const g = this.game, P = g.P; if (P.ch.rag || P.frozen || g.busy || g.place || g.cops.some((c) => c.arresting)) { this.grab = 0; return; } this.set('arrest'); this.step = 'halt'; this.hits = 0; P.auto = null; P.frozen = true; P.smoking = false; g.fight.hold(); this.say(GRAB); g.a.fxs('whistle'); g.react('caught'); P.kick(0.3); for (const c of g.cops) if (c !== this && c.doing === 'foot') c.set('watch');
  }
  private next(s: Step) { this.step = s; this.at = 0; this.hits = 0; }
  private arrest(dt: number, d: number) {
    const g = this.game, P = g.P; if (P.ch.rag) { this.at = 0; this.show(dt, 0); return; } P.frozen = true; P.stamina = Math.max(P.stamina, 0.2);
    const two = () => { const a = Math.atan2(this.p.x - P.pos.x, this.p.z - P.pos.z); P.yaw += wrap(a - P.yaw) * (1 - Math.exp(-12 * dt)); };
    if (this.step === 'halt') {
      P.vspeed = near(P.vspeed, 0, 14 * dt); const seat = this.ch.hold.w > 0; if (seat) { this.v = near(this.v, 0, 14 * dt); this.p.x += Math.sin(this.yaw) * this.v * dt; this.p.z += Math.cos(this.yaw) * this.v * dt; g.e.city.collide(this.p, 0.4); this.bike!.copy(this.p); } this.show(dt, 0);
      if (Math.abs(P.vspeed) < 0.2 && this.v < 0.3 && this.at > (seat ? 0.7 : 0.1)) { P.vspeed = 0; if (seat) { this.off(); g.a.fxs('metal', 0.25); } this.v = 0; this.next('walk'); } return;
    }
    if (this.step === 'walk') { this.act = 'haul'; const want = P.veh ? (SPEC[P.veh.kind].box ? 1.75 : 0.95) : 0.8; if (d > want + 0.08 && this.at < 2.6) { this.show(dt, this.go(P.pos.x, P.pos.z, 2.5, dt)); return; } this.shot(); this.next(P.veh ? 'pull' : 'slap'); this.show(dt, 0); return; }
    if (this.step === 'pull') {
      this.act = 'haul'; this.face(P.pos, dt); this.show(dt, 0, true); if (!this.hits && this.at > 0.15) { this.hits = 1; this.say(DOWN); } if (this.hits === 1 && this.at > 0.95) {
        this.hits = 2; if (P.pillion) { g.love.off(); g.love.plead(); } const a = Math.atan2(P.pos.x - this.p.x, P.pos.z - this.p.z), x = P.pos.x, z = P.pos.z, box = !!P.veh && SPEC[P.veh.kind].box; P.dismount(true); g.a.fxs('metal', 0.6); P.kick(0.35);
        // he comes off on the policeman's side
        P.pos.set(x - Math.sin(a) * (box ? 1.5 : 0.75), P.pos.y, z - Math.cos(a) * (box ? 1.5 : 0.75)); g.e.city.collide(P.pos, 0.3); this.p.set(P.pos.x - Math.sin(a) * 0.8, this.p.y, P.pos.z - Math.cos(a) * 0.8); g.e.city.collide(this.p, 0.28); P.vel.set(0, 0, 0); P.override = 'hurtF'; P.ch.a = 0; this.shot(); }
      if (this.at > 1.55) this.next('slap'); return;
    }
    if (this.step === 'slap') {
      two(); this.face(P.pos, dt); if (this.at < 0.05) { this.act = 'slapF'; this.ch.a = 0; P.override = 'maaf'; } const T = [0.42, 1.32];
      if (this.hits < 2 && this.at > T[this.hits]) { this.hits++; g.a.fxs('slap', 1.5); g.fight.pow(P.pos, this.hits === 2 ? 'CHATAAAK!!' : 'CHATAAK!', true); P.override = 'slapped'; P.ch.a = 0; P.kick(0.55); P.slowmo = Math.max(P.slowmo, 0.14); g.input.buzz(0.6); const hd = P.ch.joint('head', V()); for (let k = 0; k < 5; k++) g.smoke.puff(hd.clone(), V((R() - 0.5) * 2, 0.4 + R(), (R() - 0.5) * 2), 0.06, 0.35, 0.5, [1.6, 1.5, 1.1]); }
      if (this.hits === 1 && this.at > 0.9 && this.act === 'slapF' && this.ch.a > 0.85) this.ch.a = 0; this.show(dt, 0, true); if (this.at > 2.3) this.next('end'); return;
    }
    this.act = 'angry'; this.show(dt, 0); letGo(g); count('thappad'); for (const c of [...g.cops]) c.quit(); this.caught();
  }
  /** The camera goes to the side of the two of them. */
  private shot() { const g = this.game, P = g.P, A = V((P.pos.x + this.p.x) / 2, P.pos.y + 1.25, (P.pos.z + this.p.z) / 2), a = Math.atan2(P.pos.x - this.p.x, P.pos.z - this.p.z), D = P.veh ? 3.6 : 2.5; let best: THREE.Vector3 | null = null, bd = 0; for (const s of [1, -1]) for (const o of [0.35, 0, -0.35]) { const q = a + (Math.PI / 2) * s + o, x = A.x + Math.sin(q) * D, z = A.z + Math.cos(q) * D, k = g.e.city.ray(A.x, A.y, A.z, x, A.y + 0.2, z); if (k > bd + 0.02) { bd = k; best = V(x, A.y + 0.2, z); } } if (!best) return; if (bd < 1) best.lerp(A, 1 - bd * 0.88); P.cine = { pos: best, look: A, fov: 42, drift: V(A.x - best.x, 0, A.z - best.z).multiplyScalar(0.05) }; }
  /** Stands around while a colleague makes the arrest. */
  private watch(dt: number, d: number) { const P = this.game.P; if (!this.game.cops.some((c) => c.arresting)) { this.set('foot'); return; } let v = d > 2.7 ? this.go(P.pos.x, P.pos.z, 2.2, dt) : 0; /* room for the one who is busy */ let mx = 0, mz = 0; for (const c of this.game.cops) if (c !== this) { const ox = this.p.x - c.p.x, oz = this.p.z - c.p.z, q = Math.hypot(ox, oz) || 0.01; if (q < 1.7) { mx += ox / q; mz += oz / q; } } if (mx || mz) { const l = Math.hypot(mx, mz) || 1; v = Math.max(v, 1.3); this.p.x += (mx / l) * 1.3 * dt; this.p.z += (mz / l) * 1.3 * dt; this.game.e.city.collide(this.p, 0.28); } if (d <= 2.7) this.face(P.pos, dt); this.act = 'angry'; this.show(dt, v); }
  /** Goes back to work: on the scooty, or on foot when it is a wreck. */
  private leave(dt: number, d: number) {
    const g = this.game; this.act = 'idle'; if (this.at > 1.2 && this.ch.hold.w === 0 && this.bike) { this.mount(dt); } else if (this.at < 1.2) { this.face(g.P.pos, dt); this.show(dt, 0); } else {
      if (!this.out) { const a = Math.atan2(this.p.z - g.P.pos.z, this.p.x - g.P.pos.x), q = g.spotAt(110, a, this.p); this.out = q; this.trail = g.e.city.path(this.p.x, this.p.z, q.x, q.z).map((w) => V(w[0], 0, w[1])); } while (this.trail.length > 1 && Math.hypot(this.trail[0].x - this.p.x, this.trail[0].z - this.p.z) < 2) this.trail.shift(); const T = this.trail[0] ?? this.out;
      if (this.ch.hold.w > 0) { const turn = wrap(Math.atan2(T.x - this.p.x, T.z - this.p.z) - this.yaw); this.v = near(this.v, 9 * Math.max(0.35, 1 - Math.abs(turn) * 0.6), 5 * dt); this.yaw += turn * (1 - Math.exp(-5 * dt)); this.p.x += Math.sin(this.yaw) * this.v * dt; this.p.z += Math.cos(this.yaw) * this.v * dt; g.e.city.collide(this.p, 0.4); this.bike!.copy(this.p); this.bikeYaw = this.yaw; this.show(dt, 0); } else this.show(dt, this.go(T.x, T.z, 1.7, dt)); }
    if (d > 70 || (this.at > 3 && d > 14 && !inView(g, this.p)) || this.at > 40) { this.remove(); g.away = g.away.filter((c) => c !== this); }
  }

  // ---------- the picture
  private place(dt: number) { const c = this.game.e.city; if (this.bike) { this.g.position.set(this.bike.x, c.height(this.bike.x, this.bike.z), this.bike.z); this.g.rotation.set(0, this.bikeYaw, this.lean, 'YXZ'); } const o = this.ch.obj; if (this.ch.hold.w > 0) { this.p.y = this.g.position.y; o.position.copy(this.g.position); o.quaternion.copy(this.g.quaternion); } else { const y = c.height(this.p.x, this.p.z); this.p.y = dt ? this.p.y + (y - this.p.y) * Math.min(1, dt * 12) : y; o.position.copy(this.p); o.rotation.set(0, this.yaw, 0); } }
  private show(dt: number, v: number, keep = false) {
    const g = this.game, c = this.ch; this.place(dt); c.speed = v; c.play(v > 0.2 && !keep ? (v > 2.8 ? 'run' : 'walk') : this.act, keep || this.act === 'hurtF' ? 18 : 9); const d = this.p.distanceTo(g.e.cam.position); c.obj.visible = d < 120; c.lod(d); c.update(dt); if (this.act === 'slapF' || this.act === 'haul') this.stick.visible = false; else if (c.hold.w === 0) this.stick.visible = true;
    const bl = Math.floor(this.t * 5) % 2; this.g.children[2].visible = !!bl; this.g.children[3].visible = !bl; const q = this.bike ?? this.p; this.lamp.x = q.x; this.lamp.z = q.z; this.lamp.color.setRGB(bl ? 1 : 0.15, 0.12, bl ? 0.12 : 1); if (this.doing !== 'leave' && g.cops[0] === this && Math.floor(this.t / 2.2) !== Math.floor((this.t - dt) / 2.2)) { const l = this.p.distanceTo(g.P.pos); if (l < 45) g.a.fxs('siren', 0.5); }
  }
}
/** Seconds out of sight after which the police give up. */
const HIDE = 7;
/** Gives the player back to the player. */
function letGo(g: Game) { const P = g.P; P.frozen = false; P.cine = null; if (P.override === 'slapped' || P.override === 'maaf' || P.override === 'hurtF') P.override = null; }

/** Is this point in the picture, with no house in front of it? */
export function inView(g: Game, p: { x: number; z: number }) { const c = g.e.cam, q = V(p.x, 1, p.z).project(c); return q.z < 1 && Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.4 && g.e.city.ray(c.position.x, 1.5, c.position.z, p.x, 1.5, p.z) >= 1; }
/** A place on the road for a new policeman, never in front of the player's eyes. */
export function hidden(g: Game, dist: number) { const back = g.P.veh ? Math.PI / 2 - g.P.yaw + Math.PI : Math.PI / 2 - (g.P.camYaw + Math.PI) + Math.PI; let last = g.spotAt(dist, back); for (let k = 0; k < 9; k++) { const q = g.spotAt(dist + k * 2, back + (k % 2 ? 1 : -1) * k * 0.35); if (!inView(g, q)) return q; last = q; } return last; }

/** when the next one may join in */ let more = 0;
/** Free roam outside of Tabahi mode: too much trouble brings one policeman, and more trouble brings his friends. */
export function patrol(g: Game) {
  const most = g.e.quality === 'lite' || g.e.quality === 'low' ? 2 : 3; if (!g.free || g.arms.on || g.tabahi || g.place || g.busy || g.cops.length >= most || g.wild <= 14000 || (g.cops.length && g.e.time < more)) return; const P = g.P, first = !g.cops.length; g.wild = 0; more = g.e.time + 14; g.cops.push(new Chaser(g, 'warden', hidden(g, 38), P.veh && SPEC[P.veh.kind].box ? 14 : 12.5, () => busted(g), 60)); g.a.fxs('siren'); if (!first) { g.ui.toast('Aur police aa gayi!', 'bad'); g.react('more'); return; }
  g.ui.toast('Police peeche hai! Nazar se door ho jao, ya takkar maaro', 'bad', 4200); g.input.buzz(0.6); g.a.play('chase'); g.react('cops');
}
/** What it costs to be caught in free roam. */
function busted(g: Game) { g.wild = 0; g.gain({ cash: -Math.min(g.s.cash, 800), izzat: -6 }); const i = g.love.state === 'with' ? g.love.n : null; void g.talk(i ? ['Ira[angry]: Uncle, chhod dijiye. Akal se kaccha hai, dil ka achha hai.', 'Arpit[maaf]: Sir galti se mistake ho gaya. Ye lo chai paani.', '!maaf', 'Ira[joke]: Gaal dikhao. Haan, paanchon ungli chhapi hai.'] : ['Arpit[maaf]: Sir galti se mistake ho gaya. Ye lo chai paani.', '!maaf'], i ? [i] : []); }

let el: HTMLElement | null = null;
/** The bar that says how close they are to catching him, or how close he is to losing them. */
export function policeHud(g: Game) {
  const on = g.cops.length > 0 && !g.busy && !g.place && g.cops.some((c) => c.t > c.grace); if (!el) { if (!on) return; el = h('<div id="cop"><b></b><div><i></i></div></div>'); g.ui.$.hud.append(el); } el.classList.toggle('hide', !on); if (!on) return; const grab = Math.max(...g.cops.map((c) => (c.arresting ? 1 : c.grab))), hid = Math.min(...g.cops.map((c) => c.hid)) / HIDE, bad = grab > 0.02;
  el.className = bad ? 'bad' : hid > 0.05 ? 'good' : ''; el.querySelector('b')!.textContent = bad ? (g.cops.some((c) => c.arresting) ? 'PAKDE GAYE' : 'PAKAD RAHA HAI! BHAAG') : hid > 0.05 ? 'CHHUPE RAHO' : `POLICE x${g.cops.length}`; el.querySelector('i')!.style.transform = `scaleX(${Math.min(1, bad ? grab : hid)})`;
}

// ---------- what he wears
let SCOOTY: THREE.BufferGeometry | null = null; const HEAD = new THREE.SphereGeometry(0.08, 10, 8), HEADM = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 7.5) });
const LB = new THREE.BoxGeometry(0.13, 0.07, 0.09), RED = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.3, 0.3) }), BLUE = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 9) }), KHAKI = new THREE.MeshStandardMaterial({ color: 0x5a4c34, roughness: 0.85 }), DARK = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.45 }), GOLD = new THREE.MeshStandardMaterial({ color: 0xd8b04a, roughness: 0.35, metalness: 0.7 }), CANE = new THREE.MeshStandardMaterial({ color: 0xa87b45, roughness: 0.6 });
/** Red and blue lights on a small post behind the seat. */
function beacon() { const r = new THREE.Mesh(LB, RED), b = new THREE.Mesh(LB, BLUE), post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), DARK); r.position.set(0.07, 1.3, -0.98); b.position.set(-0.07, 1.3, -0.98); post.position.set(0, -0.2, 0); const box = new THREE.Group(); box.position.set(0, 1.28, -0.98); box.add(post); return [r, b, box]; }
/** Fixes something to a bone. It is given in the coordinates of a person standing at rest. */
function wear(ch: Character, bone: string, o: THREE.Object3D) { const b = ch.bones[bone]; b.updateWorldMatrix(true, false); o.applyMatrix4(new THREE.Matrix4().copy(b.matrixWorld).invert()); o.traverse((q) => { q.castShadow = true; }); b.add(o); }
function cap(ch: Character) { const g = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.116, 0.07, 24), KHAKI), band = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.113, 0.045, 24), DARK), peak = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), DARK), pin = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), GOLD); top.position.y = 0.055; top.rotation.x = -0.08; band.position.y = 0; peak.position.set(0, -0.012, 0.055); peak.scale.set(0.95, 1, 1.05); peak.rotation.x = 0.28; pin.position.set(0, 0.03, 0.125); g.add(top, band, peak, pin); const H = ch.rest['head']; g.position.set(H.x, H.y + 0.118, H.z + 0.012); wear(ch, 'head', g); }
function lathi(ch: Character) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.95, 8), CANE), a = ch.rest['finger2-1_R'], b = ch.rest['finger4-1_R']; m.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize()); m.position.copy(a).add(b).multiplyScalar(0.5); wear(ch, 'wrist_R', m); return m; }
