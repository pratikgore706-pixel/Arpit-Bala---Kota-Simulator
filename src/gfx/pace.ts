import type { Engine, Quality } from './engine';
import { G } from './shared';

/** From the best look to the fastest one: quality step and share of the normal resolution. */
const STEPS: [Quality, number][] = [['high', 1], ['high', 0.8], ['medium', 1], ['medium', 0.8], ['low', 1], ['low', 0.8], ['lite', 0.95], ['lite', 0.75], ['lite', 0.6], ['lite', 0.48]];
/** What the processor has to do for a picture, compared to the best quality. Fewer pixels change nothing about it. */
const WORK: Record<Quality, number> = { high: 1, medium: 1, low: 0.76, lite: 0.53 };
/** Cheap phones and old laptops. They start with the lightest picture: to try a better one first would cost their owner half a minute at ten frames a second. */
const WEAK = /mali-(4\d\d|t\d|g31|g5[127]|g7[12])|adreno \(tm\) ([345]\d\d|61\d)|powervr|\bimg\b|videocore|intel.* hd graphics|uhd graphics 6(0[05]|10)|radeon\(tm\) r[2-5] |vega 3\b/i;
const SLOW = 23.5, SMOOTH = 17.6, /** 30 pictures a second, with a little room: what the lightest quality has to reach */ EVEN = 36, KEY = 'kota-pace', DAY = 864e5;
type Saved = { step: number; bad: number; at: number; gpu: string };

