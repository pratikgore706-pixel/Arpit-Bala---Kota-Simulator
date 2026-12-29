import { h } from '../ui/ui';
import type { Game } from './game';
import { get, put } from './state';

export type Who = 'ira' | 'golu' | 'mummy' | 'papa' | 'vicky' | 'pappu' | 'warden';
type Msg = { me?: 1; t: string; at: string };
/** A quick reply: what Arpit writes, and one of the answers he may get. `act` does something in the game as well. */
type Reply = { t: string; a: string[][]; act?: 'come' | 'paise' };
type Contact = { name: string; pic: string; col: string; sub: string; say: Reply[]; emo: Record<string, string[]>; any: string[] };
const R = Math.random, pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)], KEY = 'sbh-chat', MAX = 40;
/** The row of emojis under every chat. */
const ROW = ['😘', '💋', '❤️', '😂', '🥺', '🔥', '🙏'];
const BOOK: Record<Who, Contact> = {
  ira: { name: 'Ira', pic: '👩🏻', col: '#d6246e', sub: 'Gulmohar Girls PG', any: ['😏', 'Haan haan. 😌', 'Pagal. ❤️'], say: [
    { t: 'Neeche aa jao na 😘', act: 'come', a: [['Itni jaldi? 🙈', '2 minute. Matlab 10. 💄'], ['Warden so rahi hai 🤫', 'Aa rahi hoon ❤️']] },
    { t: 'Kya kar rahi ho? 👀', a: [['Tumhari last seen dekh rahi thi 😌'], ['Machine theek kar rahi hoon 🔧', 'Aur tum? Padhai ya drama? 😂'], ['Tumhare liye notes chhaap rahi hoon 📚', '₹1 per page. Pyaar free. 💕']] },
    { t: 'Miss you 🥺', a: [['Kal hi toh mile the 😂', '...miss you too ❤️'], ['Itna miss karte ho toh neeche khade ho jao 😏'], ['Aww 🥺', 'Ek jhappi udhaar rahi 🤗']] },
    { t: 'Aaj bahut sundar lag rahi thi 😍', a: [['Aaj? Kal nahi lagi thi? 🤨', 'Mazaak kar rahi hoon 😂❤️'], ['Line purani hai 😌', 'Par phir se bolo 🙈']] },
    { t: 'Ek meme bhejo 😂', a: [['Tumhari rank 📉😂'], ['"Kal se padhunga" 🤡', 'Tumhari biography hai ye 😂'], ['Sheesha dekh lo 🪞😂']] },
    { t: 'Good night 🌙', a: [['Good night 😘', 'Sapne mein syllabus mat laana 🌙'], ['So jao. 27 ke ho, 17 ke nahi 😂❤️']] },
  ], emo: { '😘': ['😘😘', 'Itni door se? 😏', 'Warden ne screen dekh li 🙈'], '💋': ['🙈🙈🙈', 'Screen ganda kar diya 😂💋', '💋'], '❤️': ['❤️', 'Sirf ek? 😤', '❤️❤️❤️'], '😂': ['Kya hua, rank yaad aa gayi? 😂', '😂😂'], '🥺': ['Aww. Kya hua? 🥺', 'Aa jaun neeche? 🤗'], '🔥': ['Pata hai 💅', '🔥? Pani daalo. Exam hai. 😂'], '🙏': ['Main mandir hoon kya? 😂', 'Khush raho beta 🙏😂'] } },
  golu: { name: 'Golu', pic: '👦🏽', col: '#ef8b1d', sub: 'Room 302', any: ['Haan bhaiya 😅', 'Bhaiya aap legend ho 🙌'], say: [
    { t: 'Kahan hai tu? 🤨', a: [['Bed ke neeche 😰', 'Warden ginti kar raha hai'], ['Mess mein bhaiya', 'Lauki dekh ke wapas aa raha hoon 😭']] },
    { t: 'Aaj mess mein kya hai? 🍛', a: [['Lauki 🥒'], ['Special hai bhaiya ✨', 'Lauki. Par gol kaati hai. 🥒']] },
    { t: 'Ek joke suna 😂', a: [['Meri rank! 😂', '...bhaiya haso na 😢'], ['Physics ne Chemistry se kaha', 'Hamare beech reaction nahi hai 😂😂😂']] },
    { t: 'Notes bhej 📚', a: [['Bhej diye 📚', 'Bas peeche kachori ka daag hai 😅'], ['Bhaiya notes toh aapke hi the 😳']] },
  ], emo: { '😘': ['Bhaiya galat chat! 😳', 'Ira didi wali chat upar hai 😂'], '💋': ['BHAIYA 😱', 'Main block kar raha hoon 😭'], '❤️': ['❤️ bhaiya ke liye jaan 🫡'], '🔥': ['Samosa? 🔥🥟'] } },
  mummy: { name: 'Mummy', pic: '👩🏽', col: '#7b3fa0', sub: 'Khana khaya?', any: ['Khush raho beta 🌹🙏', 'Khana time pe khana 🍛'], say: [
    { t: 'Kha liya mummy 🍛', a: [['Kya khaya? 📸', 'Photo bhejo'], ['Jhoot mat bol 🤨', 'Awaaz se pata chalta hai. Message mein bhi.']] },
    { t: 'Padh raha hoon 📖', a: [['Shabash beta 🌹🌹🌹', 'Aankhon ko aaram dena'], ['Toh phone mein kya kar raha hai? 🤨']] },
    { t: 'Miss you mummy ❤️', a: [['🥹❤️', 'Diwali par kheer banaungi'], ['Ro mat pagal 😢❤️', 'Main bhi']] },
    { t: 'Paise bhej do 🥺', act: 'paise', a: [['₹100 bhej diye. Papa ko mat batana 🤫']] },
  ], emo: { '😘': ['😘 Mera baccha', 'Muh dho ke bhej 😂'], '💋': ['Ye kisko bhejna tha? 🤨', 'Beta ye galti se aaya hai na?'], '🙏': ['Jai Mata Di 🙏🌹', 'Good morning 🌹🙏🌞'], '❤️': ['❤️🌹', 'Itna pyaar? Kitne paise chahiye? 🤨'] } },
  papa: { name: 'Papa', pic: '👨🏽', col: '#1565c0', sub: '2 missed call', any: ['Hmm.', '👍', 'Ok.'], say: [
    { t: 'Namaste papa 🙏', a: [['Hmm.'], ['👍']] }, { t: 'Is baar pakka hoga 📈', a: [['Pichhli baar bhi pakka tha.'], ['Hmm.', '...', 'Dhyan rakhna apna.']] }, { t: 'Paise khatam 💸', a: [['ATM dekho.'], ['Kal hi toh bheje the.', 'Theek hai. ATM dekho.']] },
  ], emo: { '😘': ['Galat number.'], '💋': ['Ye kya hai.', 'Mummy ko dikha raha hoon.'], '❤️': ['👍', 'Hmm. ...Tum bhi.'], '😂': ['Isme hasne ki kya baat hai.'] } },
  vicky: { name: 'Vicky', pic: '💪🏽', col: '#2e7d32', sub: 'At the gym', any: ['Bhai 💪', 'Protein pi ke baat karte hain 🥛'], say: [
    { t: 'Gym chal raha hai? 💪', a: [['Bhai aaj leg day tha 🦵', 'Lift se neeche aa raha hoon 😭'], ['Chest day 🏋️', 'Aur kal bhi chest day. Hamesha chest day.']] },
    { t: 'Party kab? 🎉', a: [['Jab Golu ke paise aayein 😂'], ['Aaj! 🎉', 'Matlab kal. Test hai na. 😭']] }, { t: 'Ira ko kaise impress karun? 🥺', a: [['Bhai deadlift 🏋️'], ['Sun lo uski baat. Aur bas. 🧠', 'Haan mujhe bhi pata hai ye sab 😌']] },
  ], emo: { '😘': ['Bhai main straight hoon 😂', 'Bhai? 😳'], '💋': ['Screenshot le liya 😂📸'], '🔥': ['🔥🔥💪'] } },
  pappu: { name: 'Pappu Bhaiya', pic: '☕', col: '#b0452e', sub: 'Tapri khuli hai', any: ['Aao, chai chadhi hai ☕', 'Gyaan chalu hai 😌'], say: [
    { t: 'Chai ready hai? ☕', a: [['Hamesha ☕', '₹10 leke aana'], ['Bas ubaal aa raha hai 🔥☕']] }, { t: 'Udhaar milega? 🥺', a: [['Udhaar band hai 🚫', 'Gyaan chalu hai'], ['Pichhle saal ke ₹340 baaki hain 🧾']] }, { t: 'Koi gyaan do 🙏', a: [['Beta, rank aati jaati hai', 'Khaansi reh jaati hai 😌'], ['Jo chai thandi ho jaye use garam karte hain', 'Fenkte nahi. Samjhe? ☕❤️']] },
  ], emo: { '😘': ['Chai pi ke so jao beta 😂'], '💋': ['Beta ye tapri hai 😳'], '❤️': ['❤️☕'] } },
  warden: { name: 'Warden Tomar', pic: '👮🏽', col: '#5a4c34', sub: 'Dekh raha hoon', any: ['Rules padho. 📋', 'Das baje gate band. 🔒'], say: [
    { t: 'Sir gate khol do 🙏', a: [['Nahi. 🔒'], ['Kitne baje hain? 🕙', 'Jo time dikh raha hai, wahi jawab hai.']] }, { t: 'Sir paani nahi aa raha 🚿', a: [['Kal aayega.', 'Ye kal bhi bola tha. 😐'], ['Chambal paas mein hai. 🏞️']] },
  ], emo: { '😘': ['302 khaali karo. 😡'], '💋': ['Papa ka number do. 📞😡'], '❤️': ['...', 'Kisi ko dikhana mat ye message. ❤️'], '😂': ['Kaun hasa? 😡'] } },
};
/** Messages that come in by themselves while roaming. `from, to` are hours of the day. */
const POST: [Who, number, number, string[]][] = [
  ['mummy', 5, 10, ['Good morning beta 🌹🙏🌞']], ['mummy', 12, 15, ['Khana khaya? 🍛']], ['mummy', 20, 24, ['Jaldi so jaana beta 🌙', 'Doodh pi lena 🥛']], ['papa', 8, 22, ['Hmm.']], ['papa', 8, 22, ['Padhai?']],
  ['golu', 0, 5, ['Bhaiya jaag rahe ho? 👀', 'Maggi? 🍜']], ['golu', 11, 23, ['Bhaiya warden aapko dhoondh raha hai 😰']], ['golu', 10, 23, ['Bhaiya 1 pani puri extra mili 😭❤️']], ['vicky', 6, 22, ['Bhai arm dekh 💪📸']], ['pappu', 5, 24, ['Nayi chai patti aayi hai ☕✨']], ['warden', 21, 24, ['Gate 10 baje band. 🔒']],
  ['ira', 6, 11, ['Good morning ☀️😘', 'Uthe ya abhi bhi sapna chal raha hai?']], ['ira', 12, 18, ['Machine phir atki 😩', 'Tumhari yaad aayi. Tum bhi atakte ho 😂❤️']], ['ira', 18, 24, ['Mausam dekha? 🌙', 'Koi neeche bula hi nahi raha 🙄']], ['ira', 0, 5, ['Neend nahi aa rahi 🥺', 'Tum bhi jaag rahe ho na? 👀']],
];

