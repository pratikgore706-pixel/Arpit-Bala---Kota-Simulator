import type { Engine, Quality } from './engine';
import { G } from './shared';

/** From the best look to the fastest one: quality step and share of the normal resolution. */
const STEPS: [Quality, number][] = [['high', 1], ['high', 0.8], ['medium', 1], ['medium', 0.8], ['low', 1], ['low', 0.8], ['lite', 0.95], ['lite', 0.75], ['lite', 0.6], ['lite', 0.48]];
/** What the processor has to do for a picture, compared to the best quality, measured on rides. Fewer pixels change nothing about it. */
const WORK: Record<Quality, number> = { high: 1, medium: 0.85, low: 0.58, lite: 0.5 };
/** Cheap phones and old laptops. They start with the lightest picture: to try a better one first would cost their owner half a minute at ten frames a second. */
const WEAK = /mali-(4\d\d|t\d|g31|g5[127]|g7[12])|adreno \(tm\) ([345]\d\d|61\d)|powervr|\bimg\b|videocore|intel.* hd graphics|uhd graphics 6(0[05]|10)|radeon\(tm\) r[2-5] |vega 3\b/i;
const SLOW = 22, SMOOTH = 17.6, /** the last step before the lightest quality may take the graphics card a little longer, because what comes next has even more pixels */ LAST = 27, /** 30 pictures a second, with a little room: what the lightest quality has to reach */ EVEN = 36, /** how long the processor may need for a picture in the quality that is chosen on the way down, and on the way back up */ FIT = 21, ROOM = 18, KEY = 'kota-pace', DAY = 864e5;
type Saved = { step: number; bad: number; at: number; gpu: string; from?: number; trips?: number };

