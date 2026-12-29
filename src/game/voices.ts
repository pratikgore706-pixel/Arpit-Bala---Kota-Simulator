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
  private last = ''; private n = 0; private v = new THREE.Vector3();
  constructor(private g: Game) {}
  /** One of the lines that suits who says it, and not the one that was just heard. With the beep on, one without swearing if there is any. */
  choose(n: Who, list: string[]) {
    const w = speaker(n), only = (l: string[], f: (t: string) => boolean) => { const q = l.filter(f); return q.length ? q : l; };
    let l = this.g.set.beep ? only(list, (t) => !t.includes('{')) : list; if (w) l = only(l, (t) => !!SAY[key(t)]?.includes(w, 1)); l = only(l, (t) => t !== this.last); return (this.last = l[Math.floor(Math.random() * l.length)]);
  }
  /** Says it out loud from where the person stands. Quiet and dull from far away. */
  say(n: Who, t: string) {
    const { g } = this, s = SAY[key(t)]; if (!s || this.n > 2 || (g.set.beep && t.includes('{'))) return; const w = speaker(n), v = w && s.includes(w, 1) ? w : w === 'f1' ? '' : s[1]; if (!v) return;
    const d = n.pos.distanceTo(g.P.pos); if (d > 45) return; const p = this.v.copy(n.pos).applyMatrix4(g.e.cam.matrixWorldInverse), meme = g.ui.$.meme.childElementCount ? 0.45 : 1;
    this.n++; void g.a.say(`${s[0]}_${v}`, meme / (1 + (d / 7) ** 2), d, Math.max(-0.7, Math.min(0.7, (p.x / Math.max(3, Math.hypot(p.x, p.z))) * 0.9)), v[0] === 'm' ? 0.96 + Math.random() * 0.08 : 1).then(() => this.n--);
  }
}
