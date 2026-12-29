/** Which key does what. The player can change every one of them; texts in the game name the key that is set right now. */
export type Act = { id: string; t: string; d: string[]; group: string };
const A = (group: string, l: [string, string, ...string[]][]): Act[] => l.map(([id, t, ...d]) => ({ id, t, d, group }));
export const ACTS: Act[] = [
  ...A('Chalna', [['up', 'Aage / race', 'KeyW'], ['dn', 'Peeche', 'KeyS'], ['lt', 'Baayein', 'KeyA'], ['rt', 'Daayein', 'KeyD'], ['run', 'Bhaago / tez gaadi', 'ShiftLeft', 'ShiftRight'], ['jump', 'Brake / minigame', 'Space'], ['sneak', 'Jhuko', 'KeyC']]),
  ...A('Kaam', [['use', 'Baat karo, uthao, andar jao', 'KeyE'], ['ride', 'Gaadi lo ya chhodo', 'KeyF'], ['sutta', 'Sutta', 'KeyQ'], ['kick', 'Laat', 'KeyX'], ['hit', 'Maaro / hathiyaar chalao (ya left click)', 'KeyJ'], ['guard', 'Roko (dabaye rakho)', 'KeyV'], ['arms', 'Hathiyaar chuno', 'KeyZ'], ['bomb', 'Sutli bomb', 'KeyB'], ['emote', 'Meme maaro', 'KeyG'], ['memes', 'Memes band / chalu', 'KeyK'], ['horn', 'Horn', 'KeyH'], ['auto', 'Auto-drive', 'KeyT']]),
  ...A('Phone aur screen', [['phone', 'Phone, Ira ko call', 'KeyP', 'Tab'], ['map', 'Naksha', 'KeyM'], ['reel', 'Reel', 'KeyR'], ['photo', 'Photo mode', 'KeyN'], ['full', 'Poori screen', 'KeyL'], ['fps', 'FPS dikhao', 'KeyO']]),
];
/** Weapons 5 to 10, on number keys that nothing else uses. */
const MORE: Record<string, string> = { Digit5: 'k5', Digit6: 'k6', Digit7: 'k7', Digit8: 'k8', Digit9: 'k9', Digit0: 'k10' };
/** These always work, whatever is chosen above. */
const FIXED: Record<string, string> = { Escape: 'pause', Enter: 'ok', NumpadEnter: 'ok', Digit1: 'k1', Digit2: 'k2', Digit3: 'k3', Digit4: 'k4' }, SPARE: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'dn', ArrowLeft: 'lt', ArrowRight: 'rt' };
const KEY = 'sbh-keys'; let bound: Record<string, string[]> = {}, map: Record<string, string> = {};
const build = () => { map = { ...MORE, ...SPARE }; for (const a of ACTS) for (const c of codes(a.id)) if (c) map[c] = a.id; Object.assign(map, FIXED); };
export const codes = (id: string): string[] => bound[id] ?? ACTS.find((a) => a.id === id)?.d ?? [];
export const act = (code: string): string | undefined => map[code];
/** Takes over what was read from a file or the browser, if it makes sense. */
export function setKeys(o: unknown) { bound = {}; if (o && typeof o === 'object') for (const a of ACTS) { const l = (o as Record<string, unknown>)[a.id]; if (Array.isArray(l)) bound[a.id] = l.filter((c): c is string => typeof c === 'string' && /^[A-Za-z0-9]{0,24}$/.test(c) && !FIXED[c]).slice(0, 2); } build(); }
try { setKeys(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { build(); }
export const allKeys = () => bound;
export const keepKeys = () => { try { localStorage.setItem(KEY, JSON.stringify(bound)); } catch { /* private window */ } };
/** Puts a key on an action. A key can only do one thing: an action that loses its only key gets the old one of this action. That other action is returned. */
export function bind(id: string, slot: number, code: string): Act | null | false {
  if (FIXED[code]) return false; let lost: Act | null = null; const old = codes(id)[slot]; for (const a of ACTS) { const l = codes(a.id); if (l.includes(code) && a.id !== id) { bound[a.id] = l.filter((c) => c !== code); lost = a; } }
  const l = codes(id).filter((c) => c !== code); while (l.length < slot) l.push(''); l[slot] = code; bound[id] = l.filter(Boolean); if (lost && !codes(lost.id).length && old && old !== code) bound[lost.id] = [old]; build(); keepKeys(); return lost;
}
export function resetKeys() { bound = {}; build(); keepKeys(); }

const NAMES: Record<string, string> = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift R', ControlLeft: 'Ctrl', ControlRight: 'Ctrl R', AltLeft: 'Alt', AltRight: 'Alt R', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps', Backspace: '⌫', Delete: 'Del' };
export const codeName = (c?: string) => (!c ? '—' : NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num '));
// ---------- gamepad: the standard layout, numbers are the button positions
export const PAD: string[] = ['use', 'jump', 'sutta', 'ride', 'kick', 'horn', 'sneak', 'run', 'phone', 'pause', 'bomb', 'photo', 'emote', 'auto', 'map', 'reel'];
/** On foot in a fight or with a weapon out. */
export const PAD_WAR: Record<number, string> = { 5: 'hit', 6: 'guard', 13: 'arms' };
const XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→'], PS = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→'];
export const gamepad = (): Gamepad | null => { try { for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.buttons.length > 9) return p; } catch { /* not allowed here */ } return null; };
export const padNames = () => (/054c|sony|dualsense|dualshock|wireless controller/i.test(gamepad()?.id ?? '') ? PS : XB);
export const last = { pad: false, /** fingers on the screen instead of keys */ touch: false, /** a menu took the last press; the game waits until the buttons are up */ hold: false };
/** What the buttons on a touch screen are called. */
const TOUCH: Record<string, string> = { move: 'Baayi stick', up: 'Stick upar', dn: 'Stick neeche', lt: 'Stick baayein', rt: 'Stick daayein', use: 'E', ride: 'GAADI', kick: 'LAAT', run: 'BHAAG', jump: 'BRAKE', horn: 'HORN', sutta: 'SUTTA', sneak: 'JHUK', hit: 'MAARO', guard: 'ROKO', arms: 'HATHIYAAR', phone: 'PHONE', reel: 'REEL', emote: 'MEME', memes: 'MEMES', auto: 'AUTO', bomb: 'BOMB', map: 'Gol naksha', photo: 'PHONE mein Photo', pause: 'II' };
/** The name of the key or button for an action, for texts on the screen. */
export const label = (id: string): string => { if (last.touch && !last.pad && TOUCH[id]) return TOUCH[id]; if (id === 'move') return last.pad ? 'Left stick' : ['up', 'lt', 'dn', 'rt'].map(label).join(' '); if (last.pad) { const w = Object.entries(PAD_WAR).find((q) => q[1] === id), i = w ? +w[0] : PAD.indexOf(id); if (i >= 0) return padNames()[i]; } if (id === 'pause') return 'Esc'; return codeName(codes(id)[0]); };
/** Puts the current key names into a text: "[[use]] dabao" becomes "E dabao". */
export const K = (s: string) => (s.includes('[[') ? s.replace(/\[\[(\w+)\]\]/g, (_, id: string) => label(id)) : s);
