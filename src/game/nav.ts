import { gamepad, last } from './keys';
/** Menus without a mouse: arrow keys or a gamepad move between the buttons of whatever is open on top. */
let grab: ((code: string) => void) | null = null, root: HTMLElement | null = null; const was: boolean[] = []; let turn = 0;
/** The next key press goes to `f` and nowhere else. Used to set a new key. */
export const nextKey = (f: ((code: string) => void) | null) => { grab = f; };
const shown = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; };
const top = () => { const l = [...document.querySelectorAll<HTMLElement>('#opts,.sheet2,.halt:not(.hide),#gate,#card,#reel,.panel')].filter(shown); return l[l.length - 1] ?? null; };
const items = (r: HTMLElement) => [...r.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,a[href]')].filter(shown);
function move(dx: number, dy: number) {
  const r = top(); if (!r) return false; const l = items(r); if (!l.length) return false; const c = document.activeElement as HTMLElement, at = l.includes(c) ? c.getBoundingClientRect() : null; if (!at) { (r.querySelector<HTMLElement>('.on:not(:disabled)') ?? l[0]).focus(); return true; }
  const x = at.left + at.width / 2, y = at.top + at.height / 2; let best: HTMLElement | null = null, bd = 1e9; for (const e of l) { if (e === c) continue; const b = e.getBoundingClientRect(), ex = Math.max(b.left, Math.min(x, b.right)) - x, ey = b.top + b.height / 2 - y, cx = b.left + b.width / 2 - x, a = dx ? cx * dx : ey * dy, o = dx ? Math.abs(ey) : Math.abs(ex); if (a < 4) continue; const d = a + o * 2.5; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); } return true;
}
const range = (e: Element | null): e is HTMLInputElement => e instanceof HTMLInputElement && e.type === 'range';
function slide(e: HTMLInputElement, d: number) { if (d > 0) e.stepUp(); else e.stepDown(); e.dispatchEvent(new Event('input', { bubbles: true })); }
function back() { const r = top(), x = r?.querySelector<HTMLElement>('.x'); if (x) { x.click(); return true; } if (r?.classList.contains('halt')) { r.querySelector<HTMLElement>('nav button')?.click(); return true; } return false; }
export function startNav() {
  addEventListener('keydown', (e) => {
    if (grab) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { const f = grab; grab = null; f(e.code); } return; }
    if (e.code !== 'F5' && e.code !== 'F12') last.pad = false; const r = top(); if (!r) return; const t = e.target as HTMLElement, typing = t instanceof HTMLInputElement && t.type !== 'range', stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.code === 'Escape') { if (!e.repeat && back()) stop(); return; } if (typing || r.classList.contains('full')) return;
    const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.code]; if (!d || (range(t) && d[0])) return; if (move(d[0], d[1])) stop();
  }, true);
  setInterval(() => {
    const p = gamepad(); if (!p) return; const r = top(), b = (i: number) => !!p.buttons[i]?.pressed; if (r !== root) { root = r; for (let i = 0; i < 16; i++) was[i] = true; turn = 260; }
    const hit = (i: number) => { const n = b(i), h = n && !was[i]; was[i] = n; return h; }; const A = hit(0), B = hit(1), S = hit(9); if (!r) return; const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, dx = (b(15) ? 1 : 0) - (b(14) ? 1 : 0) || (Math.abs(ax) > 0.55 && Math.abs(ax) > Math.abs(ay) ? Math.sign(ax) : 0), dy = (b(13) ? 1 : 0) - (b(12) ? 1 : 0) || (Math.abs(ay) > 0.55 && Math.abs(ay) >= Math.abs(ax) ? Math.sign(ay) : 0);
    if (dx || dy || A || B || S) { last.pad = last.hold = true; } turn -= 40; if (!dx && !dy) turn = Math.min(turn, 0); else if (turn <= 0) { turn = turn < -39 || turn === 0 ? 260 : 120; const c = document.activeElement; if (dx && range(c)) slide(c, dx); else move(dx, dy); }
    const c = document.activeElement as HTMLElement; if (A) { if (r.contains(c) && c !== r && !range(c)) c.click(); else move(0, 1); } else if (B || S) back(); const s = p.axes[3] ?? 0; if (Math.abs(s) > 0.2) for (let e: HTMLElement | null = r.contains(c) ? c : r; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop += s * 22; break; }
  }, 40);
}
