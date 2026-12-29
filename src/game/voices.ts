import * as THREE from 'three';
import type { Game } from './game';
import { SAY } from './say';

/** The real voices of the people on the street. The recordings are in public/snd/say, one file per line and speaker; say.ts lists them. */
type Who = { pos: THREE.Vector3; model?: string };
/** Which speaker belongs to a body. */
const speaker = (n: Who) => { const m = n.model ?? ''; return m.startsWith('girl') ? 'f1' : m.startsWith('golu') ? 'm3' : m.startsWith('stud1') ? 'm1' : m.startsWith('stud2') ? 'm2' : ''; };
/** Emojis are for the bubble only. */
const key = (t: string) => t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();
export class Voices {
  /** The speaker for a line: the person's own, or another one of the same sex. */
  private who(n: Who, t: string) { const s = SAY[key(t)]?.slice(1) ?? [], w = speaker(n); return !w || s.includes(w) ? w || s[0] : w === 'f1' ? undefined : s.find((q) => q[0] === 'm'); }
  private last = ''; private n = 0; private v = new THREE.Vector3();
  /** Once the game runs, the recordings are fetched quietly in the background, so that a shout is never late. */
  constructor(private g: Game) { const t = setInterval(() => { if (!g.started || !g.a.c) return; clearInterval(t); void g.a.warm(Object.values(SAY).flatMap(([id, ...v]) => v.map((q) => `${id}_${q}`))); }, 3000); }
  /** One of the lines that suits who says it, and not the one that was just heard. With the beep on, one without swearing if there is any. */
  choose(n: Who, list: string[]) {
    const only = (l: string[], f: (t: string) => boolean) => { const q = l.filter(f); return q.length ? q : l; };
    let l = this.g.set.clean ? only(list, (t) => !t.includes('{')) : list; l = only(l, (t) => !!this.who(n, t)); l = only(l, (t) => t !== this.last); return (this.last = l[Math.floor(Math.random() * l.length)]);
  }
  /** Says it out loud from where the person stands. Quiet and dull from far away. */
  say(n: Who, t: string) {
    const { g } = this, s = SAY[key(t)]; if (!s || this.n > 2 || (g.set.clean && t.includes('{'))) return; const v = this.who(n, t); if (!v) return;
    const d = n.pos.distanceTo(g.P.pos); if (d > 45) return; const p = this.v.copy(n.pos).applyMatrix4(g.e.cam.matrixWorldInverse), meme = g.ui.$.meme.childElementCount ? 0.45 : 1;
    this.n++; void g.a.say(`${s[0]}_${v}`, meme / (1 + (d / 7) ** 2), d, Math.max(-0.7, Math.min(0.7, (p.x / Math.max(3, Math.hypot(p.x, p.z))) * 0.9)), v[0] === 'm' ? 0.96 + Math.random() * 0.08 : 1).then(() => this.n--);
  }
}
