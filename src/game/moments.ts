import type { Game } from './game';
import { CLIPS } from './meme';

/** A thing that happens in the game and makes Arpit say something. `ids` are the memes that suit it, `gap` the seconds before the same thing may set one off again. */
type M = { ids: string[]; gap: number; /** how often it happens at all, 1 is always */ odds?: number; /** seconds to wait first, so that the thing itself is seen */ late?: number; /** may come soon after another meme */ hot?: boolean; /** also while a shop or a talk is open */ now?: boolean };
const LIST = {
  // on the road
  crash: { ids: ['kaise', 'fans', 'kami', 'maaf'], gap: 9, late: 0.9, hot: true }, bump: { ids: ['maaf', 'kaise', 'chup'], gap: 14, late: 0.5, hot: true }, ram: { ids: ['maaf', 'kaise', 'gussa', 'jhut'], gap: 18, late: 0.5 }, hitcar: { ids: ['gussa', 'kaise', 'kya'], gap: 25, late: 0.3 }, dog: { ids: ['fans', 'maaf', 'kya'], gap: 20, hot: true }, snatch: { ids: ['chahiye', 'sahi', 'chup'], gap: 20, late: 0.8 }, take: { ids: ['chahiye', 'sahi'], gap: 70, odds: 0.5, late: 0.8 }, fast: { ids: ['kya', 'joke', 'bada'], gap: 80 },
  // breaking things
  wild: { ids: ['kya', 'gussa', 'joke'], gap: 35, late: 0.4 }, combo: { ids: ['gussa', 'joke', 'bada'], gap: 25 }, boom: { ids: ['kya', 'joke', 'kaise', 'haww'], gap: 30, odds: 0.6, late: 0.8 }, mode: { ids: ['gussa', 'chahiye', 'kya'], gap: 10, late: 0.6, hot: true }, rank: { ids: ['bada', 'joke', 'sahi'], gap: 15, late: 0.5, hot: true },
  // police
  cops: { ids: ['fans', 'kya', 'bolu'], gap: 15, late: 0.7, hot: true }, more: { ids: ['kya', 'fans', 'gussa'], gap: 14, late: 0.5 }, copfall: { ids: ['joke', 'kaise', 'bada'], gap: 10, late: 0.9, hot: true }, caught: { ids: ['bolu', 'kaise', 'fans', 'kami'], gap: 10, late: 0.2, hot: true }, lost: { ids: ['bada', 'joke', 'sahi'], gap: 10, late: 0.6, hot: true }, puff: { ids: ['joke', 'uth', 'jhut'], gap: 30, late: 0.8 }, busted: { ids: ['maaf', 'kami'], gap: 5, late: 0.2, hot: true, now: true },
  // fights
  fight: { ids: ['gussa', 'kya', 'chup'], gap: 25, late: 0.6 }, won: { ids: ['bada', 'joke', 'sahi'], gap: 15, late: 0.7, hot: true }, beaten: { ids: ['kami', 'maaf', 'kaise'], gap: 10, late: 0.9, hot: true }, slapped: { ids: ['haww', 'maaf', 'kami'], gap: 15, late: 0.5, hot: true },
  // Ira
  meet: { ids: ['chahiye', 'haww', 'bolu'], gap: 30, late: 0.5, hot: true }, board: { ids: ['group', 'sahi', 'joke'], gap: 40, late: 2.4 }, hug: { ids: ['bada', 'sahi', 'chahiye'], gap: 25, late: 0.3 }, left: { ids: ['kami', 'kaise'], gap: 30, late: 0.4, hot: true },
  // shops, places and the story
  eat: { ids: ['chahiye', 'joke', 'sahi'], gap: 12, late: 0.2, now: true }, buy: { ids: ['sahi', 'bada', 'chahiye'], gap: 25, late: 0.2, now: true }, cash: { ids: ['maaf', 'chahiye', 'joke'], gap: 20, late: 0.5 }, place: { ids: ['kya', 'chahiye', 'joke', 'haww'], gap: 15, late: 1.2 }, room: { ids: ['bolu', 'chup', 'stare', 'kya'], gap: 40, late: 1.2, odds: 0.7 }, task: { ids: ['sahi', 'bada', 'joke'], gap: 10, late: 0.1 }, fail: { ids: ['kami', 'kaise', 'bolu', 'maaf', 'fans'], gap: 0, hot: true, now: true },
  // walking about
  tired: { ids: ['uth', 'kami'], gap: 120 }, breath: { ids: ['kaise', 'maaf'], gap: 150 }, morning: { ids: ['uth'], gap: 60 }, idle: { ids: ['uth', 'stare', 'bolu', 'chup'], gap: 55 }, crowd: { ids: ['group', 'kya', 'chup'], gap: 110 }, stroll: { ids: ['bolu', 'joke', 'sahi', 'gussa', 'jhut', 'kya', 'group', 'stare', 'chahiye', 'fans'], gap: 0 },
} satisfies Record<string, M>;
export type Moment = keyof typeof LIST;
export const MOMENTS: Record<Moment, M> = LIST;

