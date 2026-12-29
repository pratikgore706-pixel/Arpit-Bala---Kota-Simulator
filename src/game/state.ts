import { allKeys, keepKeys, setKeys } from './keys';
/** Everything that is saved between visits. */
export type State = { v: 1; level: number; task: number; josh: number; saans: number; dimaag: number; izzat: number; cash: number; ira: number; sutte: number; total: number; hour: number; flags: Record<string, number>; bill: number; smoked: number; memes: string[]; ending: string; best: Record<string, number> };
export type Settings = { quality: 'auto' | 'lite' | 'low' | 'medium' | 'high'; vol: number; music: number; /** other sounds, street sounds and the talking blips */ fx: number; amb: number; voice: number; sens: number; flip: boolean; /** added to the normal field of view */ fov: number; shake: number; bright: number; /** most frames in a second, 0 is no limit */ cap: number; map: boolean; hud: boolean; text: number; tRun: boolean; tSneak: boolean; vib: boolean; diff: 'easy' | 'normal' | 'hard'; calm: boolean; cb: boolean; tips: boolean; away: boolean; /** hides swearing: stars in the text, and clean lines only from people and Arpit */ clean: boolean; /** Arpit's meme clips may come up */ memes: boolean; fps: boolean; /** what plays on rides with Ira when no own file is loaded */ ride: 'game' | 'yt' };
export const fresh = (): State => ({ v: 1, level: 0, task: 0, josh: 60, saans: 90, dimaag: 25, izzat: 30, cash: 500, ira: 0, sutte: 5, total: 0, hour: 2, flags: {}, bill: 0, smoked: 0, memes: [], ending: '', best: {} });
export const normal = (): Settings => ({ quality: 'auto', vol: 0.8, music: 0.6, fx: 1, amb: 1, voice: 1, sens: 1, flip: false, fov: 0, shake: 1, bright: 1, cap: 0, map: true, hud: true, text: 1, tRun: false, tSneak: false, vib: true, diff: 'normal', calm: false, cb: false, tips: true, away: true, clean: false, memes: true, fps: false, ride: 'game' });
const K = 'sbh-save', S = 'sbh-set', R = 'sbh-rec', SLOT = (i: number) => 'sbh-slot-' + i;
export const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
export const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; /* private window: play without saving */ } };
const drop = (k: string) => { try { localStorage.removeItem(k); } catch { /* nothing to remove */ } };
/** Takes only what fits from something that was saved or read from a file: known names with values of the right kind. */
function fit<T extends object>(base: T, o: unknown): T { const r = { ...base } as Record<string, unknown>; if (o && typeof o === 'object') for (const k of Object.keys(base)) { const a = (base as Record<string, unknown>)[k], b = (o as Record<string, unknown>)[k]; if (typeof b !== typeof a || b === null) continue; if (typeof b === 'number' && !isFinite(b)) continue; if (Array.isArray(a)) { if (Array.isArray(b)) r[k] = b.filter((q) => typeof q === 'string').slice(0, 200); } else if (typeof a === 'object') r[k] = Object.fromEntries(Object.entries(b as object).filter(([q, v]) => typeof v === 'number' && isFinite(v) && /^[\w :.,'()+-]{1,60}$/.test(q)).slice(0, 900)); else r[k] = b; } return r as T; }
const state = (o: unknown): State | null => { if ((o as State | null)?.v !== 1) return null; const s = fit(fresh(), o); s.level = Math.max(0, Math.min(8, Math.floor(s.level))); s.task = Math.max(0, Math.min(3, Math.floor(s.task))); return s; };
export const load = () => state(get(K));
export const save = (s: State) => put(K, s);
export const wipe = () => drop(K);
export const settings = (): Settings => tidy(get(S));
const LIM: Partial<Record<keyof Settings, [number, number]>> = { vol: [0, 1], music: [0, 1], fx: [0, 1], amb: [0, 1], voice: [0, 1], sens: [0.2, 3], fov: [-10, 25], shake: [0, 1], bright: [0.6, 1.6], cap: [0, 60], text: [0.8, 1.5] };
const tidy = (o: unknown): Settings => { const s = fit(normal(), o); for (const [k, [a, b]] of Object.entries(LIM)) { const q = s as unknown as Record<string, number>; q[k] = Math.max(a, Math.min(b, q[k])); } if (!['auto', 'lite', 'low', 'medium', 'high'].includes(s.quality)) s.quality = 'auto'; if (!['easy', 'normal', 'hard'].includes(s.diff)) s.diff = 'normal'; return s; };
export const saveSettings = (s: Settings) => put(S, s);
export const once = (k: string) => { const q = get<number>('sbh-' + k); put('sbh-' + k, 1); return !q; };
export const seen = (k: string) => !!get<number>('sbh-' + k);
// ---------- own save places
export type Slot = { at: number; s: State };
export const slot = (i: number): Slot | null => { const q = get<Slot>(SLOT(i)), s = state(q?.s); return s && q ? { at: +q.at || 0, s } : null; };
export const keepSlot = (i: number) => { const s = load(); return !!s && put(SLOT(i), { at: Date.now(), s }); };
export const useSlot = (i: number) => { const q = slot(i); return !!q && save(q.s); };
export const dropSlot = (i: number) => drop(SLOT(i));
/** One file with the story, the save places, the record, the settings and the keys. */
export const backup = () => JSON.stringify({ game: 'syllabus-baaki-hai', v: 1, at: Date.now(), save: load(), slots: [1, 2, 3].map(slot), rec: get(R), set: settings(), keys: allKeys() });
export function restore(text: string): boolean {
  let o: any; try { o = JSON.parse(text); } catch { return false; } if (o?.game !== 'syllabus-baaki-hai' || o.v !== 1) return false; const s = state(o.save); if (s) save(s); if (Array.isArray(o.slots)) o.slots.slice(0, 3).forEach((q: any, i: number) => { const t = state(q?.s); if (t) put(SLOT(i + 1), { at: +q.at || 0, s: t }); });
  if (o.rec) saveRec(rec(o.rec)); if (o.set) saveSettings(tidy(o.set)); if (o.keys) { setKeys(o.keys); keepKeys(); } return true;
}
// ---------- the player's record: counts and achievements, kept over all stories
export type Rec = { n: Record<string, number>; got: Record<string, number> };
export const rec = (o: unknown = get(R)): Rec => fit<Rec>({ n: {}, got: {} }, o);
export const saveRec = (r: Rec) => put(R, r);
