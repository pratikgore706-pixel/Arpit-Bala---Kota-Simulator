import type { Engine, Quality } from './engine';
import { G } from './shared';

/** From the best look to the fastest one: quality step and share of the normal resolution. */
const STEPS: [Quality, number][] = [['high', 1], ['high', 0.8], ['medium', 1], ['medium', 0.8], ['low', 1], ['low', 0.8], ['lite', 0.95], ['lite', 0.75]];
const SLOW = 23.5, SMOOTH = 17.6, KEY = 'kota-pace', DAY = 864e5;
type Saved = { step: number; bad: number; at: number; gpu: string };

/** Watches the real time between frames. On Auto it moves to a lighter picture when the game runs slowly, and remembers what fitted this computer. */
export class Pace {
  step = 0; fps = 0; low = 0; cpu = 0; gpu = ''; soft = false; auto = true; capped = false; /** the player asked for 30 frames, so slow frames mean nothing */ held = false;
  private bad = -1; private top = 0; private ms: number[] = []; private wait = 0; private good = 0; /** smooth seconds needed before a step that was too slow gets another chance */ private retry = 100; private second = false; private was: { step: number; ms: number }[] = []; private last: number[] = []; private box?: HTMLElement; private boxT = 0;
  constructor(private e: Engine) {
    const gl = e.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); const raw = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), part = raw.replace(/^ANGLE \((.*)\)$/, '$1').split(', ');
    this.gpu = (part[1] ?? part[0]).replace(/\(0x[0-9A-Fa-f]+\)/, '').replace(/ ?(Direct3D|OpenGL|D3D).*$/, '').trim(); this.soft = /swiftshader|basic render|llvmpipe|software/i.test(raw);
  }
  /** First guess before anything has been measured: what fitted last time, or a careful start on built-in graphics. */
  start(touch: boolean) {
    this.top = touch ? 2 : 0; let s: Saved | null = null; try { s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* start fresh */ }
    if (s && s.gpu === this.gpu) { this.step = Math.min(s.step, STEPS.length - 1); if (Date.now() - s.at < DAY) this.bad = s.bad; } else this.step = touch ? 4 : this.soft ? STEPS.length - 1 : /intel.*(hd|uhd) graphics(?! 7[37]0)|mali-[gt]\d{2}\b|vega 3\b/i.test(this.gpu) ? 4 : /intel(?!.*arc)|mali|adreno|vega 3|radeon\(tm\) graphics/i.test(this.gpu) ? 2 : 0;
    this.step = Math.max(this.top, Math.min(STEPS.length - 1, this.step)); if (this.step > 3) G.small = true;
  }
  /** The player pressed Auto again: forget the past and measure from the top. */
  again() { this.bad = -1; this.step = this.soft ? STEPS.length - 1 : this.top; this.capped = false; this.was = []; this.clear(); }
  use(q: Quality | 'auto') { this.auto = q === 'auto'; const [a, b] = this.auto ? STEPS[this.step] : [q as Quality, 1]; if (this.e.quality !== a || this.e.dprScale !== b || !this.e.sized) { const first = !this.e.sized; this.e.dprScale = b; this.e.setQuality(a); this.clear(); if (first) this.wait = 150; } }
  private clear() { this.ms = []; this.good = 0; this.wait = 45; }
  private go(step: number) { this.step = Math.max(this.top, Math.min(STEPS.length - 1, step)); this.use('auto'); try { localStorage.setItem(KEY, JSON.stringify({ step: this.step, bad: this.bad, at: Date.now(), gpu: this.gpu } satisfies Saved)); } catch { /* private window */ } }
  /** Call once per shown frame with the real time since the last one, in milliseconds. Returns true when the picture changed. */
  frame(ms: number, cpu: number) {
    if (ms > 1000) return false; this.cpu += (cpu - this.cpu) * 0.05; this.last.push(ms); if (this.last.length > 120) this.last.shift();
    if (!this.auto || this.capped || this.held) return false; if (this.wait > 0) { this.wait -= ms > 120 ? 6 : ms > 33 ? 3 : 1; return false; } // the first frames after a change are always uneven
    this.ms.push(ms); const sum = this.ms.reduce((a, b) => a + b, 0); if (this.ms.length < 8 || (this.ms.length < 60 && sum < 1500)) return false;
    const s = [...this.ms].sort((a, b) => a - b), mid = s[s.length >> 1], mean = s.slice(0, Math.ceil(s.length * 0.92)).reduce((a, b) => a + b, 0) / Math.ceil(s.length * 0.92), t = Math.max(mid, mean); this.ms = [];
    if (t > SLOW && this.step < STEPS.length - 1) {
      // a screen or battery saver that holds the game at 30 looks slow but gains nothing from a plainer picture
      this.was.push({ step: this.step, ms: t }); const f = this.was[0]; if (this.was.length > 4 && t > f.ms * 0.93 && Math.abs(t - 33.3) < 1.5) { this.capped = true; this.bad = -1; this.go(f.step); return true; }
      if (this.second) { this.second = false; this.retry *= 3; } this.bad = Math.max(this.bad, this.step); this.go(this.step + (t > 90 ? 4 : t > 50 ? 3 : t > 33.9 ? 2 : 1)); return true;
    }
    if (t < SMOOTH) { if (++this.good > (this.step - 1 > this.bad ? 25 : this.retry) && this.step > this.top) { if (this.step - 1 <= this.bad) { this.bad = this.step - 2; this.second = true; } this.go(this.step - 1); return true; } } else this.good = 0;
    if (t < SLOW) this.was = []; return false;
  }
  /** The small frame rate line in the corner, made to be read from a screenshot. */
  show(on: boolean) { if (!on) { this.box?.remove(); this.box = undefined; return; } if (!this.box) { this.box = document.createElement('div'); this.box.id = 'fps'; document.body.append(this.box); this.boxT = 0; } }
  paint(now: number) {
    if (!this.box || now - this.boxT < 500 || !this.last.length) return; this.boxT = now; const s = [...this.last].sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length; this.fps = 1000 / mean; this.low = 1000 / s[Math.floor(s.length * 0.95)]; const e = this.e, i = e.r.info.render, c = e.r.domElement;
    this.box.classList.toggle('slow', this.fps < 40); this.box.textContent = `${this.fps.toFixed(0)} FPS · kam se kam ${this.low.toFixed(0)}\n${this.auto ? 'Auto: ' : ''}${{ lite: 'Sabse halka', low: 'Low', medium: 'Med', high: 'High' }[e.quality]} ${Math.round(e.dprScale * 100)}% · ${c.width}×${c.height}${this.capped ? ' · 30 par lock' : ''}\nCPU ${this.cpu.toFixed(1)} ms · ${i.calls} draws · ${(i.triangles / 1e6).toFixed(2)}M tri\n${this.gpu}`;
  }
}
