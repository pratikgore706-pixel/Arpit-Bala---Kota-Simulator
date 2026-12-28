import { loadNames } from './game/naam';
import { go, home, tour } from './game/tour';
import { landmark, PLACES } from './world/landmarks';
import * as THREE from 'three';
import { Game } from './game/game';
import { campaign, coldOpen, tabahi, LEVELS } from './game/levels';
import { door, pause, phone, shop } from './game/menus';
import { fullscreen } from './game/options';
import { act, K, resetKeys, bind } from './game/keys';
import { startNav } from './game/nav';
import { photoMode } from './game/photo';
import { AWARDS, keepRec, R } from './game/awards';
import { bigMap } from './game/map';
import { light } from './game/mini';
import { entry, loading, menu, Stage } from './game/title';
import { startAuto } from './game/auto';
import { MEMES } from './game/meme';
import { fresh, load, saveSettings, wipe } from './game/state';
import { h } from './ui/ui';

const test = new URLSearchParams(location.search).has('test'), over = () => document.getElementById('over')!;
/** A plain page for the few cases where the game can't run at all. */
function sorry(title: string, text: string) { (window as { sbhUp?: () => void }).sbhUp?.(); const e = h('<div class="sorry"><div><h2></h2><p></p><button class="btn">Phir se kholo</button></div></div>'); e.querySelector('h2')!.textContent = title; e.querySelector('p')!.textContent = text; e.querySelector('button')!.onclick = () => location.reload(); document.body.append(e); }
if (!document.createElement('canvas').getContext('webgl2')) { sorry('Is browser mein nahi chalega', 'Game ko WebGL2 chahiye. Naya Chrome, Edge, Firefox ya Safari lo, aur settings mein "hardware acceleration" on karo.'); throw new Error('no webgl2'); }
startNav(); const g = new Game(document.getElementById('c') as HTMLCanvasElement); document.getElementById('c')!.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g.save(); sorry('Graphics card thak gaya', 'Browser ne graphics band kar diya. Kahani save hai. Phir se kholo, aur Settings mein thodi halki quality chuno.'); }); let live = false; loadNames(g.e.city);
/** The tapri at 2 AM behind the menu. */
function scene() { const { P, T } = g; g.hour(2); g.wetTo = 0.9; g.e.scene.userData.x = 1; const q = T.W(0.05, 0, 2.44); P.teleport(q.x, q.z, T.ry - 0.35); P.pos.copy(q); P.frozen = true; P.override = 'sitSutta'; P.smoking = true; P.cine = { pos: T.W(-1.9, 1.15, 5.0), look: T.W(-1.15, 1.22, 1.2), fov: 44 }; g.ui.hud(false); g.busy = true; }
function leave() { const P = g.P; P.cine = null; P.frozen = false; P.override = null; P.smoking = false; g.busy = false; g.ui.hud(true); }
function touch() { if (!g.input.touch) return; const B = g.ui.$.tbtn, T = g.ui.$.topb, I = g.input; B.classList.remove('hide'); T.classList.remove('hide'); const b = (p: HTMLElement, t: string, k: string, css: string, big = false, hold = false) => { const e = h(`<button class="${big ? 'big' : ''}" style="${css}"></button>`); e.textContent = t; e.addEventListener('pointerdown', (q) => { q.preventDefault(); I.press(k); }); const up = () => I.release(k); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('pointerleave', up); e.addEventListener('lostpointercapture', up); void hold; p.append(e); }; b(B, 'E', 'use', 'right:0;bottom:66px', true); b(B, 'LAAT', 'kick', 'right:86px;bottom:0'); b(B, 'BHAAG', 'run', 'right:10px;bottom:-4px'); b(B, 'GAADI', 'ride', 'right:90px;bottom:72px'); b(B, 'SUTTA', 'sutta', 'right:40px;bottom:152px'); b(B, 'JHUK', 'sneak', 'right:158px;bottom:30px'); b(T, 'PHONE', 'phone', ''); b(T, 'REEL', 'reel', ''); b(T, 'MEME', 'emote', ''); b(T, 'AUTO', 'auto', ''); b(T, 'BOMB', 'bomb', ''); b(T, 'II', 'pause', ''); }
function roam() { g.free = true; g.hourLock = false; g.ui.todo('Khula Kota', g.input.touch ? 'Phone mein kahani, naksha, Tabahi' : '[[phone]]: Ira ko bulao · [[ride]]: gaadi · [[auto]]: auto-drive · [[bomb]]: bomb · [[emote]]: meme · [[photo]]: photo'); g.a.play(g.e.sky.night > 0.5 ? 'night' : 'day'); }
async function quick() { g.free = false; g.hour(0.5); g.wetTo = 0.95; g.rainTo = 0.35; const r = g.e.city.road(g.T.g.position.x, g.T.g.position.z); g.P.dismount(false); g.P.teleport(r.x, r.z, Math.atan2(r.tx, r.tz)); g.ui.todo('Sab tod do!', '[[kick]]: laat · [[ride]]: scooty · [[run]]: tez'); const s = await tabahi(g, 90, 0); g.clear(); const best = Math.max(s, g.s.best.quick ?? 0); g.s.best.quick = best; g.rainTo = 0; g.a.play('title'); await g.ui.card('SEEDHA TABAHI', '₹' + s.toLocaleString('en-IN'), s >= best ? 'Naya record! Kota tumhe kabhi maaf nahi karega.' : `Record ₹${best.toLocaleString('en-IN')} hai.`, [K('[[reel]] dabao: is tabahi ki reel download karo')], 'Theek hai'); }
function wire() {
  g.ui.$.map.addEventListener('click', () => { if (g.ui.modal === 0 && !g.busy && !g.paused) bigMap(g); });
  g.onSutta = () => { if (!g.busy && !g.ui.modal) { if (g.place?.room && g.place.id !== 'in:room') { g.ui.toast('Guard: "Andar sutta mana hai. Bahar jao."', 'bad'); return; } if (g.s.flags.quit) { g.ui.toast('Chhod diya hai na? Toffee kha.', 'bad'); return; } void light(g, g.s.smoked > 2); } }; g.onDoor = (d) => void door(g, d); let demo = false;
  g.onMenu = (k) => { if (document.getElementById('title') || document.getElementById('load')) return; if (k === 'photo') photoMode(g); else if (k === 'pause') pause(g); else if (k === 'phone') phone(g); else if (k === 'map') bigMap(g); else if (k === 'tour') void tour(g); else if (k === 'reel') g.reel.open(g.ui, g.s.izzat, (v) => { g.gain({ izzat: Math.min(6, Math.round(v / 2500)) }); g.ui.toast(`ReelBaaz par ${v.toLocaleString('en-IN')} views!`, 'good'); }); else if (k === 'tabahi') { if (!g.free || demo || g.place) { g.ui.toast(g.place ? 'Pehle tapri wapas chalo' : 'Pehle task khatam karo', 'bad'); return; } demo = true; const m = g.mark; void quick().then(() => { demo = false; g.mark = m; roam(); }); } };
  const T = g.T, c = T.W(0, 0, 0.9); Object.assign(g.spots[(g.spot(c.x, c.z, 'Pappu bhaiya: chai / sutta', () => void shop(g, 'tapri'), 1.8, () => g.free && !g.P.veh), g.spots.length - 1)], { keep: true }); const s = T.W(-0.2, 0, 1.75); g.spot(s.x, s.z, 'Baith jao', async () => { const q = T.W(-0.2, 0, 2.12); g.P.pos.copy(q); g.P.yaw = T.ry + Math.PI; g.P.frozen = true; g.P.override = g.P.smoking ? 'sitSutta' : 'sit'; await g.wait(0.4); const off = g.spot(q.x, q.z, 'Utho', () => { off(); g.P.frozen = false; g.P.override = null; const o = T.W(-0.2, 0, 1.6); g.P.pos.set(o.x, 0.05, o.z); }, 3); g.gain({ josh: 4 }, false); const f = () => { if (!g.P.frozen) return; if (g.input.eat('use')) { off(); g.P.frozen = false; g.P.override = null; const o = T.W(-0.2, 0, 1.6); g.P.pos.set(o.x, 0.05, o.z); } }; g.tickers.push(f); }, 1.0, () => g.free && !g.P.veh && !g.P.frozen); (g.spots[g.spots.length - 1] as any).keep = true;
}
let last = 0, away = true; const loop = (t: number) => {
  requestAnimationFrame(loop); if (!live) return; const cap = g.set.cap; if (cap && t - last < 1000 / cap - 3) return; const ms = t - last || 16; last = t; const c = performance.now(); g.step(Math.min(0.1, ms / 1000)); const p = g.pace; if (g.paused || g.asleep || document.hidden) { away = true; return; } p.held = g.set.cap === 30;
  if (!away && p.frame(ms, performance.now() - c)) g.reel.on = g.e.quality === 'medium' || g.e.quality === 'high'; away = false; p.paint(t);
};
function fpsKey() { addEventListener('keydown', (e) => { const k = act(e.code), T = e.target as HTMLInputElement; if (e.repeat || (T?.tagName === 'INPUT' && T.type !== 'range')) return; if (k === 'full') { fullscreen(); return; } if (k !== 'fps') return; g.set.fps = !g.set.fps; saveSettings(g.set); g.pace.show(g.set.fps); }); if (g.pace.soft) g.ui.toast('Browser graphics card use nahi kar raha. Chrome settings mein "hardware acceleration" on karo.', 'bad', 12000); }
(async () => {
  const L = test ? null : loading(); (window as { sbhUp?: () => void }).sbhUp?.(); try { await g.load((n, t) => L?.set(n, t)); } catch (e) { console.error(e); sorry('Kota tak rasta band hai', 'Game poora load nahi hua. Internet dekho aur phir se kholo.'); return; } wire(); addEventListener('resize', () => g.e.resize()); addEventListener('orientationchange', () => setTimeout(() => g.e.resize(), 300)); document.addEventListener('visibilitychange', () => { if (document.hidden) { g.save(); keepRec(); if (live && g.set.away && g.started && !g.paused && !g.ui.modal && !g.asleep) pause(g); void g.a.c?.suspend(); } else if (!g.paused) void g.a.c?.resume(); });
  Object.assign(window, { g, e: g.e, THREE, LEVELS, MEMES, coldOpen, campaign, tabahi, fresh, scene, leave, Stage, menu, startAuto, go, home, tour, landmark, PLACES, touchUi: touch, step: async (n: number, dt = 1 / 30) => { for (let i = 0; i < n; i++) { g.step(dt, false); if (i % 6 === 0) await new Promise((r) => setTimeout(r)); } }, shot: (dt = 0.016) => { g.step(dt); return g.e.r.info.render; }, AWARDS, rec: R, bind, resetKeys, pause: () => pause(g), photoMode, ready: true }); if (test) { g.started = true; roam(); return; } g.input.onFree = () => { if (live && g.started && !g.paused && !g.ui.modal && !g.asleep && !document.hidden) pause(g); }; addEventListener('pagehide', () => { g.save(); keepRec(); });
  live = true; fpsKey(); requestAnimationFrame(loop); const st = new Stage(g); await st.open(); await new Promise((r) => setTimeout(r, 350)); L!.end(); await entry(g); g.a.play('title'); const back = sessionStorage.getItem('sbh-go') === 'cont' && !!load(); sessionStorage.removeItem('sbh-go'); const k = back ? 'cont' : await menu(g, st); await g.ui.fade(true); st.close(); touch(); g.ui.$.keys.textContent = g.input.touch ? '' : K('[[move]] · [[run]] · [[use]] · [[sutta]] sutta · [[ride]] koi bhi gaadi · [[auto]] auto-drive · [[bomb]] sutli bomb · [[kick]] laat · [[emote]] meme · [[phone]] phone (Ira ko call) · [[photo]] photo · Esc'); setTimeout(() => (g.ui.$.keys.textContent = ''), 26000);
  const put = async (x: number, z: number, yaw: number) => { g.P.teleport(x, z, yaw); await g.stream(x, z, 100); };
  try {
    const go = (s: typeof g.s) => { g.s = s; g.started = true; };
    if (k === 'cont') { go(load()!); await put(g.home.x, g.home.z, Math.atan2(g.homeDoor.nx, g.homeDoor.nz)); if (g.s.level < 8) { void g.ui.fade(false); await campaign(g); } }
    else if (k.startsWith('ch:')) { go(load() ?? fresh()); g.s.flags.top = Math.max(g.s.flags.top ?? 0, g.s.level); g.s.level = +k.slice(3); g.s.task = 0; await put(g.home.x, g.home.z, 0); await campaign(g); }
    else if (k === 'new') { const old = load(), ends = { ...Object.fromEntries(Object.entries(old?.flags ?? {}).filter(([q]) => q.startsWith('end_'))), top: Math.max(old?.flags.top ?? 0, old?.level ?? 0) }; wipe(); go(fresh()); Object.assign(g.s.flags, ends); await coldOpen(g); await campaign(g); }
    else if (k === 'free') { go(load() ?? fresh()); g.hour(18.2); const p = g.T.W(0.5, 0, 3.4); await put(p.x, p.z, g.T.ry + Math.PI); }
    else if (k === 'ira') { go(load() ?? fresh()); g.hour(20.5); const p = g.out(g.iraDoor, 7, 2), d = g.iraDoor; await put(p.x, p.z, Math.atan2(d.x - p.x, d.z - p.z)); roam(); g.ui.$.fade.classList.remove('on'); await g.love.call(); }
    else if (k === 'tab') { go(load() ?? fresh()); await put(g.T.g.position.x, g.T.g.position.z, 0); void g.ui.fade(false); await quick(); }
  } catch (e) { console.error(e); g.clear(); g.ui.toast('Kuch atak gaya. Page refresh karo, save safe hai.', 'bad', 9000); }
  void g.ui.fade(false); roam();
})();
