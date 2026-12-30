/** Tells the live page (/live) that somebody is playing. Sends no name or id, only "new player" or "first game today", which this browser remembers by itself. */
const KEY = 'sbh-seen', day = () => Math.floor((Date.now() + 330 * 60_000) / 86_400_000);
let s: WebSocket | null = null, beat = 0, fails = 0, wait = 0;

function open() {
  if (s || document.hidden || fails > 5) return; clearTimeout(wait);
  let seen: string | null = null; const d = String(day()); try { seen = localStorage.getItem(KEY); } catch { seen = d; /* private window: can't tell, so not counted as new */ }
  try { s = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/play${seen === null ? '?new' : seen !== d ? '?day' : ''}`); } catch { return; }
  const me = s; let up = false; me.onopen = () => { up = true; fails = 0; try { localStorage.setItem(KEY, d); } catch { /* private window */ } beat = window.setInterval(() => { if (me.readyState === 1) me.send('a'); }, 60_000); };
  me.onclose = () => { if (s !== me) return; s = null; clearInterval(beat); if (!up) fails++; clearTimeout(wait); wait = window.setTimeout(open, Math.min(300_000, 5000 * 2 ** fails) * (1 + Math.random())); };
}
function shut() { const me = s; s = null; clearInterval(beat); clearTimeout(wait); me?.close(); }

/** Called once the player has picked something in the menu. A hidden tab pauses the game, so it stops counting after 20 seconds. */
export function countMe() {
  if (!import.meta.env.PROD) return; let off = 0; open();
  document.addEventListener('visibilitychange', () => { clearTimeout(off); if (document.hidden) off = window.setTimeout(shut, 20_000); else open(); });
}