/** Arpit's messages: quick replies, emojis, and people who write by themselves. Kept in this browser. */
export class Chat {
  private m: Partial<Record<Who, Msg[]>> = {}; private un: Partial<Record<Who, number>> = {}; private open: { who: Who; draw: () => void; el: HTMLElement } | null = null; private typing = new Set<Who>(); private next = 150; private warm: Partial<Record<Who, number>> = {}; private last: Partial<Record<Who, string>> = {};
  constructor(private g: Game) {
    const o = get<{ m?: Record<string, Msg[]>; un?: Record<string, number> }>(KEY); if (o && typeof o === 'object') for (const k of Object.keys(BOOK) as Who[]) { const l = o.m?.[k]; if (Array.isArray(l)) this.m[k] = l.filter((q) => typeof q?.t === 'string' && typeof q.at === 'string').slice(-MAX); const u = o.un?.[k]; if (typeof u === 'number' && u > 0) this.un[k] = Math.min(99, Math.floor(u)); }
  }
  /** A new story starts with an empty phone. */
  reset() { this.m = {}; this.un = {}; this.warm = {}; this.keep(); }
  private keep() { put(KEY, { m: this.m, un: this.un }); }
  private get cold() { return this.g.s.flags.ira === 2 && !this.g.love.thaw; }
  private people(): Who[] { return (Object.keys(BOOK) as Who[]).filter((k) => k !== 'ira' || this.g.met); }
  unread() { return this.people().reduce((a, k) => a + (this.un[k] ?? 0), 0); }
  private clock() { const s = this.g.s, H = Math.floor(s.hour), M = Math.floor((s.hour % 1) * 60); return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; }
  private add(who: Who, t: string, me = false) { const l = (this.m[who] ??= []); l.push(me ? { me: 1, t, at: this.clock() } : { t, at: this.clock() }); if (l.length > MAX) l.shift(); }
  /** Somebody writes. Shows a banner unless that chat is open. */
  push(who: Who, lines: string | string[]) {
    const { g } = this, l = Array.isArray(lines) ? lines : [lines]; if (this.open && !this.open.el.isConnected) this.open = null; if (who === 'ira' && !g.met) return; for (const t of l) this.add(who, t); g.a.fxs('ding', 0.6);
    if (this.open?.who === who) this.open.draw(); else { this.un[who] = (this.un[who] ?? 0) + l.length; if (!this.open) g.ui.toast(`💬 ${BOOK[who].name}: ${l[l.length - 1]}`, '', 4200); this.open?.draw(); } this.keep();
  }
  /** Writes later, if nothing has made it pointless by then. */
  later(who: Who, secs: number, lines: string[], ok: () => boolean = () => true) { setTimeout(() => { if (ok() && this.g.started) this.push(who, lines); }, secs * 1000); }
  update(dt: number) {
    const { g } = this; if (!g.free || !g.started || g.busy || g.ui.modal || g.cops.length || g.arms.on || g.fight.foes.length || g.P.auto) return; if ((this.next -= dt) > 0) return; this.next = 200 + R() * 160;
    const H = g.s.hour, l = POST.filter(([w, a, b, t]) => H >= a && H < b && this.last[w] !== t[0] && (w !== 'ira' || (g.met && !this.cold && g.love.state === 'home'))); if (!l.length) return; const [w, , , t] = pick(l); this.last[w] = t[0]; this.push(w, t);
  }
  // ---------- on the phone
  /** The list of chats, or one of them. `close` puts the phone away. */
  screen(B: HTMLElement, close: () => void, back: () => void) { this.list(B, close, back); }
  private btn(B: HTMLElement, f: () => void) { const b = h<HTMLButtonElement>('<button class="btn" style="font-size:16px;padding:5px 16px 4px">Peeche</button>'); b.onclick = f; B.append(b); }
  private list(B: HTMLElement, close: () => void, back: () => void) {
    const draw = () => { if (!B.isConnected) { this.open = null; return; } B.innerHTML = '<h3>Chat 💬</h3><div class="list chats"></div>'; const L = B.lastElementChild!; for (const k of this.people()) { const c = BOOK[k], l = this.m[k], q = l?.[l.length - 1], u = this.un[k] ?? 0, e = h('<button><i></i><div><b></b><small></small></div><em></em></button>'); const i = e.querySelector('i')!; i.textContent = c.pic; i.style.background = c.col; e.querySelector('b')!.textContent = c.name; e.querySelector('small')!.textContent = this.typing.has(k) ? 'typing...' : q ? (q.me ? 'Tum: ' : '') + q.t : c.sub; const n = e.querySelector('em')!; if (u) n.textContent = String(u); else n.remove(); e.onclick = () => this.thread(k, B, close, back); L.append(e); } this.btn(B, () => { this.open = null; back(); }); };
    this.open = { who: '' as Who, draw, el: B }; draw();
  }
  private status(k: Who) { const s = this.g.love.state; if (this.typing.has(k)) return 'typing...'; if (k !== 'ira') return BOOK[k].sub; return this.cold ? 'last seen: bahut pehle' : s === 'with' || s === 'ride' ? 'tumhare saath 💕' : s === 'home' ? 'online' : 'neeche aa rahi hai 💄'; }
  private thread(k: Who, B: HTMLElement, close: () => void, back: () => void) {
    const { g } = this, c = BOOK[k]; B.innerHTML = '<div class="chat"><header><i></i><div><b></b><small></small></div></header><div class="log"></div><div class="emos"></div><div class="quick"></div></div>'; const i = B.querySelector<HTMLElement>('i')!, log = B.querySelector<HTMLElement>('.log')!, E = B.querySelector('.emos')!, Q = B.querySelector('.quick')!; i.textContent = c.pic; i.style.background = c.col; B.querySelector('b')!.textContent = c.name;
    const draw = () => { if (!log.isConnected) { this.open = null; return; } if (this.un[k]) { delete this.un[k]; this.keep(); } B.querySelector('.chat small')!.textContent = this.status(k); log.innerHTML = ''; const l = this.m[k] ?? []; if (!l.length) log.append(h('<p class="none">Pehla message bhejo 👋</p>')); for (const q of l) { const e = h('<p><span></span><small></small></p>'); e.classList.toggle('me', !!q.me); e.classList.toggle('solo', /^(\p{Extended_Pictographic}|\uFE0F|\u200D|\p{Emoji_Modifier}){1,8}$/u.test(q.t)); e.querySelector('span')!.textContent = q.t; e.querySelector('small')!.textContent = q.at + (q.me ? (k === 'ira' && this.cold ? ' ✓' : ' ✓✓') : ''); log.append(e); } if (this.typing.has(k)) log.append(h('<p class="dots"><span><i></i><i></i><i></i></span></p>')); log.scrollTop = log.scrollHeight; };
    for (const q of ROW) { const b = h<HTMLButtonElement>('<button></button>'); b.textContent = q; b.setAttribute('aria-label', `${q} bhejo`); b.onclick = () => this.send(k, q, [pick(c.emo[q] ?? c.any)]); E.append(b); }
    for (const q of c.say) { if (q.act === 'come' && (!g.free || g.love.state !== 'home' || this.cold)) continue; const b = h<HTMLButtonElement>('<button></button>'); b.textContent = q.t; b.onclick = () => { if (q.act === 'come' && !g.love.may()) { close(); return; } this.send(k, q.t, this.answer(k, q), q.act === 'come' ? () => { close(); g.love.invite(); } : undefined); }; Q.append(b); }
    this.btn(B, () => this.list(B, close, back)); this.open = { who: k, draw, el: log }; draw();
  }
  private answer(k: Who, q: Reply) { const { g } = this; if (q.act === 'paise') { if (!g.pocket()) return ['Abhi toh bheje the beta 🤨', 'Thoda ruk ja']; g.gain({ cash: 100 }); } return pick(q.a); }
  /** Arpit's message goes out, the dots move, the answer comes. */
  private send(k: Who, t: string, a: string[], then?: () => void) {
    const { g } = this; if (this.typing.has(k)) return; this.add(k, t, true); this.keep(); g.a.fxs('click'); this.last[k] = '';
    if (k === 'ira') { const s = g.love.state; if (s === 'with' || s === 'ride') a = [pick(['Main saamne khadi hoon, pagal 😂', 'Phone rakho. Mujhe dekho. 😌❤️', 'Bol ke bhi bata sakte ho 🙄😂'])]; else if (this.cold) a = [pick(['Hmm.', '👍', 'Padh lo.', 'Kaun?'])]; }
    this.typing.add(k); this.open?.draw(); let w = 500; a.forEach((q, i) => { w += 500 + Math.min(1300, q.length * 28); setTimeout(() => { if (i === a.length - 1) this.typing.delete(k); this.push(k, q); }, w); });
    // kind words help, but not over and over
    if ((this.warm[k] ?? -1e9) < g.e.time - 90) { this.warm[k] = g.e.time; if (k === 'ira' && !this.cold) g.gain({ ira: 1, josh: 3 }, false); else if (k !== 'warden') g.gain({ josh: 2 }, false); } if (then) setTimeout(then, w + 900);
  }
}
