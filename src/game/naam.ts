import type { City } from '../world/city';
import type { Bld } from '../world/building';
import type { Game } from './game';

/** Names the player has written on hostels the open map data has no name for. Kept in this browser only; the list can be copied out. */
type Naam = { name: string; x: number; z: number };
const KEY = 'sbh-naam', read = (): Naam[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter((q) => typeof q?.name === 'string' && isFinite(q.x) && isFinite(q.z)) : []; } catch { return []; } };
const put = (b: Bld, name: string) => { b.name = name; b.real = true; };
/** Can this building be named here? Only hostels and hotels that carry a plain board. */
export const nameless = (b: Bld) => (b.kind === 'hostel' || b.kind === 'hotel') && !b.name && !b.story;
export function loadNames(c: City) { for (const q of read()) { const b = c.blds.find((o) => nameless(o) && Math.hypot(o.cx - q.x, o.cz - q.z) < 2); if (b) put(b, q.name); } }
export function writeName(g: Game, b: Bld): Promise<void> {
  return new Promise((ok) => {
    const n = read().length, p = g.ui.panel(`<div class="phone" style="width:min(560px,100%);height:auto"><header><span>HOSTEL KA NAAM</span><button class="x">Rehne do</button></header><div class="body"><h3>Asli naam kya hai?</h3><input class="dua" maxlength="40" aria-label="Hostel ka naam" placeholder="Jaise board par likha hai"><button class="set go"><div><span>Board lagao</span><small>Isi browser mein save hoga</small></div></button>${n ? `<button class="set all"><div><span>Saare likhe naam copy karo</span><small>${n} naam, position ke saath</small></div></button>` : ''}</div></div>`), i = p.e.querySelector<HTMLInputElement>('.dua')!;
    const end = () => { p.close(); ok(); }, save = () => { const v = i.value.replace(/[|<>]/g, ' ').replace(/\s+/g, ' ').trim(); if (!v) return i.focus(); try { localStorage.setItem(KEY, JSON.stringify([...read(), { name: v, x: Math.round(b.cx * 10) / 10, z: Math.round(b.cz * 10) / 10 }])); } catch { g.ui.toast('Browser ne save nahi karne diya. Naam sirf abhi dikhega.', 'bad', 3000); } put(b, v); g.e.city.redo(b); g.a.fxs('ok'); g.ui.toast(`"${v}" ka board lag gaya`, 'good', 3000); end(); };
    i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); if (e.key === 'Escape') end(); }; i.onkeyup = (e) => e.stopPropagation(); p.e.querySelector<HTMLElement>('.go')!.onclick = save; p.e.querySelector<HTMLElement>('.x')!.onclick = end;
    const all = p.e.querySelector<HTMLElement>('.all'); if (all) all.onclick = async () => { const t = read().map((q) => `${q.name}, ${q.x}, ${q.z}`).join('\n'); try { await navigator.clipboard.writeText(t); g.ui.toast('Copy ho gaya. Paste karke bhej do.', 'good', 3000); } catch { g.ui.toast('Copy nahi hua', 'bad'); } };
    setTimeout(() => i.focus(), 60);
  });
}