/** Brings Arpit's clips up by themselves all through the game: at things that happen, and now and then on a quiet walk. */
export class Moments {
  /** when each meme was last seen, so that the same one does not come twice in a row */ private seen: Record<string, number> = {};
  private done: Partial<Record<Moment, number>> = {}; private wait: { k: Moment; at: number } | null = null; /** when the last meme is over */ private end = -99;
  private still = 0; private quick = 0; private walk = 45; private look = 0; private hour = 12;
  constructor(private g: Game) {}
  /** Every meme passes here, also those of the story and the menu. */
  saw(id: string) { this.seen[id] = this.g.e.time; this.end = this.g.e.time + (CLIPS[id]?.s ?? 1.9); this.walk = Math.max(this.walk, 40 + Math.random() * 35); }
  /** Something has happened. */
  on(k: Moment) {
    const t = this.g.e.time, m = MOMENTS[k]; if (t < (this.done[k] ?? -99) + m.gap || (m.odds !== undefined && Math.random() > m.odds)) return; if (this.wait && MOMENTS[this.wait.k].hot && !m.hot) return; this.wait = { k, at: t + (m.late ?? 0) };
  }
  clear() { this.wait = null; }
  private play(k: Moment) {
    const { g } = this, m = MOMENTS[k], id = [...m.ids].sort((a, b) => (this.seen[a] ?? -1e9) - (this.seen[b] ?? -1e9) || Math.random() - 0.5)[0]; this.done[k] = g.e.time; void g.meme(id, false, true);
  }
  update(dt: number) {
    const { g } = this, t = g.e.time, w = this.wait;
    if (w && t >= w.at) {
      const m = MOMENTS[w.k], free = t > this.end + (m.hot ? 1.2 : 7), open = m.now || (!g.busy && !g.ui.modal), quiet = g.noMeme && !g.arms.on && !g.tabahi;
      if (free && open && !quiet && !g.ui.$.meme.childElementCount) { this.wait = null; this.play(w.k); } else if (quiet || t > w.at + 3) this.wait = null;
    }
    if ((this.look -= dt) > 0) return; const d = 0.5; this.look = d; const P = g.P, s = g.s; if (!g.free || g.busy || g.ui.modal || P.frozen || P.ch.rag || !g.started) { this.still = this.quick = 0; this.hour = s.hour; return; }
    // the quiet stretches, only outside of the tasks
    if (this.hour < 6 && s.hour >= 6 && s.hour < 7) this.on('morning'); this.hour = s.hour; if (g.cops.length || g.fight.foes.length || g.arms.on) { this.still = this.quick = 0; return; }
    this.still = P.speed < 0.2 && !P.veh ? this.still + d : 0; if (this.still > 22) { this.still = 0; this.on('idle'); } this.quick = P.veh && P.speed > 17 ? this.quick + d : 0; if (this.quick > 3) { this.quick = 0; this.on('fast'); }
    if (s.josh < 15) this.on('tired'); if (s.saans < 20) this.on('breath'); if (!P.veh && P.speed > 0.5 && g.people.crowd.filter((n) => n.ch.obj.visible && n.pos.distanceTo(P.pos) < 6).length > 3) this.on('crowd');
    if (P.speed > 0.5 && (this.walk -= d) < 0) { this.walk = 45 + Math.random() * 30; this.on('stroll'); }
  }
}