/** Watches the real time between frames. On Auto it moves to a lighter picture when the game runs slowly, and remembers what fitted this computer. */
export class Pace {
  step = 0; fps = 0; low = 0; cpu = 0; gpu = ''; soft = false; auto = true; capped = false; /** the player asked for 30 frames */ held = false; /** this computer manages 30 pictures a second but not 60, so it gets an even 30 instead of a jerky 40 */ steady = false; private flat = 0; /** the last step down only took pixels away: from where, and how it was there */ private trial: { step: number; ms: number; cpu: number } | null = null; /** that was in vain: how many more measurements until it is tried again, and how many the next time */ private stuck = 0; private pause = 80;
  /** how much too slow it has been lately, and how many measurements in a row were fine in this quality: what has run well for a minute is not given up for a few slow seconds */ private debt = 0; private calm = 0; /** the step that was too much for the processor (-1: none), whether it has gone back up since, and how much longer every further way back takes */ private from = -1; private back = false; private trips = 1; /** what the processor needs in this quality: a running average, and the last smooth measurements in a row */ private load = 0; private past: number[] = []; /** what the processor needed when the even 30 began, and since when it needs far less */ private lock = 0; private free = 0;
  /** would start on the lightest quality */ get lite() { return STEPS[this.step][0] === 'lite'; }
  private bad = -1; private top = 0; private ms: number[] = []; private own: number[] = []; /** the rest of the map was still being built the last time */ private early = false; private wait = 0; private good = 0; /** smooth seconds needed before a step that was too slow gets another chance */ private retry = 200; private second = false; private was: { step: number; ms: number }[] = []; private last: number[] = []; private box?: HTMLElement; private boxT = 0;
  constructor(private e: Engine) {
    const gl = e.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); const raw = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), part = raw.replace(/^ANGLE \((.*)\)$/, '$1').split(', ');
    this.gpu = (part[1] ?? part[0]).replace(/\(0x[0-9A-Fa-f]+\)/, '').replace(/ ?(Direct3D|OpenGL|D3D).*$/, '').trim(); this.soft = /swiftshader|basic render|llvmpipe|software/i.test(raw);
  }
  /** First guess before anything has been measured: what fitted last time, or a careful start on built-in graphics. */
  start(touch: boolean) {
    this.top = touch ? 2 : 0; let s: Saved | null = null; try { s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* start fresh */ }
    if (s && s.gpu === this.gpu) { this.step = Math.min(s.step, STEPS.length - 1); this.from = s.from ?? -1; if (Date.now() - s.at < DAY) { this.bad = s.bad; this.trips = s.trips ?? 1; } } else this.step = this.soft ? 7 : WEAK.test(this.gpu) || (navigator as { deviceMemory?: number }).deviceMemory! <= 2 ? 6 : touch || /intel.*uhd graphics(?! 7[37]0)|mali/i.test(this.gpu) ? 4 : /intel(?!.*arc)|adreno|radeon\(tm\) graphics|geforce (gt |mx1|[2-9]\d0m)/i.test(this.gpu) ? 2 : 0;
    this.step = Math.max(this.top, Math.min(STEPS.length - 1, this.step)); if (this.step > 3) G.small = true;
  }
  /** The player pressed Auto again: forget the past and measure from the top. */
  again() { this.bad = -1; this.step = this.soft ? 7 : this.top; this.capped = this.steady = false; this.stuck = 0; this.pause = 80; this.trial = null; this.was = []; this.from = -1; this.back = false; this.trips = 1; this.clear(); }
  use(q: Quality | 'auto') { this.auto = q === 'auto'; const [a, b] = this.auto ? STEPS[this.step] : [q as Quality, 1]; if (this.e.want !== a || this.e.dprScale !== b || !this.e.sized) { const first = !this.e.sized; this.e.dprScale = b; this.e.setQuality(a); this.clear(); if (first) this.wait = 150; } }
  private clear() { this.ms = []; this.own = []; this.past = []; this.good = this.load = this.debt = this.calm = this.free = 0; this.wait = 45; }
  private go(step: number) { this.step = Math.max(this.top, Math.min(STEPS.length - 1, step)); this.use('auto'); try { localStorage.setItem(KEY, JSON.stringify({ step: this.step, bad: this.bad, at: Date.now(), gpu: this.gpu, from: this.from, trips: this.trips } satisfies Saved)); } catch { /* private window */ } }
  /** Call once per shown frame. `ms` is the real time since the last one, `rest` how much of it went into building the rest of the map, and `cpu` what the game itself took for this frame. Returns true when the picture changed. */
  frame(ms: number, cpu: number, rest = 0, building = false) {
    if (ms > 1000) return false; this.cpu += (cpu - this.cpu) * 0.05; this.last.push(ms); if (this.last.length > 120) this.last.shift();
    if (this.early !== building) { this.early = building; if (!building) this.clear(); } if (!this.auto || this.capped) return false; if (this.wait > 0) { this.wait -= ms > 66 ? 6 : ms > 33 ? 3 : 1; return false; } // the first frames after a change are always uneven
    this.ms.push(ms - rest); this.own.push(cpu); const sum = this.ms.reduce((a, b) => a + b, 0); if (this.ms.length < 8 || (this.ms.length < 60 && sum < (building ? 2500 : 1500))) return false;
    const usual = (l: number[]) => { const s = l.sort((a, b) => a - b), n = Math.ceil(s.length * 0.92); return s.slice(0, n).reduce((a, b) => a + b, 0) / n; }, mean = usual(this.ms), mid = this.ms[this.ms.length >> 1], /** until all is built everything takes about half as long again */ own = usual(this.own) * (building ? 0.62 : 1); this.ms = []; this.own = [];
    const t = building ? Math.max(mid * 0.55, own * 1.1) : mean, q = STEPS[this.step][0], even = this.held || this.steady, was = this.trial;
    /** the processor is what takes so long, so fewer pixels would change nothing */ const slow = own > t * 0.6, busy = own > t * 0.72, limit = even || q === 'lite' ? EVEN : !slow && STEPS[this.step + 1][0] === 'lite' ? LAST : SLOW, late = t / limit - 1; if (building && q === 'lite') return false;
    this.debt = Math.min(4, Math.max(0, this.debt + (late > 0 ? late : late / 2))); if (late <= 0) this.calm = Math.min(60, this.calm + 1); this.load = this.load ? this.load + (own - this.load) * 0.4 : own;
    this.trial = null; if (this.stuck > 0) this.stuck--;
    if (was) {
      // fewer pixels have helped if a picture takes less time while the processor works as much as before. If its work has changed, the player is somewhere else now, and the two times say nothing about pixels
      const load = this.cpu / was.cpu, same = load > 0.88 && load < 1.12; if (!same || t > was.ms * 0.93 || load * was.ms < t * 1.08) { if (same) { this.stuck = this.pause; this.pause *= 3; } else this.stuck = 12; this.go(was.step); return true; }
    }
    if (q === 'lite' && !even) { this.flat = t > 27 && t <= limit ? this.flat + 1 : t < 24 ? Math.max(0, this.flat - 1) : this.flat; if (this.flat > 5) { this.steady = true; this.lock = this.load; this.flat = this.free = 0; } }
    if (this.steady) { if (own < this.lock * 0.65 && own < 14.5) { if (++this.free > 20) { this.steady = false; this.good = 0; this.past = []; } } else this.free = 0; } // it was only busy with something else then
    if (late > 0 && this.debt > (slow && q !== 'lite' ? 0.8 : 0.4) + (q === 'lite' ? 0 : this.calm / 20) && this.step < STEPS.length - 1 && !(q === 'lite' && (this.stuck > 0 || busy))) {
      // a screen or battery saver that holds the game at 30 looks slow but gains nothing from a plainer picture
      this.was.push({ step: this.step, ms: t }); const f = this.was[0]; if (this.was.length > 4 && t > f.ms * 0.93 && Math.abs(t - 33.3) < 1.5) { this.capped = true; this.bad = -1; this.go(f.step); return true; }
      const now = building ? mid : t; let n = now > 90 ? 4 : now > 50 ? 3 : now > 33.9 ? 2 : 1; if (q === 'lite') { n = t > 60 ? 2 : 1; this.trial = { step: this.step, ms: t, cpu: this.cpu }; } else {
        // if the processor is what takes so long, then down to the first quality that leaves it little enough to do. The browser needs some of it too
        const left = (i: number) => (this.load * 1.15 * WORK[STEPS[i][0]]) / WORK[q]; if (slow || left(this.step) > limit) { let k = this.step + 1; while (STEPS[k][0] !== 'lite' && (STEPS[k][0] === q || left(k) > FIT)) k++; n = slow ? k - this.step : Math.max(n, k - this.step); }
        if (slow) { if (this.back) this.trips *= 3; this.back = false; this.from = this.from < 0 ? this.step : Math.min(this.from, this.step); this.go(this.step + n); return true; }
      }
      if (this.second) { this.second = false; this.retry *= 3; } this.bad = Math.max(this.bad, this.step); this.go(this.step + n); return true;
    }
    if (t < SMOOTH && !building) {
      // back up only to what the processor manages even in the heaviest of the last smooth seconds
      this.good++; this.past.push(own); if (this.past.length > 60) this.past.shift(); const peak = Math.max(...this.past), load = (i: number) => (peak * 1.15 * WORK[STEPS[i][0]]) / WORK[q]; let to = this.step - 1, need = to > this.bad ? 25 : this.retry;
      // after a fall that came from the processor the card has shown what it can do, so it is one step straight back. The less room there is, the longer it has to have been smooth before, and every way back that was in vain makes the next one three times as long
      if (this.from >= 0) { let k = Math.max(this.from, this.bad + 1); while (k < this.step && load(k) > ROOM) k++; if (k < this.step) { to = k; need = this.trips * (15 + 10 * Math.max(0, load(k) - 8)); } }
      if (this.good > need && to >= this.top && load(to) <= ROOM) { if (to <= this.bad) { this.bad = to - 1; this.second = true; } if (this.from >= 0) { this.back = true; if (to <= this.from) this.from = -1; } this.go(to); return true; }
    } else { this.good = 0; this.past = []; }
    if (t < limit) this.was = []; return false;
  }
  /** The small frame rate line in the corner, made to be read from a screenshot. */
  show(on: boolean) { if (!on) { this.box?.remove(); this.box = undefined; return; } if (!this.box) { this.box = document.createElement('div'); this.box.id = 'fps'; document.body.append(this.box); this.boxT = 0; } }
  paint(now: number) {
    if (!this.box || now - this.boxT < 500 || !this.last.length) return; this.boxT = now; const s = [...this.last].sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length; this.fps = 1000 / mean; this.low = 1000 / s[Math.floor(s.length * 0.95)]; const e = this.e, i = e.r.info.render, c = e.r.domElement;
    this.box.classList.toggle('slow', this.fps < 40); this.box.textContent = `${this.fps.toFixed(0)} FPS · kam se kam ${this.low.toFixed(0)}\n${this.auto ? 'Auto: ' : ''}${{ lite: 'Sabse halka', low: 'Low', medium: 'Med', high: 'High' }[e.quality]} ${Math.round(e.dprScale * 100)}% · ${c.width}×${c.height}${this.capped || this.steady ? ' · 30 par lock' : ''}\nCPU ${this.cpu.toFixed(1)} ms · ${i.calls} draws · ${(i.triangles / 1e6).toFixed(2)}M tri\n${this.gpu}`;
  }
}
