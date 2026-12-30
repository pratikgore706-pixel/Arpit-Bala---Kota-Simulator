import type * as THREE from 'three';
import { G } from '../gfx/shared';
import type { UI } from '../ui/ui';
import { h } from '../ui/ui';

/** The meme moments. Each has a caption and a pose in the game, and an empty slot for a private clip. */
export const MEMES: Record<string, { cap: string; pose: string; sfx: string; when: string }> = {
  kya: { cap: 'BHAI YAHA PE KYA HO RAHA HAI', pose: 'shrug', sfx: 'boom', when: 'Tabahi shuru hote hi, aur jab sheher pagal ho' },
  maaf: { cap: 'BHAI MUJHE MAAF KAR DO', pose: 'maaf', sfx: 'fail', when: 'Pakde jaane par' },
  joke: { cap: 'KYA JOKE MARA HAI BHAI, MAZA AA GAYA', pose: 'joke', sfx: 'bad', when: 'Kisi ke ghatiya joke par' },
  chahiye: { cap: 'CHAHIYE MUJHE CHAHIYE', pose: 'point', sfx: 'cash', when: 'Paneer, kachori aur Ira ko dekh kar' },
  bolu: { cap: 'KYA BOLU MAIN ISPE', pose: 'shrug', sfx: 'whoosh', when: 'Jab jawab na ho' },
  sahi: { cap: 'BILKUL SAHI BAAT HAI', pose: 'point', sfx: 'ok', when: 'Pappu bhaiya ke gyaan par' },
  fans: { cap: 'YE KAHA FANS GAYA BHAI MAIN', pose: 'maaf', sfx: 'boom', when: 'Kota pahunchte hi, aur kutte peeche padne par' },
  kaise: { cap: 'YE KAISE HO GAYA', pose: 'haww', sfx: 'whoosh', when: 'Accident ke baad' },
  jhut: { cap: 'TU JHUT BOL RAHA HAI', pose: 'point', sfx: 'boom', when: 'Golu ke bahano par' },
  kami: { cap: 'KYA KAMI REH GAYI THI MERE MEIN', pose: 'maaf', sfx: 'fail', when: 'Dil tootne par' },
  chup: { cap: 'CHUP. KUCH KEH MAT DIYO', pose: 'stare', sfx: 'boom', when: 'Warden ke saamne' },
  uth: { cap: 'UTH JA', pose: 'point', sfx: 'bell', when: 'Subah, aur padhai mein neend aane par' },
  bada: { cap: 'AB TO TU BADA HO GAYA NA BHAI', pose: 'joke', sfx: 'ok', when: 'Level paar karne par' },
  gussa: { cap: 'GUSSA AA JATA HAI', pose: 'angry', sfx: 'boom', when: 'Lauki dekh kar, aur Tabahi se pehle' },
  haww: { cap: 'HAWW', pose: 'haww', sfx: 'whoosh', when: 'Ira ka raaz khulne par' },
  stare: { cap: '. . .', pose: 'stare', sfx: 'boom', when: 'Death stare' },
  hanji: { cap: 'HANJI HANJI', pose: 'dance', sfx: 'ok', when: 'Garba aur daru ke waqt' },
  group: { cap: '3-4 DOSTO KA YE GROUP BANA LENGE', pose: 'point', sfx: 'ok', when: 'Jab gang banti hai' },
  samjh: { cap: 'SAMJH GAYE NA?', pose: 'point', sfx: 'ok', when: 'Plan samjhane ke baad' },
  hum: { cap: 'HUM PE TOH HAI HI NA', pose: 'joke', sfx: 'cash', when: 'Jeb bhari ho, ya naya saamaan aaye' },
  paisa: { cap: 'HAMARE BAAP PE PAISA HAI HI NA', pose: 'joke', sfx: 'cash', when: 'Papa ke bheje paise nikalte waqt' },
  lode: { cap: 'YE {BEHEN KA LODA} JAHAN DIKH JATA HAI NA', pose: 'angry', sfx: 'boom', when: 'Police phir se dikhe' },
  aekaun: { cap: 'AE KAUN HAI? ABE CHAL', pose: 'angry', sfx: 'whoosh', when: 'Koi ladne aaye, ya gaadi thok de' },
  maa: { cap: 'ABE MAA {CHUDA} NA', pose: 'angry', sfx: 'whoosh', when: 'Dimaag kharab ho jaye' },
  karu: { cap: 'MAIN KYA KARU', pose: 'maaf', sfx: 'fail', when: 'Haarne ya pakde jaane par' },
  fark: { cap: 'BHAI MUJHE {LUND} BHAR KA FARK NAHI PADTA', pose: 'shrug', sfx: 'boom', when: 'Tod phod aur nuksaan ke baad' },
  teri: { cap: 'TERI BEHEN {CHUD} JA', pose: 'haww', sfx: 'boom', when: 'Zor se girne par' },
  khatam: { cap: 'KHATAM KAR DUNGA TUJHE', pose: 'angry', sfx: 'boom', when: 'Ladai shuru hote hi' },
  sorry: { cap: 'SORRY YAAR, SORRY', pose: 'maaf', sfx: 'fail', when: 'Kisi ko thokne ke baad' },
  kaun: { cap: '{BHENCHOD} MERE PAAS KAUN HAI', pose: 'maaf', sfx: 'fail', when: 'Akele ghoomte waqt, aur Ira ke jaane par' },
  dhong: { cap: 'YE DHONG MAT PAAL', pose: 'point', sfx: 'whoosh', when: 'Police wale ki saans phoolne par' },
  hard: { cap: 'MAZA AAYA BHAI. HARD BRO, HARD', pose: 'joke', sfx: 'ok', when: 'Jeetne par, aur zabardast tod phod par' },
  law: { cap: 'AS PER THE LAW', pose: 'point', sfx: 'ok', when: 'Police ke saamne' },
  bye: { cap: 'BYE BYE', pose: 'joke', sfx: 'whoosh', when: 'Police se bach nikalne par' },
  bday: { cap: 'BHAI KA BIRTHDAY HAI', pose: 'dance', sfx: 'ok', when: 'Khushi ke mauke par' },
};
/** Arpit's own clips that come with the game (public/memes), with their length in seconds. Those without a voice keep the game's sound. */
export const CLIPS: Record<string, { s: number; mute?: boolean; /** swears, so it stays away while the beep is on */ x?: boolean }> = { kya: { s: 3.4 }, maaf: { s: 2 }, joke: { s: 3.4 }, chahiye: { s: 2.7 }, bolu: { s: 2 }, sahi: { s: 1.2 }, fans: { s: 2 }, kaise: { s: 1.6 }, jhut: { s: 2 }, kami: { s: 2.3 }, chup: { s: 2.5 }, uth: { s: 1.6 }, bada: { s: 2.3 }, gussa: { s: 2.65 }, group: { s: 2.8 }, haww: { s: 1.7, mute: true }, stare: { s: 2.4, mute: true }, fark: { s: 3.5, x: true }, paisa: { s: 3.3 }, kaun: { s: 3.4, x: true }, sorry: { s: 2.9 }, khatam: { s: 1.35 }, law: { s: 3.15 }, hum: { s: 1.5 }, lode: { s: 4, x: true }, aekaun: { s: 3.2 }, karu: { s: 1.4 }, dhong: { s: 1.3 }, hard: { s: 1.95 }, teri: { s: 1.8, x: true }, bday: { s: 1.7 }, bye: { s: 1.2 }, maa: { s: 2.55, x: true } };
/** Shows the clip as a small picture over the caption. `fail` runs if it can't be played. */
export function face(id: string, vol: number, fail: () => void) { const v = document.createElement('video'); v.className = 'cam'; v.playsInline = true; v.volume = Math.max(0, Math.min(1, vol)); let bad = false; const no = () => { if (bad || !v.isConnected) return; bad = true; v.remove(); fail(); }; v.onerror = no; v.src = `memes/${id}.mp4`; queueMicrotask(() => { v.play().catch(no); }); return v; }
/** Songs and clips for special moments, shown first in the pack. */
export const EXTRA: Record<string, { cap: string; when: string }> = { maharani: { cap: '♪ MAHARANI: IRA KE SAATH RIDE', when: 'Gaana ya video yahan daalo. Ira ke gaadi par baithte hi apne aap bajega' } };
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('sbh-memes', 1); r.onupgradeneeded = () => r.result.createObjectStore('clips'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
/** Clips the player adds from their own device. They stay in this browser and are never uploaded. */
export class MemePack {
  private url = new Map<string, { url: string; type: string; name: string }>();
  async load() { try { const db = await open(), st = db.transaction('clips').objectStore('clips'); await new Promise<void>((ok) => { const c = st.openCursor(); c.onsuccess = () => { const q = c.result; if (!q) return ok(); this.set(String(q.key), q.value); q.continue(); }; c.onerror = () => ok(); }); } catch { /* storage is blocked, captions still work */ } }
  private set(k: string, f: File | Blob) { this.url.get(k) && URL.revokeObjectURL(this.url.get(k)!.url); this.url.set(k, { url: URL.createObjectURL(f), type: f.type, name: (f as File).name ?? 'clip' }); }
  get(k: string) { return this.url.get(k); } get count() { return this.url.size; }
  async put(k: string, f: File) { this.set(k, f); const db = await open(); await new Promise<void>((ok, no) => { const t = db.transaction('clips', 'readwrite'); t.objectStore('clips').put(f, k); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); }
  async del(k: string) { const u = this.url.get(k); if (u) URL.revokeObjectURL(u.url); this.url.delete(k); const db = await open(); db.transaction('clips', 'readwrite').objectStore('clips').delete(k); }
  /** Plays a private clip if one is in the slot. Resolves when it is over. */
  play(ui: UI, k: string, vol: number): Promise<boolean> { const c = this.url.get(k); if (!c) return Promise.resolve(false); return new Promise((ok) => { const vid = !c.type.startsWith('audio') && !c.type.startsWith('image'), M = ui.$.meme; const end = () => { el.remove(); clearTimeout(t); ok(true); }; let el: HTMLElement; if (c.type.startsWith('image')) { el = h(`<img style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000">`); (el as HTMLImageElement).src = c.url; } else { const v = document.createElement(vid ? 'video' : 'audio') as HTMLVideoElement; v.src = c.url; v.volume = vol; if (vid) v.playsInline = true; v.onended = end; v.onerror = end; v.play().catch(end); el = v; } M.prepend(el); const t = setTimeout(end, c.type.startsWith('image') ? 2000 : 9000); }); }
  /** The screen with one row per slot. */
  screen(ui: UI, back: () => void) {
    const p = ui.panel(`<div class="phone" style="width:min(680px,100%)"><header><span>MEME PACK</span><button class="x">Band karo</button></header><div class="body"><h3>Apni clips daalo</h3><p style="margin-bottom:12px;font-size:16px">Har slot mein apna video, awaaz ya photo daalo. File sirf is browser mein rehti hai, kahin upload nahi hoti. Khaali slot par game ka apna clip ya caption chalta hai.</p><div class="list"></div></div></div>`), L = p.e.querySelector('.list')!; const draw = () => { L.innerHTML = ''; for (const [k, m] of [...Object.entries(EXTRA), ...Object.entries(MEMES)]) { const c = this.url.get(k), r = h(`<div class="set"><div><b></b><small></small></div><div class="seg"><button class="${c ? 'on' : ''}">${c ? 'Badlo' : 'Daalo'}</button>${c ? '<button>Dekho</button><button>Hatao</button>' : ''}</div></div>`); r.querySelector('b')!.textContent = m.cap === '. . .' ? 'DEATH STARE' : ui.clean(m.cap); r.querySelector('small')!.textContent = c ? c.name : m.when; const b = r.querySelectorAll('button'); b[0].onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*,audio/*,image/*'; i.onchange = async () => { const f = i.files?.[0]; if (!f) return; if (f.size > 80e6) { ui.toast('Clip 80 MB se chhoti rakho', 'bad'); return; } try { await this.put(k, f); } catch { ui.toast('Browser ne save nahi kiya, clip is baar tak chalegi', 'bad'); } draw(); }; i.click(); }; if (c) { b[1].onclick = () => { p.e.style.opacity = '0'; void this.play(ui, k, 0.9).then(() => { p.e.style.opacity = '1'; }); }; b[2].onclick = async () => { await this.del(k); draw(); }; } L.append(r); } }; draw(); p.e.querySelector<HTMLElement>('.x')!.onclick = () => { p.close(); back(); };
  }
}
const RN = 72;
/**
 * Keeps the last few seconds of play so any crash can become a reel.
 * The graphics card makes a small copy of a picture and hands it over some pictures later, when it gets to it. Taking it at once would make the whole game wait for the card, nine times a second.
 */
export class Reel {
  private W = G.small ? 180 : 270; private H = G.small ? 320 : 480; private buf: Uint8Array[] = []; private i = 0; private t = 0; caption = 'Kota ki raatein'; private lastCap = 0; on = true;
  private small: WebGLFramebuffer | null = null; private under: { b: WebGLBuffer; s: WebGLSync }[] = [];
  grab(r: THREE.WebGLRenderer, dt: number) {
    const gl = r.getContext() as WebGL2RenderingContext; if (gl.isContextLost()) return; const { W, H } = this, first = this.under[0], state = r.state as unknown as { bindFramebuffer(t: number, f: WebGLFramebuffer | null): void };
    if (first && gl.getSyncParameter(first.s, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(first.s); this.under.shift(); const d = (this.buf[this.i++ % RN] ??= new Uint8Array(W * H * 4)); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, first.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(first.b); }
    if (!this.on) return; this.t += dt; if (this.t < 0.11 || this.under.length > 2) return; this.t = 0;
    if (!this.small) { const c = gl.createRenderbuffer(); this.small = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W, H); gl.bindRenderbuffer(gl.RENDERBUFFER, null); state.bindFramebuffer(gl.FRAMEBUFFER, this.small); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); }
    const b = gl.createBuffer()!, { width, height } = gl.canvas, w = Math.min(width, (height * 9) / 16), h = (w * 16) / 9, x = Math.round((width - w) / 2), y = Math.round((height - h) / 2);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.small); gl.blitFramebuffer(x, y, x + Math.floor(w), y + Math.floor(h), 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, this.small); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); state.bindFramebuffer(gl.FRAMEBUFFER, null); this.under.push({ b, s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! });
  }
  /** One of the kept pictures, the right way up. */
  private still(d: Uint8Array) { const { W, H } = this, c = document.createElement('canvas'), g = c.getContext('2d')!, m = g.createImageData((c.width = W), (c.height = H)); for (let y = 0; y < H; y++) m.data.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let k = 3; k < m.data.length; k += 4) m.data[k] = 255; g.putImageData(m, 0, 0); return c; }
  cap(s: string) { this.caption = s; this.lastCap = this.i; }
  open(ui: UI, izzat: number, done: (views: number) => void) {
    const n = Math.min(this.i, RN); if (n < 10) { ui.toast('Pehle kuch karo toh sahi'); return; } const fr: HTMLCanvasElement[] = []; for (let k = 0; k < n; k++) fr.push(this.still(this.buf[(this.i - n + k) % RN]));
    const views = Math.round((800 + izzat * 140) * (0.5 + Math.random() * 3)); ui.modal++; document.exitPointerLock?.(); const e = h(`<div id="reel"><div class="f"><canvas width="540" height="960"></canvas><button class="btn x r" style="margin:0;padding:4px 14px">X</button><div class="act"><button>Download</button><button>Post karo</button></div></div></div>`), cv = e.querySelector('canvas')!, g = cv.getContext('2d')!; ui.$.over.append(e); let run = true; const t0 = performance.now();
    const draw = () => { if (!run) return; const t = (performance.now() - t0) / 1000, k = Math.floor(t * 10) % fr.length; g.imageSmoothingQuality = 'high'; g.drawImage(fr[k], 0, 0, 540, 960); const v = g.createLinearGradient(0, 620, 0, 960); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000c'); g.fillStyle = v; g.fillRect(0, 620, 540, 340); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '800 25px "Baloo 2","Baloo Dev"'; g.fillText('@arpit.ailaan', 24, 800); g.font = '700 21px "Baloo 2","Baloo Dev"'; g.fillText('Syllabus Baaki Hai · Kota', 24, 832); g.textAlign = 'center'; g.font = '800 44px "Baloo 2","Baloo Dev"'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#000'; const words = this.caption.split(' '), ls: string[] = ['']; for (const w of words) { if (g.measureText(ls[ls.length - 1] + w).width > 440) ls.push(''); ls[ls.length - 1] += w + ' '; } ls.forEach((l, i) => { g.strokeText(l.trim(), 270, 150 + i * 50); g.fillText(l.trim(), 270, 150 + i * 50); }); g.textAlign = 'center'; g.font = '700 18px "Share Tech Mono"'; for (const [i, s] of [`${Math.round((views * Math.min(1, t / 6)) / 9).toLocaleString('en-IN')} likes`, `${Math.round((views * Math.min(1, t / 6)) / 140)} comments`].entries()) g.fillText(s, 446, 660 + i * 34); requestAnimationFrame(draw); }; draw();
    const close = () => { run = false; e.remove(); ui.modal--; }; e.querySelector<HTMLElement>('.x')!.onclick = close; const [dl, post] = Array.from(e.querySelectorAll<HTMLButtonElement>('.act button')); post.onclick = () => { close(); done(views); }; const mime = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => (window as any).MediaRecorder?.isTypeSupported?.(m)); if (!mime) dl.remove(); else dl.onclick = () => { dl.disabled = true; dl.textContent = 'Ban raha hai...'; const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5e6 }), ch: Blob[] = []; rec.ondataavailable = (q) => ch.push(q.data); rec.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(ch, { type: mime })); a.download = 'syllabus-baaki-hai.' + (mime.includes('mp4') ? 'mp4' : 'webm'); a.click(); dl.disabled = false; dl.textContent = 'Download'; }; rec.start(); setTimeout(() => rec.stop(), fr.length * 100); };
  }
}
