import * as THREE from 'three';

/**
 * What stands behind a house can't be seen, and in narrow streets that is nearly all of the city. Seen from the eye, the houses block every direction up to a certain slope.
 * `look` works out that line for all directions of a picture, once for each of the distances in `SHELL`: what is further away than a shell and stays below its line everywhere is not drawn at all.
 * Only walls that go from the ground to the roof without a gap count, so nothing is ever left out that could be seen.
 */
const N = 4096, SHELL = [6, 9, 12, 16, 20, 25, 31, 38, 47, 58, 72, 90, 112, 140, 175, 220], K = SHELL.length, FAR = SHELL[K - 1], C = 64;
/** Direction of the middle of each step. The steps are not all of the same width, which saves an arc tangent for every corner of every house. */
const ux = new Float32Array(N), uz = new Float32Array(N); for (let i = 0; i < N; i++) { const t = ((i + 0.5) * 4) / N, z = t < 1 ? t : t < 3 ? 2 - t : t - 4, x = (t < 1 || t >= 3 ? 1 : -1) * (1 - Math.abs(z)), l = Math.hypot(x, z); ux[i] = x / l; uz[i] = z / l; }
const turn = (x: number, z: number) => { const p = z / (Math.abs(x) + Math.abs(z)); return (x < 0 ? 2 - p : z < 0 ? 4 + p : p) * (N / 4); };

const line = new Float32Array(K * N), list: { n: number; k: Float32Array; i: Int32Array }[] = SHELL.map(() => ({ n: 0, k: new Float32Array(2048), i: new Int32Array(2048) }));
/** Walls by squares of 64 metres: both ends and the height of each piece. */
const walls = new Map<number, Float32Array>(), at = (a: number, b: number) => (a + 512) * 1024 + b + 512;
let on = false, ex = 0, ey = 0, ez = 0, v0 = 0, V = N; const dir = new THREE.Vector3(), eye = new THREE.Vector3();

/** A house with solid walls round its whole footprint. */
export type Solid = { pts: ArrayLike<number>; h: number; cx: number; cz: number };
export function setWalls(l: Solid[]) {
  had = null; const sq = new Map<number, number[]>(); walls.clear();
  for (const b of l) { const k = at(Math.floor(b.cx / C), Math.floor(b.cz / C)), n = b.pts.length / 2; let o = sq.get(k); if (!o) sq.set(k, (o = []));
    // in pieces, because a wall only counts from its far end on
    for (let e = 0; e < n; e++) { const j = (e + 1) % n, x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[j * 2], z1 = b.pts[j * 2 + 1], m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 9)); for (let q = 0; q < m; q++) o.push(x0 + ((x1 - x0) * q) / m, z0 + ((z1 - z0) * q) / m, x0 + ((x1 - x0) * (q + 1)) / m, z0 + ((z1 - z0) * (q + 1)) / m, b.h); } }
  for (const [k, o] of sq) walls.set(k, Float32Array.from(o));
}

/** The left and right edge of the picture. Up and down do not count: the wet road shows people whose heads are above it. */
const edge = [new THREE.Plane(), new THREE.Plane()], M = new THREE.Matrix4(), fr = new THREE.Frustum(); let had: THREE.Matrix4 | null = null, hadP = new THREE.Matrix4();
/** Whoever is out of the picture or behind a house needs no pose, no place in the world and no shadow. That is true for most people and vehicles most of the time. */
export const aside = {
  /** how long a shadow is for each metre of height */ shadow: 1,
  /** Before anybody is asked for: where the camera is now. */
  aim(cam: THREE.Camera) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); edge[0].copy(fr.planes[0]); edge[1].copy(fr.planes[1]); },
  /** Something `r` metres wide and `h` high that stands here, with the shadow it could throw into the picture. */
  gone(x: number, y: number, z: number, r: number, h: number) { const R = r + h * this.shadow; for (const { normal: n, constant: c } of edge) if (n.x * x + n.y * (y + h / 2) + n.z * z + c < -R) return true; return behind.spot(x, z, R, y + h); },
};

