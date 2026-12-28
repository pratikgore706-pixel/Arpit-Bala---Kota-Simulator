import * as THREE from 'three';
import type { City } from '../world/city';

export type VehicleKind = 'cycle' | 'scooter' | 'bike' | 'auto' | 'car';
/** How each vehicle drives. Speeds in m/s: normal, with Shift in the lanes, and with Shift on a big open road. */
export type Spec = { top: number; boost: number; open: number; acc: number; brake: number; turn: number; r: number; at: number[]; crash: number; dodge: number; reach: number; cam: [number, number]; box: boolean; lean: number; name: string };
export const SPEC: Record<VehicleKind, Spec> = {
  cycle: { top: 6.6, boost: 9.2, open: 9.8, acc: 3.6, brake: 7, turn: 1.9, r: 0.34, at: [0.5, -0.4], crash: 5.2, dodge: 6, reach: 0.6, cam: [3.6, 1.35], box: false, lean: 0.42, name: 'Cycle' },
  scooter: { top: 14, boost: 19, open: 25, acc: 6.2, brake: 10, turn: 1.75, r: 0.34, at: [0.5, -0.4], crash: 7.5, dodge: 13, reach: 0.6, cam: [3.6, 1.35], box: false, lean: 0.42, name: 'Scooty' },
  bike: { top: 15.5, boost: 21, open: 33, acc: 8, brake: 11, turn: 1.7, r: 0.34, at: [0.55, -0.45], crash: 7.8, dodge: 14, reach: 0.65, cam: [3.8, 1.35], box: false, lean: 0.46, name: 'Bike' },
  auto: { top: 10.5, boost: 13.5, open: 18, acc: 4.4, brake: 9, turn: 1.55, r: 0.62, at: [0.75, -0.7], crash: 99, dodge: 99, reach: 1.35, cam: [5, 1.6], box: true, lean: -0.05, name: 'Auto' },
  car: { top: 14, boost: 20, open: 37, acc: 6.4, brake: 12, turn: 1.5, r: 0.84, at: [1.15, 0, -1.15], crash: 99, dodge: 99, reach: 1.9, cam: [5.6, 1.6], box: true, lean: -0.05, name: 'Gaadi' },
};
/** Main roads between the student areas: wide, or a trunk road or flyover. */
export const isOpen = (c: City, x: number, z: number, y = 0) => { const q = c.road(x, z, y); if (q.i < 0) return false; const r = c.roads[q.i]; return r.cls < 8 && (r.w >= 8.5 || r.cls <= 3 || !!r.y) && q.d < r.w / 2 + 2; };

/** A smooth way along the streets that the vehicle can follow by itself, with a safe speed for every metre of it. */
export class AutoRoute {
  x: number[] = []; z: number[] = []; v: number[] = []; len = 0; s = 0; side = 0; speed = 0;
  constructor(private c: City, path: number[][], from: THREE.Vector3, public label: string, public to: { x: number; z: number }, v0 = 0, cap = 46, /** a trip with Ira: everything goes much faster */ public turbo = false) {
    const st = c.nearest(from.x, from.z, from.y), e = c.nearest(to.x, to.z); path = path.slice(); if (path.length > 1) { const l = path[path.length - 1]; if (Math.hypot(l[0] - to.x, l[1] - to.z) < 0.5) path.pop(); }
    let p = [[st.x, st.z], ...path, [e.x, e.z]].filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.4);
    const back = () => { for (let i = 1; i < p.length - 1; i++) { const a = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]], b = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]], la = Math.hypot(a[0], a[1]), lb = Math.hypot(b[0], b[1]); if ((a[0] * b[0] + a[1] * b[1]) / (la * lb || 1) < -0.75) { p.splice(i, 1); return true; } } return false; }; while (back()); 
    // even steps, then round the corners
    const step = (q: number[][], d: number) => { const o = [q[0]]; let left = d; for (let i = 1; i < q.length; i++) { let [ax, az] = q[i - 1]; const [bx, bz] = q[i]; let l = Math.hypot(bx - ax, bz - az); while (l >= left) { const t = left / l; ax += (bx - ax) * t; az += (bz - az) * t; o.push([ax, az]); l -= left; left = d; } left -= l; } o.push(q[q.length - 1]); return o; };
    p = step(p, 1.5); for (let k = 0; k < 7; k++) p = p.map((q, i) => (i === 0 || i === p.length - 1 ? q : [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4])); p = step(p, 1);
    const n = p.length; let y = from.y; for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = c.road(p[i][0], p[i][1], y), w = q.i >= 0 ? c.roads[q.i].w : 5; y = c.height(p[i][0], p[i][1], y); const off = Math.min(1, i / 12) * Math.min(1, (n - 1 - i) / 10) * w * 0.2; this.x.push(p[i][0] + (-(b[1] - a[1]) / l) * -off); this.z.push(p[i][1] + ((b[0] - a[0]) / l) * -off); const A = p[Math.max(0, i - 4)], B = p[Math.min(n - 1, i + 4)], t0 = Math.atan2(p[i][0] - A[0], p[i][1] - A[1]), t1 = Math.atan2(B[0] - p[i][0], B[1] - p[i][1]), k = Math.abs(Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0))) / 4; this.v.push(Math.min(Math.min(cap, isOpen(c, p[i][0], p[i][1], y) ? (turbo ? 75 : 46) : turbo ? 42 : 21), Math.sqrt((turbo ? 42 : 15) / (k + 0.0015)))); }
    this.len = n - 1; this.v[n - 1] = 0.5; for (let i = n - 2; i >= 0; i--) this.v[i] = Math.min(this.v[i], Math.sqrt(this.v[i + 1] ** 2 + 2 * (turbo ? 26 : 11))); this.speed = Math.max(3, v0);
  }
  at(s: number) { const i = Math.max(0, Math.min(this.len - 1, Math.floor(s))), t = Math.min(1, Math.max(0, s - i)); return { x: this.x[i] + (this.x[i + 1] - this.x[i]) * t, z: this.z[i] + (this.z[i + 1] - this.z[i]) * t }; }
  /** Moves on and says where the vehicle is now. `busy` tells whether something is in the way on that side. */
  go(dt: number, busy: (x: number, z: number) => boolean) {
    const i = Math.min(this.len, Math.floor(this.s)), want = this.v[i]; this.speed += Math.max((this.turbo ? -30 : -13) * dt, Math.min((this.turbo ? 24 : this.speed < 20 ? 9 : 6) * dt, want - this.speed)); this.speed = Math.max(0.8, this.speed); this.s = Math.min(this.len, this.s + this.speed * dt);
    const q = this.at(this.s), a = this.at(this.s - 1.6), b = this.at(this.s + 1.6 + this.speed * 0.05), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l; let block = false; for (let d = 4; d < 10 + this.speed; d += 3) { const f = this.at(this.s + d); if (busy(f.x, f.z)) { block = true; break; } } this.side += ((block ? 2.5 : 0) - this.side) * Math.min(1, dt * 2.6);
    return { x: q.x - tz * this.side, z: q.z + tx * this.side, yaw: Math.atan2(tx, tz), done: this.s >= this.len - 0.6 };
  }
  get left() { return this.len - this.s; }
}
