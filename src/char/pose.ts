/** A pose is a flat list of numbers so any two poses can be blended. Units: metres and radians, z forward, x to the character's left. */
export const K = ['hx', 'hy', 'hz', 'hp', 'hyaw', 'hr', 'cp', 'cy', 'cr', 'np', 'ny', 'nr', 'flx', 'fly', 'flz', 'flp', 'fly2', 'frx', 'fry', 'frz', 'frp', 'fry2', 'klx', 'krx',
  'hlx', 'hly', 'hlz', 'hrx', 'hry', 'hrz', 'elx', 'ely', 'elz', 'erx', 'ery', 'erz', 'wlp', 'wlr', 'wly', 'wrp', 'wrr', 'wry', 'cl', 'cr2', 'smile', 'open', 'blink', 'brow', 'sad', 'pucker'] as const;
export type Pose = Record<(typeof K)[number], number>;
export const base = (): Pose => ({ hx: 0, hy: 0, hz: 0, hp: 0, hyaw: 0, hr: 0, cp: 0.02, cy: 0, cr: 0, np: 0, ny: 0, nr: 0, flx: 0.02, fly: 0, flz: 0.02, flp: 0, fly2: 0.18, frx: -0.02, fry: 0, frz: -0.02, frp: 0, fry2: -0.18, klx: 0, krx: 0,
  hlx: 0.17, hly: -0.93, hlz: 0.1, hrx: -0.17, hry: -0.93, hrz: 0.1, elx: 0.5, ely: 0, elz: -1, erx: -0.5, ery: 0, erz: -1, wlp: 0, wlr: 0, wly: 0, wrp: 0, wrr: 0, wry: 0, cl: 0.45, cr2: 0.45, smile: 0, open: 0, blink: 0, brow: 0, sad: 0, pucker: 0 });