/** Watches the real time between frames. On Auto it moves to a lighter picture when the game runs slowly, and remembers what fitted this computer. */
export class Pace {
  step = 0; fps = 0; low = 0; cpu = 0; gpu = ''; soft = false; auto = true; capped = false; /** the player asked for 30 frames */ held = false; /** this computer manages 30 pictures a second but not 60, so it gets an even 30 instead of a jerky 40 */ steady = false; private flat = 0; /** the last step down only took pixels away: from where, and how it was there */ private trial: { step: number; ms: number; cpu: number } | null = null; /** that was in vain: how many more measurements until it is tried again, and how many the next time */ private stuck = 0; private pause = 80;
  /** would start on the lightest quality */ get lite() { return STEPS[this.step][0] === 'lite'; }
  private bad = -1; private top = 0; private ms: number[] = []; private own: number[] = []; /** the rest of the map was still being built the last time */ private early = false; private wait = 0; private good = 0; /** smooth seconds needed before a step that was too slow gets another chance */ private retry = 100; private second = false; private was: { step: number; ms: number }[] = []; private last: number[] = []; private box?: HTMLElement; private boxT = 0;
  constructor(private e: Engine) {
    const gl = e.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); const raw = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), part = raw.replace(/^ANGLE \((.*)\)$/, '$1').split(', ');
    this.gpu = (part[1] ?? part[0]).replace(/\(0x[0-9A-Fa-f]+\)/, '').replace(/ ?(Direct3D|OpenGL|D3D).*$/, '').trim(); this.soft = /swiftshader|basic render|llvmpipe|software/i.test(raw);
  }
  /** First guess before anything has been measured: what fitted last time, or a careful start on built-in graphics. */
  start(touch: boolean) {
    this.top = touch ? 2 : 0; let s: Saved | null = null; try { s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* start fresh */ }
    if (s && s.gpu === this.gpu) { this.step = Math.min(s.step, STEPS.length - 1); if (Date.now() - s.at < DAY) this.bad = s.bad; } else this.step = this.soft ? 7 : WEAK.test(this.gpu) || (navigator as { deviceMemory?: number }).deviceMemory! <= 2 ? 6 : touch || /intel.*uhd graphics(?! 7[37]0)|mali/i.test(this.gpu) ? 4 : /intel(?!.*arc)|adreno|radeon\(tm\) graphics|geforce (gt |mx1|[2-9]\d0m)/i.test(this.gpu) ? 2 : 0;
    this.step = Math.max(this.top, Math.min(STEPS.length - 1, this.step)); if (this.step > 3) G.small = true;
  }
  /** The player pressed Auto again: forget the past and measure from the top. */
  again() { this.bad = -1; this.step = this.soft ? 7 : this.top; this.capped = this.steady = false; this.stuck = 0; this.pause = 80; this.trial = null; this.was = []; this.clear(); }
  use(q: Quality | 'auto') { this.auto = q === 'auto'; const [a, b] = this.auto ? STEPS[this.step] : [q as Quality, 1]; if (this.e.want !== a || this.e.dprScale !== b || !this.e.sized) { const first = !this.e.sized; this.e.dprScale = b; this.e.setQuality(a); this.clear(); if (first) this.wait = 150; } }
  private clear() { this.ms = []; this.own = []; this.good = 0; this.wait = 45; }
  private go(step: number) { this.step = Math.max(this.top, Math.min(STEPS.length - 1, step)); this.use('auto'); try { localStorage.setItem(KEY, JSON.stringify({ step: this.step, bad: this.bad, at: Date.now(), gpu: this.gpu } satisfies Saved)); } catch { /* private window */ } }
  /** Call once per shown frame. `ms` is the real time since the last one, `rest` how much of it went into building the rest of the map, and `cpu` what the game itself took for this frame. Returns true when the picture changed. */
  frame(ms: number, cpu: number, rest = 0, building = false) {
    if (ms > 1000) return false; this.cpu += (cpu - this.cpu) * 0.05; this.last.push(ms); if (this.last.length > 120) this.last.shift();
    if (this.early !== building) { this.early = building; if (!building) this.clear(); } if (!this.auto || this.capped) return false; if (this.wait > 0) { this.wait -= ms > 66 ? 6 : ms > 33 ? 3 : 1; return false; } // the first frames after a change are always uneven
    this.ms.push(ms - rest); this.own.push(cpu); const sum = this.ms.reduce((a, b) => a + b, 0); if (this.ms.length < 8 || (this.ms.length < 60 && sum < (building ? 2500 : 1500))) return false;
    const usual = (l: number[]) => { const s = l.sort((a, b) => a - b), n = Math.ceil(s.length * 0.92); return s.slice(0, n).reduce((a, b) => a + b, 0) / n; }, mean = usual(this.ms), mid = this.ms[this.ms.length >> 1], own = usual(this.own); this.ms = []; this.own = [];
    const t = building ? mid : Math.max(mid, mean), q = STEPS[this.step][0], even = this.held || this.steady, limit = even || q === 'lite' ? EVEN : SLOW, /** the processor is what takes so long, so fewer pixels would change nothing */ busy = this.cpu > t * 0.8, was = this.trial;
    if (building && (q === 'lite' || t < 60)) return false; // everything takes longer until all is built, so before that only a computer that is far too slow gets a lighter picture
    this.trial = null; if (this.stuck > 0) this.stuck--;
    if (was) {
      // fewer pixels have helped if a picture takes less time while the processor works as much as before. If its work has changed, the player is somewhere else now, and the two times say nothing about pixels
      const load = this.cpu / was.cpu, same = load > 0.88 && load < 1.12; if (!same || t > was.ms * 0.93 || load * was.ms < t * 1.08) { if (same) { this.stuck = this.pause; this.pause *= 3; } else this.stuck = 12; this.go(was.step); return true; }
    }
    if (q === 'lite' && !even && t > 27 && t <= limit) { if (++this.flat > 3) this.steady = true; } else this.flat = 0;
    if (t > limit && this.step < STEPS.length - 1 && !(q === 'lite' && (this.stuck > 0 || busy))) {
      // a screen or battery saver that holds the game at 30 looks slow but gains nothing from a plainer picture
      this.was.push({ step: this.step, ms: t }); const f = this.was[0]; if (this.was.length > 4 && t > f.ms * 0.93 && Math.abs(t - 33.3) < 1.5) { this.capped = true; this.bad = -1; this.go(f.step); return true; }
      let n = t > 90 ? 4 : t > 50 ? 3 : t > 33.9 ? 2 : 1; if (q === 'lite') { n = t > 60 ? 2 : 1; this.trial = { step: this.step, ms: t, cpu: this.cpu }; } else {
        // if the processor is what takes so long, then down to the first quality that leaves it little enough to do. The browser needs some of it too
        const slow = own > t * 0.6, need = own * (building ? 0.7 : 1.15), left = (i: number) => WORK[STEPS[i][0]] / WORK[q]; if (slow || need > limit) { let k = this.step + 1; while (STEPS[k][0] !== 'lite' && (left(k) === 1 || need * left(k) > limit)) k++; n = slow ? k - this.step : Math.max(n, k - this.step); }
      }
      if (this.second) { this.second = false; this.retry *= 3; } this.bad = Math.max(this.bad, this.step); this.go(this.step + n); return true;
    }
    if (t < SMOOTH) { if (++this.good > (this.step - 1 > this.bad ? 25 : this.retry) && this.step > this.top && /* the processor has time left for it */ (own * WORK[STEPS[this.step - 1][0]]) / WORK[q] < SMOOTH) { if (this.step - 1 <= this.bad) { this.bad = this.step - 2; this.second = true; } this.go(this.step - 1); return true; } } else this.good = 0;
    if (t < limit) this.was = []; return false;
  }
  /** The small frame rate line in the corner, made to be read from a screenshot. */
  show(on: boolean) { if (!on) { this.box?.remove(); this.box = undefined; return; } if (!this.box) { this.box = document.createElement('div'); this.box.id = 'fps'; document.body.append(this.box); this.boxT = 0; } }
  paint(now: number) {
    if (!this.box || now - this.boxT < 500 || !this.last.length) return; this.boxT = now; const s = [...this.last].sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length; this.fps = 1000 / mean; this.low = 1000 / s[Math.floor(s.length * 0.95)]; const e = this.e, i = e.r.info.render, c = e.r.domElement;
    this.box.classList.toggle('slow', this.fps < 40); this.box.textContent = `${this.fps.toFixed(0)} FPS · kam se kam ${this.low.toFixed(0)}\n${this.auto ? 'Auto: ' : ''}${{ lite: 'Sabse halka', low: 'Low', medium: 'Med', high: 'High' }[e.quality]} ${Math.round(e.dprScale * 100)}% · ${c.width}×${c.height}${this.capped || this.steady ? ' · 30 par lock' : ''}\nCPU ${this.cpu.toFixed(1)} ms · ${i.calls} draws · ${(i.triangles / 1e6).toFixed(2)}M tri\n${this.gpu}`;
  }
}