export const behind = {
  /** for tests */ off: false,
  /** Works out the line of the roofs for this camera. Also right for the picture in a wet road, whose camera is below the ground. */
  look(cam: THREE.Camera) {
    if (had && on && !this.off && same(had, cam.matrixWorld) && same(hadP, cam.projectionMatrix)) return; had = (had ?? new THREE.Matrix4()).copy(cam.matrixWorld); hadP.copy(cam.projectionMatrix);
    on = false; if (this.off || !walls.size) return; eye.setFromMatrixPosition(cam.matrixWorld); ex = eye.x; ey = eye.y; ez = eye.z; if (ex > 2600) return;
    // which directions the picture covers
    { let lo = 0, hi = 0, all = false; const f = dir.set(0, 0, -1).transformDirection(cam.matrixWorld), c = turn(f.x, f.z); if (Math.abs(f.y) > 0.8 || !(c === c)) all = true; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { dir.set(x, y, 0.5).applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld).sub(eye); let d = turn(dir.x, dir.z) - c; if (d > N / 2) d -= N; else if (d < -N / 2) d += N; if (d < lo) lo = d; if (d > hi) hi = d; } if (all || !(hi - lo < N * 0.45)) { v0 = 0; V = N; } else { v0 = (Math.floor(c + lo) - 24 + N) & (N - 1); V = Math.min(N, Math.ceil(hi - lo) + 48); } }
    for (const l of list) l.n = 0; const a0 = Math.floor((ex - FAR) / C), a1 = Math.floor((ex + FAR) / C), b0 = Math.floor((ez - FAR) / C), b1 = Math.floor((ez + FAR) / C);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const w = walls.get(at(a, b)); if (!w) continue;
      for (let i = 0; i < w.length; i += 5) {
        // seen from inside, or from the back, a wall is not there. From above the whole house counts
        const ax = w[i] - ex, az = w[i + 1] - ez, bx = w[i + 2] - ex, bz = w[i + 3] - ez, cr = ax * bz - az * bx, up = w[i + 4] - ey; if (cr > -1e-3 && (up > 0 || cr < 1e-3)) continue; const r = Math.max(ax * ax + az * az, bx * bx + bz * bz); if (r > FAR * FAR) continue;
        let p = turn(ax, az), q = turn(bx, bz); if (cr > 0) { const t = p; p = q; q = t; } if (p < q) p += N; const i0 = Math.ceil(q - 0.5), n = Math.ceil(p - 0.5) - i0; if (n <= 0) continue; const s = (i0 - v0 + 2 * N) & (N - 1); if (s >= V && s + n <= N) continue;
        let k = 0; while (SHELL[k] * SHELL[k] < r) k++; const l = list[k]; if (l.n === l.k.length) { const K2 = new Float32Array(l.n * 2), I2 = new Int32Array(l.n * 2); K2.set(l.k); I2.set(l.i); l.k = K2; l.i = I2; } l.k[l.n] = (up * (bz - az)) / cr; l.k[l.n + 1] = (-up * (bx - ax)) / cr; l.i[l.n] = s; l.i[l.n + 1] = n; l.n += 2;
      }
    }
    for (let k = 0; k < K; k++) {
      const o = k * N; if (k) line.copyWithin(o, o - N, o - N + V); else line.fill(-1e9, 0, V); const l = list[k];
      for (let q = 0; q < l.n; q += 2) { const kx = l.k[q], kz = l.k[q + 1], s = l.i[q], n = l.i[q + 1]; for (let j = s, e = Math.min(s + n, V); j < e; j++) { const u = (j + v0) & (N - 1), t = kx * ux[u] + kz * uz[u]; if (t > line[o + j]) line[o + j] = t; } for (let j = 0, e = Math.min(s + n - N, V); j < e; j++) { const u = (j + v0) & (N - 1), t = kx * ux[u] + kz * uz[u]; if (t > line[o + j]) line[o + j] = t; } }
    }
    on = true;
  },
  /** Is all of this box behind houses? */
  box(x0: number, z0: number, x1: number, z1: number, top: number) {
    if (!on) return false; x0 -= ex; x1 -= ex; z0 -= ez; z1 -= ez; const dx = x0 > 0 ? x0 : x1 < 0 ? -x1 : 0, dz = z0 > 0 ? z0 : z1 < 0 ? -z1 : 0, d = Math.sqrt(dx * dx + dz * dz); if (d < SHELL[0]) return false; let k = K - 1; while (SHELL[k] > d) k--;
    const h = top - ey, sl = h > 0 ? h / d : h / Math.sqrt(Math.max(x0 * x0, x1 * x1) + Math.max(z0 * z0, z1 * z1)), c = turn((x0 + x1) / 2, (z0 + z1) / 2); let lo = 0, hi = 0;
    for (let i = 0; i < 4; i++) { let t = turn(i & 1 ? x1 : x0, i & 2 ? z1 : z0) - c; if (t > N / 2) t -= N; else if (t < -N / 2) t += N; if (t < lo) lo = t; if (t > hi) hi = t; } return below(k, Math.floor(c + lo), Math.floor(c + hi), sl);
  },
  /** The same for something round, `r` metres wide, which ends at the height `top`. */
  spot(x: number, z: number, r: number, top: number) {
    if (!on) return false; x -= ex; z -= ez; const D = Math.sqrt(x * x + z * z), d = D - r; if (d < SHELL[0]) return false; let k = K - 1; while (SHELL[k] > d) k--; const h = top - ey, c = turn(x, z), w = (r / d) * N * 0.25; return below(k, Math.floor(c - w), Math.floor(c + w), h > 0 ? h / d : h / (D + r));
  },
};
const same = (a: THREE.Matrix4, b: THREE.Matrix4) => { for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > 1e-4) return false; return true; };
function below(k: number, a: number, b: number, s: number) { const o = k * N; let any = false; for (let i = a; i <= b; i++) { const j = (i - v0 + 2 * N) & (N - 1); if (j >= V) continue; any = true; if (line[o + j] < s) return false; } return any; }
