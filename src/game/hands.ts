import * as THREE from 'three';
import type { Hold } from '../char/character';
import type { Pose } from '../char/pose';
import type { Game } from './game';
import type { Npc } from './people';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How far apart the two walk, from middle to middle. */
const GAP = 0.57;
/** How the hands meet: her palm turned forward against his, her wrist a little behind his, fingers closed round each other. */
const GRIP = { turn: 1.5, side: 0.01, back: 0.045, curl: 2.2 };

/** Two people hand in hand. She stays at his side, in step with him, and her hand is put into his on every frame. */
export class Hands {
  private n: Npc | null = null; /** 1 when she is on his left, -1 on his right */ private s = 1; private w = 0;
  private hp: Hold = { w: 0 }; private hn: Hold = { w: 0 }; private mp: Partial<Pose> = {}; private mn: Partial<Pose> = {};
  private last = V(); private shut = 0; private t = 3; private glance = 0; private eyeP = V(); private eyeN = V(); private v = 0;
  constructor(private g: Game) {}
  get on() { return !!this.n; }
  /** 0 when the hands are free, 1 when they hold. */
  get grip() { return this.n ? this.w : 0; }

  start(n: Npc) {
    if (this.n === n) return; this.off(); const P = this.g.P, side = this.side(n); this.n = n; this.s = side < 0 ? -1 : 1; this.w = 0; this.v = 0; this.shut = 0; this.last.copy(P.pos);
    n.goal = null; n.path = []; n.face = null; n.close = true; n.lead = (dt) => this.lead(dt); this.take();
  }
  /** Lets go. Poses that something else has set in the meantime are left alone. */
  off() {
    const n = this.n; if (!n) return; this.n = null; this.w = 0; n.lead = null; const P = this.g.P;
    for (const [c, h, m, e] of [[P.ch, this.hp, this.mp, this.eyeP], [n.ch, this.hn, this.mn, this.eyeN]] as const) { if (c.hold === h) c.hold = { w: 0 }; if (c.mod === m) c.mod = null; if (c.look === e) c.look = null; }
  }
  private side(n: Npc) { const P = this.g.P; return (n.pos.x - P.pos.x) * Math.cos(P.yaw) - (n.pos.z - P.pos.z) * Math.sin(P.yaw); }
  /** New arms for the side she is on now. */
  private take() { const P = this.g.P, n = this.n!; this.hp = { w: 0, curl: 0.8, pole: [0.45, -0.25, -1] }; this.hn = { w: 0, curl: 0.8, pole: [0.45, -0.25, -1] }; this.mp = {}; this.mn = {}; P.ch.hold = this.hp; n.ch.hold = this.hn; P.ch.mod = this.mp; n.ch.mod = this.mn; }
  /** Is there room for her at that side? */
  private room(s: number) { const { P, e } = this.g, q = V(P.pos.x + Math.cos(P.yaw) * s * GAP, P.pos.y, P.pos.z - Math.sin(P.yaw) * s * GAP), o = q.clone(); e.city.collide(q, 0.2); return Math.hypot(q.x - o.x, q.z - o.z) < 0.16; }

