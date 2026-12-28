/** Everything that is saved between visits. */
export type State = { v: 1; level: number; task: number; josh: number; saans: number; dimaag: number; izzat: number; cash: number; ira: number; sutte: number; total: number; hour: number; flags: Record<string, number>; bill: number; smoked: number; memes: string[]; ending: string; best: Record<string, number> };
export type Settings = { quality: 'auto' | 'lite' | 'low' | 'medium' | 'high'; vol: number; music: number; sens: number; beep: boolean; fps: boolean; /** what plays on rides with Ira when no own file is loaded */ ride: 'game' | 'yt' };
export const fresh = (): State => ({ v: 1, level: 0, task: 0, josh: 60, saans: 90, dimaag: 25, izzat: 30, cash: 500, ira: 0, sutte: 5, total: 0, hour: 2, flags: {}, bill: 0, smoked: 0, memes: [], ending: '', best: {} });
const K = 'sbh-save', S = 'sbh-set';
const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: play without saving */ } };
export const load = () => { const s = get<State>(K); return s?.v === 1 ? { ...fresh(), ...s } : null; };
export const save = (s: State) => put(K, s);
export const wipe = () => { try { localStorage.removeItem(K); } catch { /* nothing to remove */ } };
export const settings = (): Settings => ({ quality: 'auto', vol: 0.8, music: 0.6, sens: 1, beep: true, fps: false, ride: 'game', ...(get<Settings>(S) ?? {}) });
export const saveSettings = (s: Settings) => put(S, s);
export const once = (k: string) => { const q = get<number>('sbh-' + k); put('sbh-' + k, 1); return !q; };
export const seen = (k: string) => !!get<number>('sbh-' + k);