export const mixPose = (a: Pose, b: Pose, t: number, o = a) => { for (const k of K) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
const S = Math.sin, PI = Math.PI, ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export type Ctx = { t: number; phase: number; speed: number; turn: number; seed: number; a: number; drunk: number };
type Fn = (p: Pose, c: Ctx) => void;
const breathe: Fn = (p, { t, seed }) => { p.cp += 0.015 * S(t * 1.7 + seed); p.hy -= 0.004 * (1 + S(t * 1.7 + seed)); p.np += 0.02 * S(t * 0.9 + seed); p.ny += 0.12 * S(t * 0.37 + seed * 3) * ss(0.2, 0.9, S(t * 0.21 + seed)); };

export const POSES: Record<string, Fn> = {
  idle: (p, c) => { breathe(p, c); p.flx -= 0.05; p.frx += 0.05; const w = S(c.t * 0.33 + c.seed); p.hx = 0.022 * w; p.hr = -0.025 * w; p.cr = 0.02 * w; p.hly += 0.01 * S(c.t * 1.7); },
  /** Ira at ease: weight on one hip, a hand on the waist */
  poise: (p, c) => { breathe(p, c); const w = S(c.t * 0.3 + c.seed); p.flx = -0.075; p.frx = 0.06; p.frz = 0.07; p.krx = 0.05; p.hx = 0.05 + 0.008 * w; p.hr = -0.085; p.cr = 0.06; p.hyaw = 0.12; p.cy = -0.06; p.nr = 0.07; p.hlx = 0.36; p.hly = -0.6; p.hlz = -0.02; p.elx = 1; p.ely = 0.05; p.elz = -0.35; p.wlr = 0.5; p.hrx = -0.07; p.hry = -0.95; p.hrz = 0.07; p.smile = 0.4 + 0.15 * w; },
  hugM: (p, c) => { breathe(p, c); const w = S(c.t * 0.9); p.cp = 0.12; p.hx = 0.05; p.nr = -0.16; p.ny = 0.28; p.np = 0.24; p.smile = 0.5; p.blink = 1; p.cr = 0.02 * w; p.hr = -0.012 * w; },
  hugF: (p, c) => { breathe(p, c); const w = S(c.t * 0.9); p.flx = -0.08; p.frx = 0.07; p.cp = 0.05; p.hx = 0.05; p.nr = -0.2; p.ny = 0.35; p.np = 0.02; p.smile = 0.6; p.blink = 1; p.cr = -0.02 * w; },
  /** The kiss: calm base poses, everything that must meet exactly is added by the scene (Love.kiss). */
  kissM: (p, c) => { const w = S(c.t * 1.1); p.cp = 0.1 + 0.01 * w; p.hy = -0.012 - 0.003 * w; p.hx = 0.012 * S(c.t * 0.7); p.flx = 0.05; p.frx = -0.05; p.flz = 0.06; p.frz = -0.05; },
  kissF: (p, c) => { const w = S(c.t * 1.1 + 0.6); p.cp = 0.03 + 0.01 * w; p.hx = 0.012 * S(c.t * 0.7); p.flx = -0.05; p.frx = 0.05; p.frz = -0.07; p.frp = 0.35; p.fry = 0.03; },
  walk: (p, c) => { gait(p, c, false); }, run: (p, c) => { gait(p, c, true); },
  sutta: (p, c) => { breathe(p, c); p.hx = -0.03; p.hr = 0.03; p.hrx = 0.18; p.hry = 0.0; p.hrz = 0.5; p.erx = -0.9; p.ery = -0.6; p.erz = 0; p.cr2 = 0.3; const u = (c.t * 0.16 + c.seed) % 1, m = ss(0.1, 0.2, u) * (1 - ss(0.42, 0.52, u)); drag(p, m); p.open = 0.25 * ss(0.5, 0.56, u) * (1 - ss(0.72, 0.8, u)); p.np -= 0.12 * ss(0.5, 0.6, u) * (1 - ss(0.75, 0.9, u)); },
  /** the lighting ritual: a = 0 cig in mouth, .33 shield, .66 flame, 1 first drag */
  light: (p, c) => { p.np = 0.32; p.cp = 0.1; p.hlx = -0.28; p.hly = 0.08; p.hlz = 0.42; p.elx = 0.7; p.ely = -0.9; p.elz = 0.1; p.hrx = 0.2; p.hry = 0.03 + 0.02 * S(c.t * 20) * (c.a > 0.3 && c.a < 0.6 ? 1 : 0); p.hrz = 0.43; p.erx = -0.7; p.ery = -0.9; p.erz = 0.1; p.wlr = -0.6; p.wrr = 0.2; p.cl = 0.5; p.cr2 = 1.1; p.pucker = 0.5; p.brow = -0.4; p.hy = -0.02; if (c.a > 0.95) { p.np = -0.12; } },
  talk: (p, c) => { breathe(p, c); const t = c.t + c.seed; const g = 0.5 + 0.5 * S(t * 1.9), h = 0.5 + 0.5 * S(t * 1.3 + 2); p.hrx = -0.12 + 0.1 * S(t * 2.3); p.hry = -0.42 + 0.22 * g; p.hrz = 0.52; p.erx = -0.8; p.ery = -0.7; p.wrr = 0.9; p.cr2 = 0.35; p.hlx = 0.14; p.hly = -0.55 + 0.18 * h; p.hlz = 0.42; p.wlr = -0.8 * h; p.np += 0.08 * S(t * 2.6); p.ny += 0.08 * S(t * 1.1); p.open = 0.16 * Math.max(0, S(t * 9.3)) * Math.max(0, S(t * 0.7)); p.smile = Math.max(p.smile, 0.18); p.brow = 0.5 * S(t * 1.5); },
  angry: (p, c) => { POSES.talk(p, c); const t = c.t; p.hrx = 0.05; p.hry = 0.05 + 0.14 * S(t * 11); p.hrz = 0.6; p.wrr = 0; p.cr2 = 1; p.cp = 0.16; p.np = 0.1; p.brow = -1; p.open = 0.4 * Math.max(0, S(t * 12)); p.smile = 0; p.hlx = 0.35; p.hly = -0.45; p.hlz = 0.1; },
  sit: (p, c) => { breathe(p, c); p.hy = -0.42; p.hz = -0.1; p.flz = 0.36; p.frz = 0.34; p.flx = 0.05; p.frx = -0.05; p.cp = 0.16; p.hlx = 0.02; p.hly = -0.62; p.hlz = 0.52; p.hrx = -0.02; p.hry = -0.62; p.hrz = 0.52; p.cl = p.cr2 = 0.5; },
  sitSutta: (p, c) => { POSES.sit(p, c); const u = (c.t * 0.13 + c.seed) % 1, m = ss(0.1, 0.2, u) * (1 - ss(0.4, 0.5, u)); drag(p, m); },
  study: (p, c) => { POSES.sit(p, c); p.cp = 0.42; p.np = 0.35; p.hrx = 0.12 + 0.03 * S(c.t * 7); p.hry = -0.42; p.hrz = 0.62 + 0.02 * S(c.t * 9); p.cr2 = 0.9; p.hlx = -0.05; p.hly = -0.4; p.hlz = 0.6; if (S(c.t * 0.4) > 0.6) { p.np = 0.75; p.blink = 1; } },
  phone: (p, c) => { breathe(p, c); p.np = 0.42; p.hrx = 0.1; p.hry = -0.3; p.hrz = 0.45; p.erx = -0.6; p.ery = -1; p.erz = -0.1; p.wrr = 1.2; p.cr2 = 0.7; },
  call: (p, c) => { POSES.talk(p, c); headHand(p, 'r', 0.105, -0.02, 0.0); p.nr = -0.1; },
  dance: (p, c) => { const t = c.t * 2 * PI * 1.05, b = Math.abs(S(t)); p.hy = -0.05 - 0.06 * b; p.hx = 0.05 * S(t); p.hr = 0.12 * S(t); p.cy = 0.25 * S(t); p.cr = -0.14 * S(t); const k = S(t / 2); p.hlx = 0.35; p.hly = 0.55 + 0.25 * S(t * 2); p.hlz = 0.2; p.hrx = -0.35; p.hry = 0.55 - 0.25 * S(t * 2); p.hrz = 0.2; p.elx = 1; p.ely = -0.3; p.elz = 0; p.erx = -1; p.ery = -0.3; p.erz = 0; p.wlr = 0.6 * S(t * 2); p.wrr = -0.6 * S(t * 2); p.fly = 0.16 * Math.max(0, k); p.fry = 0.16 * Math.max(0, -k); p.flz = 0.12 * Math.max(0, k); p.frz = 0.12 * Math.max(0, -k); p.smile = 1; p.np = 0.1 * S(t * 2); p.cl = p.cr2 = 0.15; },
  haww: (p, c) => { breathe(p, c); headHand(p, 'r', 0, -0.085, 0.16); p.open = 0.75; p.brow = 1; p.cp = -0.08; p.np = -0.1; p.hlx = 0.3; p.hly = -0.6; p.hlz = 0.3; },
  maaf: (p, c) => { breathe(p, c); p.hlx = -0.31; p.hly = -0.1; p.hlz = 0.5; p.hrx = 0.31; p.hry = -0.1; p.hrz = 0.5; p.elx = 1; p.ely = -0.7; p.elz = 0; p.erx = -1; p.ery = -0.7; p.erz = 0; p.wlp = -0.8; p.wrp = -0.8; p.cl = p.cr2 = 0.02; p.cp = 0.25 + 0.05 * S(c.t * 3); p.np = 0.25; p.sad = 0.8; p.open = 0.2 + 0.15 * S(c.t * 8); },
  shrug: (p, c) => { breathe(p, c); p.hlx = 0.45; p.hly = -0.42; p.hlz = 0.3; p.hrx = -0.45; p.hry = -0.42; p.hrz = 0.3; p.wlr = -1.4; p.wrr = 1.4; p.elx = 0.3; p.ely = -1; p.erx = -0.3; p.ery = -1; p.cl = p.cr2 = 0.2; p.nr = 0.16; p.brow = 0.8; p.sad = 0.35; },
  stare: (p, c) => { p.np = 0.16; p.cp = 0.05; p.brow = -1; p.hlx = 0.13; p.hrx = -0.13; p.cl = p.cr2 = 0.9; void c; },
  joke: (p, c) => { p.cp = 0.3 + 0.12 * S(c.t * 14); p.np = -0.15 + 0.1 * S(c.t * 14); p.smile = 1; p.open = 0.7; p.hrx = 0.1; p.hry = -0.55; p.hrz = 0.25; p.hlx = 0.2; p.hly = -0.75; p.hlz = 0.35; p.hy = -0.05; },
  point: (p, c) => { breathe(p, c); p.hrx = 0.06; p.hry = -0.02; p.hrz = 0.97; p.cr2 = 0.75; p.brow = -0.7; p.open = 0.3 * Math.max(0, S(c.t * 10)); },
  cheat: (p, c) => { POSES.study(p, c); p.blink = 0; p.np = 0.05; p.cp = 0.1; p.hy = -0.34; p.ny = 0.3 * S(c.t * 2.2); p.nr = 0.12; p.brow = 0.6; },
  bat: (p, c) => { breathe(p, c); p.cp = 0.3; p.hy = -0.06; p.hlx = -0.1; p.hly = -0.72; p.hlz = 0.42; p.hrx = 0.12; p.hry = -0.72; p.hrz = 0.42; p.cl = p.cr2 = 0.9; p.flx = 0.06; p.frx = -0.06; },
  swing: (p, c) => { const k = Math.min(1, c.a * 4); breathe(p, c); p.cp = 0.2 - 0.25 * k; p.cy = 0.6 * k; p.hlx = -0.1 + 0.3 * k; p.hly = -0.7 + 0.8 * k; p.hlz = 0.5 + 0.2 * k; p.hrx = 0.1 + 0.4 * k; p.hry = -0.7 + 0.8 * k; p.hrz = 0.5 + 0.2 * k; p.cl = p.cr2 = 0.9; p.flz = 0.15; p.frz = -0.1; p.smile = k; },
  carry: (p, c) => { gait(p, c, false); p.hlx = -0.06; p.hly = -0.34; p.hlz = 0.55; p.hrx = 0.06; p.hry = -0.34; p.hrz = 0.55; p.wlr = -0.4; p.wrr = 0.4; },
  tea: (p, c) => { const t = c.t * 1.2 + c.seed; breathe(p, c); p.cp = 0.22; p.np = 0.25; const u = 0.5 + 0.5 * S(t); p.hrx = 0.05; p.hry = -0.35 + 0.5 * u; p.hrz = 0.55; p.erx = -1; p.ery = 0.1; p.hlx = -0.04; p.hly = -0.5; p.hlz = 0.55; p.cr2 = 1; p.cl = 0.9; },
  slouch: (p, c) => { breathe(p, c); p.hz = -0.03; p.hp = -0.06; p.cp = 0.12; p.hlx = -0.1; p.hly = -0.4; p.hlz = 0.28; p.hrx = 0.1; p.hry = -0.44; p.hrz = 0.3; p.cl = p.cr2 = 1; p.frx = 0.06; p.fry = 0.0; p.frz = 0.1; },
  sneak: (p, c) => { gait(p, c, false); p.hy -= 0.22; p.cp = 0.45; p.np = -0.3; p.hlx = 0.05; p.hly = -0.45; p.hlz = 0.5; p.hrx = -0.05; p.hry = -0.42; p.hrz = 0.5; p.cl = p.cr2 = 0.7; },
  flirt: (p, c) => { breathe(p, c); const t = c.t + c.seed; p.hx = 0.03; p.hr = -0.05; p.nr = 0.12 + 0.05 * S(t * 0.8); p.smile = 0.8; headHand(p, 'l', 0.12, 0.02, -0.04); p.ny = 0.2 * S(t * 0.6); p.hrx = -0.02; p.hry = -0.62; p.hrz = 0.25; },
  sleep: (p, c) => { p.hy = -0.8; p.hp = -1.5; p.np = 0.1; p.blink = 1; p.flz = 0.1; p.open = 0.25 + 0.2 * S(c.t * 1.4); },
  kick: (p, c) => { const u = c.a; const k = ss(0.15, 0.45, u) * (1 - ss(0.6, 1, u)); p.hp = -0.25 * k; p.frz = -0.25 * (1 - k) * ss(0, 0.15, u) + 0.75 * k; p.fry = 0.62 * k; p.frp = -0.6 * k; p.hlx = 0.4; p.hly = -0.3; p.hrx = -0.5; p.hry = -0.4; p.hrz = -0.3; p.brow = -1; },
};
/** Hand to the mouth, two fingers holding the cigarette. */
function drag(p: Pose, m: number) { const q = { ...p }; headHand(q, 'r', -0.015, -0.075, 0.175); q.erx = -1; q.ery = -0.7; q.erz = 0; q.cr2 = 0.3; q.pucker = 0.7; q.wrr = 0.7; for (const k of ['hrx', 'hry', 'hrz', 'erx', 'ery', 'erz', 'pucker', 'wrr'] as const) p[k] += (q[k] - p[k]) * m; p.np += 0.06 * m; }
/** Marker values above 5 mean "relative to the head", decoded by the rig. */
function headHand(p: Pose, s: 'l' | 'r', x: number, y: number, z: number) { const sh = s === 'l' ? 0.17 : -0.17; const k = 0.56; if (s === 'l') { p.hlx = (x - sh) / k; p.hly = (y + 0.25) / k; p.hlz = (z + 0.05) / k; p.elx = 1; p.ely = -0.6; p.elz = 0.1; } else { p.hrx = (x - sh) / k; p.hry = (y + 0.25) / k; p.hrz = (z + 0.05) / k; p.erx = -1; p.ery = -0.6; p.erz = 0.1; } }

function gait(p: Pose, c: Ctx, run: boolean) {
  const v = c.speed, st = run ? 0.36 : 0.62, S0 = stride(v, run), ph = c.phase; const leg = (o: number) => { const q = (ph + o) % 1; if (q < st) { const u = q / st; return [S0 * (0.5 - u), 0.0, run ? -0.1 + 0.8 * ss(0.6, 1, u) : -0.28 * (1 - ss(0, 0.18, u)) + 0.65 * ss(0.66, 1, u), 0.055 * ss(0.66, 1, u)]; } const u = (q - st) / (1 - st), e = u * u * (3 - 2 * u); return [S0 * (-0.5 + e), (run ? 0.30 * Math.min(1, v / 5) : 0.09) * S(PI * Math.pow(u, 0.8)), (run ? 1.1 : 0.75) * (1 - ss(0.1, 0.65, u)) - 0.3 * ss(0.65, 1, u), 0.055 * (1 - ss(0, 0.4, u))]; };
  const l = leg(0), r = leg(0.5), k = Math.min(1, v / 1.2); p.flz = l[0]; p.fly = l[1] + l[3]; p.flp = l[2]; p.frz = r[0]; p.fry = r[1] + r[3]; p.frp = r[2]; p.flx = 0.0; p.frx = 0.0; p.fly2 = 0.1; p.fry2 = -0.1;
  const w = ph * 2 * PI; p.hy = run ? -0.05 - 0.035 * Math.cos(w * 2 + 0.6) : -0.022 - 0.018 * Math.cos(w * 2) * k; p.hx = 0.022 * S(w + 0.5) * k; p.hyaw = -0.12 * Math.cos(w) * k; p.hr = 0.045 * S(w) * k; p.cy = 0.26 * Math.cos(w) * k; p.cr = -0.05 * S(w); p.cp = run ? 0.2 : 0.05 + 0.02 * S(w * 2); p.hz = run ? 0.02 : 0; p.np = run ? -0.12 : -0.02;
  const sw = Math.cos(w); if (run) { p.hlx = 0.02; p.hly = -0.52 - 0.12 * sw; p.hlz = 0.14 - 0.42 * sw; p.hrx = -0.02; p.hry = -0.52 + 0.12 * sw; p.hrz = 0.14 + 0.42 * sw; p.elx = 0.4; p.erx = -0.4; p.cl = p.cr2 = 1; } else { const A = 0.34 * k; p.hlx = 0.16; p.hlz = 0.1 - A * sw; p.hly = -0.95 + 0.05 * Math.abs(sw); p.hrx = -0.16; p.hrz = 0.1 + A * sw; p.hry = -0.95 + 0.05 * Math.abs(sw); }
  p.cr += c.turn * 0.12 * (run ? 1.4 : 0.6);
}
export const stride = (v: number, run: boolean) => (run ? 0.55 + 0.17 * v : 0.32 + 0.27 * Math.min(v, 2.2));
export const cadence = (v: number, run: boolean) => (v < 0.05 ? 0 : v * (run ? 0.36 : 0.62) / stride(v, run));