  /** Moves her for this frame and returns the speed for her legs. Runs after he has moved. */
  private lead(dt: number) {
    const { g } = this, P = g.P, n = this.n!, run = P.speed > 3, still = P.speed < 0.18; dt = Math.max(dt, 1e-3);
    // he turned round: she is at his other side now, so the other hands meet. The cigarette stays in his right hand, so then she comes to his left
    const at = this.side(n), cig = P.smoking && this.room(1); if (cig ? this.s < 0 : at * this.s < -0.2) { this.s = -this.s; this.w = 0; this.take(); }
    this.shut = this.room(this.s) ? 0 : this.shut + dt; if (this.shut > 0.3 && !cig && this.room(-this.s)) { this.s = -this.s; this.w = 0; this.shut = 0; this.take(); }
    const s = this.s, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), lx = fz * s, lz = -fx * s, narrow = this.shut > 0.3, bx = narrow ? -fx * 0.75 : lx * GAP + fx * (still ? 0.06 : 0.01), bz = narrow ? -fz * 0.75 : lz * GAP + fz * (still ? 0.06 : 0.01);
    const x0 = n.pos.x, z0 = n.pos.z; n.pos.x += (P.pos.x - this.last.x) * this.w; n.pos.z += (P.pos.z - this.last.z) * this.w; this.last.copy(P.pos);
    let ex = P.pos.x + bx - n.pos.x, ez = P.pos.z + bz - n.pos.z; const l = Math.hypot(ex, ez), k = Math.min(l * (1 - Math.exp(-8 * dt)), (2.4 + P.speed * (1.15 - this.w)) * dt) / (l || 1); n.pos.x += ex * k; n.pos.z += ez * k;
    // round him, never through him
    ex = n.pos.x - P.pos.x; ez = n.pos.z - P.pos.z; const d = Math.hypot(ex, ez) || 1e-3; if (d < 0.46) { n.pos.x = P.pos.x + (ex / d) * 0.46; n.pos.z = P.pos.z + (ez / d) * 0.46; } g.e.city.collide(n.pos, 0.2);
    const mx = n.pos.x - x0, mz = n.pos.z - z0, mv = Math.hypot(mx, mz) / dt, far = Math.hypot(P.pos.x + bx - n.pos.x, P.pos.z + bz - n.pos.z), want = far > 0.45 && mv > 0.6 ? Math.atan2(mx, mz) : still ? P.yaw - s * 0.42 : P.yaw; n.yaw += wrap(want - n.yaw) * (1 - Math.exp(-(still ? 5 : 10) * dt));
    // a hand that holds a cigarette is not free
    const smoke = (P.smoking && s < 0) || (still && g.love.smokes && s > 0), ok = !narrow && !smoke && far < 0.3 && Math.abs(wrap(n.yaw - P.yaw)) < 0.95; this.w += Math.max(-dt * 5, Math.min(dt * 3.2, (ok ? 1 : 0) - this.w));
    if (!still && this.w > 0.3) { const c = n.ch, a = P.ch.phase + 0.5 - c.phase; c.phase = (c.phase + (a - Math.round(a)) * Math.min(1, dt * 9) + 1) % 1; }
    n.act = g.love.smokes ? 'sutta' : 'poise'; this.v += ((far < 0.45 ? (still && mv < 0.5 ? 0 : Math.max(P.speed, Math.min(mv, 2.4) * (still ? 1 : 0))) : mv) - this.v) * Math.min(1, dt * 12); this.arms(dt, run, still); return this.v;
  }
  private arms(dt: number, run: boolean, still: boolean) {
    const { P } = this.g, n = this.n!, s = this.s, e = this.w * this.w * (3 - 2 * this.w), sw = still ? 0 : -s * Math.cos(P.ch.phase * 2 * Math.PI) * Math.min(1, P.speed / 1.2);
    // his wrist, in his own space
    const at = V(s * (GAP / 2 - 0.035), run ? 0.98 : 0.87 + 0.012 * Math.abs(sw), run ? 0.16 + 0.09 * sw : 0.05 + 0.11 * sw); this.hp.w = this.hn.w = e; this.hp.curl = this.hn.curl = GRIP.curl; if (s > 0) this.hp.l = at; else this.hp.r = at;
    // hers goes to where his wrist really is
    const j = P.ch.joint(s > 0 ? 'wrist_L' : 'wrist_R', V()), c = Math.cos(n.yaw), z = Math.sin(n.yaw), sx = s * GRIP.side, dx = j.x + Math.cos(P.yaw) * sx - Math.sin(P.yaw) * GRIP.back - n.pos.x, dz = j.z - Math.sin(P.yaw) * sx - Math.cos(P.yaw) * GRIP.back - n.pos.z, to = V(dx * c - dz * z, j.y - n.pos.y, dx * z + dz * c); if (s > 0) this.hn.r = to; else this.hn.l = to;
        if (s > 0) this.mn.wrr = GRIP.turn * e; else this.mn.wlr = -GRIP.turn * e; this.mp.smile = 0.25 * e; this.mn.smile = 0.35 * e;
    // now and then they look at each other
    this.t -= dt; this.glance -= dt; if (this.t < 0) { this.t = 4 + Math.random() * 5; this.glance = 1.5 + Math.random(); } const look = this.w > 0.6 && this.glance > 0; P.ch.joint('head', this.eyeN); n.ch.joint('head', this.eyeP); if (P.ch.look === null || P.ch.look === this.eyeP) P.ch.look = look && !run ? this.eyeP : null; n.ch.look = still || look ? this.eyeN : null;
  }
}
