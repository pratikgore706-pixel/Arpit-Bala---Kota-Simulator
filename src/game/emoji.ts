import * as THREE from 'three';
import { h } from '../ui/ui';
import type { Game } from './game';

/** The face that goes with a pose, shown beside the name while somebody talks. */
const FACE: Record<string, string[]> = { flirt: ['😘', '😍', '😉', '🥰'], joke: ['😂', '🤣'], angry: ['😡', '😤'], haww: ['😳', '😱'], maaf: ['🙏', '🥺'], stare: ['😐', '😑'], shrug: ['🤷'], dance: ['🥳', '💃'], study: ['🤓'], sleep: ['😴'], call: ['📞'] };
export const faceOf = (pose?: string) => { const l = pose && FACE[pose]; return l ? l[Math.floor(Math.random() * l.length)] : ''; };
/** How close the two are, as five hearts. */
export const hearts = (v: number) => { const n = Math.max(0, Math.min(5, Math.round(v / 20))); return '❤️'.repeat(n) + '🤍'.repeat(5 - n); };

/** Emojis that fly up from a point in the world. */
export class Emotes {
  private flip = 1;
  constructor(private g: Game) {}
  private one(p: THREE.Vector3, t: string, o: { side: number; size: number; life: number }) {
    const box = this.g.ui.$.emo; if (box.childElementCount > 26) return; const v = p.clone().project(this.g.e.cam); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
    const e = h('<i></i>'), R = Math.random, dx = (this.flip = -this.flip) * o.side * (0.55 + R() * 0.45); e.textContent = t; e.style.cssText = `left:calc(${((v.x + 1) / 2) * 100}% + ${dx.toFixed(1)}vmin);top:${((1 - v.y) / 2) * 100}%;font-size:${(o.size * (0.75 + R() * 0.5)).toFixed(1)}vmin;--x:${((R() - 0.5) * 9).toFixed(1)}vmin;--y:${(-16 - R() * 16).toFixed(1)}vmin;--r:${((R() - 0.5) * 50).toFixed(0)}deg;animation-duration:${o.life}s`;
    box.append(e); setTimeout(() => e.remove(), o.life * 1000);
  }
  /** `side` keeps them out of the middle, so that they do not cover the faces in a close shot. Sizes are in percent of the smaller screen edge. */
  burst(p: THREE.Vector3 | (() => THREE.Vector3), list: string[], n = 1, o: { side?: number; size?: number; life?: number; gap?: number } = {}) {
    for (let i = 0; i < n; i++) setTimeout(() => this.one(typeof p === 'function' ? p() : p, list[Math.floor(Math.random() * list.length)], { side: o.side ?? 3, size: o.size ?? 5.5, life: o.life ?? 1.7 }), i * (o.gap ?? 90));
  }
  /** One over somebody's head. */
  over(ch: { joint(n: string, v: THREE.Vector3): THREE.Vector3 }, list: string[], n = 1) { this.burst(() => ch.joint('head', new THREE.Vector3()).add(new THREE.Vector3(0, 0.32, 0)), list, n, { side: n > 1 ? 3 : 0.5, size: 5 }); }
}
