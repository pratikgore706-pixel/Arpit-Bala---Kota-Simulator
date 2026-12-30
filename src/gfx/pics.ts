/**
 * Photos are unpacked, turned and made smaller in a second thread. A browser would otherwise unpack a photo at the moment when it goes to the graphics card, and the game would stand still meanwhile.
 * Where that is not possible the answer is `null`, and whoever asked has to load the photo in the usual way.
 */
type Out = ImageBitmap | ArrayBuffer | null;
let second: Worker | null | undefined, count = 0; const open = new Map<number, (v: Out) => void>();
/** Safari before 17 and Firefox before 98 turn, darken or lose such photos. */
const old = () => { const u = navigator.userAgent, f = /Firefox\/(\d+)/.exec(u), s = /(?:iPhone|iPad|iPod).* OS (\d+)_/.exec(u) ?? (/chrome|android/i.test(u) ? null : /Version\/(\d+).*Safari/.exec(u)); return (!!f && +f[1] < 98) || (!!s && +s[1] < 17); };
function helper() {
  if (second !== undefined) return second; second = null;
  try { if (!old() && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') { const w = new Worker(new URL('./pics.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { open.get(data.id)?.(data.out ?? null); open.delete(data.id); }; w.onerror = () => { second = null; for (const f of open.values()) f(null); open.clear(); }; second = w; } } catch { /* the usual way */ }
  return second;
}
const ask = (url: string, o: { half?: number; flip?: boolean; square?: number }) => new Promise<Out>((ok) => { const w = helper(); if (!w) { ok(null); return; } open.set(++count, ok); w.postMessage({ id: count, url: new URL(url, location.href).href, half: 0, flip: false, square: 0, ...o }); });
/** A photo, ready for the graphics card. `half`: at half its size if both sides have at least so many pixels. `flip`: the bottom row first, as three.js likes it. */
export const photo = (url: string, half = 0, flip = false) => ask(url, { half, flip }) as Promise<ImageBitmap | null>;
/** The bare colours of a photo, `square` pixels wide and high, the bottom row first. */
export const colours = (url: string, square: number) => ask(url, { square }) as Promise<ArrayBuffer | null>;
