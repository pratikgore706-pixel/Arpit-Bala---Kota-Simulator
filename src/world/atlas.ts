import * as THREE from 'three';

/** All painted textures: signboards, hoardings, windows, railings and shop interiors. Everything is drawn here, coaching brands are changed on purpose. Real shop and hostel names are painted in boards.ts. */
const FB = '"Baloo 2","Baloo Dev",sans-serif', FR = '"Rozha One","Rozha Dev",serif', FK = 'Khand,"Khand Dev",sans-serif', FH = 'Kalam,"Kalam Dev",cursive';
export const FONT = FH; let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
export const tex = (c: HTMLCanvasElement, srgb = true, aniso = 8) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
function fit(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, px: number, font: string, weight = '') { let p = px; do { g.font = `${weight} ${p}px ${font}`; p -= 2; } while (g.measureText(s).width > w && p > 8); g.fillText(s, x, y); return p; }

export type SignKind = 'hostel' | 'coaching' | 'hotel' | 'food' | 'cafe' | 'gym' | 'medical' | 'hospital' | 'books' | 'kirana' | 'salon' | 'bank' | 'temple' | 'mobile' | 'cloth' | 'police' | 'mess' | 'xerox' | 'kachori' | 'shop';
// [kind, big line, small line, background, ink, style]
const SIGNS: [SignKind, string, string, string, string, number][] = [
  ['hostel', 'BOYS HOSTEL', 'Room available · AC / Non AC', '#0d3b8c', '#fff', 0], ['hostel', 'STUDENT PG', 'Single · Double sharing', '#7c1212', '#ffd95a', 0], ['hostel', 'GIRLS HOSTEL', 'Biometric entry · Warden 24×7', '#a3195b', '#fff', 0], ['hostel', 'HOSTEL', 'Khana · Laundry · Wi-Fi', '#1b5e20', '#fff', 0], ['hostel', 'ROOMS FOR STUDENTS', 'Room khali hai, andar poochhein', '#f7c600', '#8a0f0f', 1], ['hostel', 'BOYS PG', 'Ghar jaisa khana', '#e65100', '#fff', 0], ['hostel', 'STUDENTS RESIDENCY', 'Lift · Geyser · Wi-Fi', '#263238', '#7fffd4', 2], ['hostel', 'HOSTEL & PG', 'JEE · NEET students', '#4a148c', '#ffe082', 0], ['hostel', 'STUDENT HOSTEL', 'Study table ke saath', '#006064', '#fff', 0], ['hostel', 'छात्रावास', 'Boys only · Gate closes 10 PM', '#fff4d6', '#b71c1c', 1],
  ['coaching', 'AILAAN ADMISSIONS', 'CAREER INSTITUTE · Yahan sirf ailaan hota hai', '#0f7a3c', '#fff', 0], ['coaching', 'RIZZONANCE', 'Vibration with education', '#e04a12', '#fff', 0], ['coaching', 'COACHING CLASSES', 'JEE · NEET · Foundation', '#133f8f', '#ffe14d', 0], ['coaching', 'ACADEMY', 'JEE | NEET | Pre-Anxiety', '#5b2c83', '#fff', 0], ['coaching', 'INSTITUTE', 'Last hope since 2004', '#005b96', '#fff', 0], ['coaching', 'PHYSICS CLASSES', 'By Sir (ex-ex-AIR 7)', '#111', '#ff5252', 2],
  ['food', 'BHOJANALAYA', 'Pure Veg · भरपेट थाली ₹70', '#c62828', '#fff176', 0], ['food', 'MAGGI POINT', '14 tarah ki Maggi, ek hi swaad', '#ffca28', '#b71c1c', 1], ['food', 'PARATHA CORNER', 'Aloo · Pyaz · Regret', '#4e342e', '#ffcc80', 2], ['food', 'DOSA CORNER', 'South Indian by North Indian', '#1b5e20', '#ffeb3b', 0], ['food', 'FAST FOOD', 'Rolls · Momos · Loose motion free', '#212121', '#ff9100', 2],
  ['cafe', 'CAFE', 'Baithne ke paise alag', '#3e2723', '#ffe0b2', 2], ['cafe', 'CHAI STALL', 'Bas chai. Sutta aap laaye the.', '#bf360c', '#fff', 0], ['cafe', 'COLD COFFEE', 'Cold coffee, colder heart', '#263238', '#ff80ab', 2],
  ['gym', 'GYM', 'Pehle din free, dusre din dard', '#000', '#ff1744', 2], ['medical', 'MEDICAL STORE', 'ORS · Digene · Balm · Gyaan muft', '#fff', '#00796b', 1], ['medical', 'PHARMACY', '24 घंटे खुला (शटर गिरा है)', '#e8f5e9', '#c62828', 1], ['hospital', 'HOSPITAL', 'Emergency 24×7', '#fff', '#c62828', 1],
  ['books', 'PUSTAK BHANDAR', 'Old books at new price', '#f9a825', '#1a237e', 1], ['books', 'STATIONERY', 'Pen · Paper · Pressure', '#1565c0', '#fff', 0], ['books', 'BOOK SHOP', 'Short notes · Long EMI', '#6a1b9a', '#fff', 0],
  ['kirana', 'KIRANA STORE', 'उधार कल मिलेगा', '#ef6c00', '#fff', 0], ['kirana', 'GENERAL STORE', 'Bisleri nahi, Bisliri milegi', '#fff3e0', '#bf360c', 1], ['kirana', 'DAILY NEEDS', 'Doodh · Bread · Udhaar band', '#2e7d32', '#fff', 0],
  ['salon', 'HAIR SALOON', 'Fade ₹80 · Papa wali cutting ₹40', '#111', '#40c4ff', 2], ['salon', 'GENTS PARLOUR', 'Katega sabka', '#880e4f', '#fff', 0], ['bank', 'ATM', 'ATM · Balance: insufficient', '#0d47a1', '#fff', 0], ['bank', 'ATM 24 HOURS', 'ATM out of order since 2019', '#b71c1c', '#fff', 0],
  ['mobile', 'MOBILE REPAIR', 'Screen toota? Dil bhi jodte hain', '#0091ea', '#fff', 0], ['mobile', 'RECHARGE POINT', 'SIM · Data · Emotional support', '#d50000', '#fff', 0], ['cloth', 'READYMADE GARMENTS', 'Sale! Sale! Sale! (since 2014)', '#c2185b', '#fff', 0], ['cloth', 'T-SHIRT CORNER', 'AILAAN tshirt yahan milti hai', '#212121', '#76ff03', 2],
  ['mess', 'STUDENT MESS', 'Monthly · Tiffin bhi', '#2e7d32', '#fff59d', 0], ['mess', 'TIFFIN SERVICE', 'Garam khana, time par', '#d84315', '#fff', 0], ['mess', 'BHOJANALAYA & MESS', 'Sunday special thali', '#4a148c', '#ffd54f', 0], ['xerox', 'XEROX & PRINT', 'Notes · Spiral · Lamination', '#fdd835', '#b71c1c', 1], ['xerox', 'PHOTOCOPY ₹1', 'Handwritten notes (kisi aur ke)', '#fff', '#0d47a1', 1], ['xerox', 'PHOTOSTAT', 'Color · B/W · Lamination', '#0277bd', '#fff', 0],
  ['kachori', 'KACHORI', 'गरम कचौरी · Samosa', '#b71c1c', '#ffe082', 0], ['kachori', 'NAMKEEN', 'Hing se pyaar', '#ef6c00', '#fff', 0], ['shop', 'STORE', 'Jo nahi hai woh kal milega', '#37474f', '#ffd740', 0], ['shop', 'CYCLE REPAIR', 'Puncture · Hawa · Gossip', '#ffee58', '#212121', 1], ['shop', 'LAUNDRY', 'Moza akela aaye toh hum zimmedar nahi', '#0097a7', '#fff', 0], ['shop', 'MATTRESS SHOP', 'So jao, syllabus kal dekhenge', '#5d4037', '#fff', 0], ['shop', 'PROPERTY DEALER', 'Room · PG · Commission', '#f5f5f5', '#d84315', 1], ['shop', 'OPTICALS', 'Number badh gaya?', '#01579b', '#fff', 0],
  ['temple', 'मंदिर', 'Result ke din bheed rehti hai', '#ff8f00', '#7f0000', 1], ['police', 'KOTA POLICE CHOWKI', 'शिकायत पेटी', '#0d2b6b', '#fff', 0], ['hotel', 'GUEST HOUSE', 'Family rooms · Emotional lobby', '#311b92', '#ffe57f', 2], ['hotel', 'HOTEL', 'Couple ID proof mandatory', '#01579b', '#e1f5fe', 2],
  ['coaching', 'AILAAN · SANKALP', 'Building No. 1', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SAMARTH', 'Doubt counter 3rd floor', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SATYARTH', 'Test hall', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SABAL', 'Lift sirf teachers ke liye', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SAFALYA', 'Safalta ka pata nahi', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SUKALP', 'Batch 1 se batch 97 tak', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SAAVINAY', 'Vinay se baithiye', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SAMAYIK', 'Samay se aaiye', '#0f7a3c', '#fff', 0], ['coaching', 'AILAAN · SAAKAR', 'Sapne saakar, EMI bhi', '#0f7a3c', '#fff', 0], ['coaching', 'CITY MALL', 'Cinema · Food court · AC free hai', '#8f1d2c', '#ffe082', 0], 
];
export const signsOf = (k: string) => SIGNS.map((s, i) => [s, i] as const).filter(([s, i]) => s[0] === k && i < 60 && !/^AILAAN|^RIZZ/.test(s[1])).map(([, i]) => i);
export const signLit = (i: number) => SIGNS[i][5] === 2 || i % 3 !== 0;
export const SIGN_COLS = 4, SIGN_ROWS = 20;
/** Sign made for one particular building, or -1. */
export const signNamed = (n?: string) => (n ? SIGNS.findIndex((s) => s[1] === n) : -1);

/** One signboard: glossy flex, painted with a border, or neon letters. */
export function paintBoard(g: CanvasRenderingContext2D, W: number, H: number, a: string, b: string, bg: string, ink: string, st: number, i: number) {
  g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (st === 0) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,255,255,.18)'); q.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.globalAlpha = .9; g.fillRect(0, H - 34, W, 34); g.globalAlpha = 1; g.fillStyle = ink; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowOffsetY = 3; fit(g, a, W / 2, 50, W - 40, 66, i % 2 ? FK : FB, '800'); g.shadowColor = 'transparent'; g.fillStyle = bg; fit(g, b, W / 2, H - 15, W - 24, 24, FB, '700'); }
  else if (st === 1) { g.strokeStyle = ink; g.lineWidth = 7; g.strokeRect(8, 8, W - 16, H - 16); g.lineWidth = 2; g.strokeRect(16, 16, W - 32, H - 32); g.fillStyle = ink; fit(g, a, W / 2, 52, W - 60, 58, FR); g.fillStyle = '#222'; fit(g, b, W / 2, 96, W - 60, 24, FH, '700'); }
  else { g.strokeStyle = ink; g.lineWidth = 4; g.shadowColor = ink; g.shadowBlur = 16; g.strokeRect(9, 9, W - 18, H - 18); g.fillStyle = ink; fit(g, a, W / 2, 50, W - 50, 60, FB, '800'); fit(g, b, W / 2, 98, W - 50, 24, FH, '700'); }
}
export function signAtlas() {
  const W = 512, H = 128, [c, g] = cv(W * SIGN_COLS, H * SIGN_ROWS), [e, f] = cv(W * SIGN_COLS / 2, H * SIGN_ROWS / 2); f.fillStyle = '#000'; f.fillRect(0, 0, e.width, e.height);
  SIGNS.slice(0, SIGN_COLS * SIGN_ROWS).forEach(([, a, b, bg, ink, st], i) => {
    const x = (i % SIGN_COLS) * W, y = Math.floor(i / SIGN_COLS) * H; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    paintBoard(g, W, H, a, b, bg, ink, st, i);
    g.restore();
    // wear
    g.globalAlpha = .10; for (let k = 0; k < 26; k++) { g.fillStyle = pick(['#000', '#6b4a2a', '#fff']); g.fillRect(x + rnd() * W, y + rnd() * H, rnd() * 90, 1 + rnd() * 3); } g.globalAlpha = 1;
    f.globalAlpha = st === 2 ? 1 : st === 1 ? 0.28 : ink === '#fff' ? 0.62 : 0.45; if (signLit(i)) f.drawImage(c, x, y, W, H, x / 2, y / 2, W / 2, H / 2);
  });
  return { map: tex(c), emissive: tex(e) };
}

const BANNERS: [string, string, string, string, string][] = [
  ['AIR 1, 2, 3...', 'Sab humare hi hain. Photo mat maango.', 'AILAAN RESULT 2026', '#0f7a3c', '#ffea00'], ['PHASE-2 BATCH', 'Phase-1 miss kiya? Achha kiya.', 'RIZZONANCE', '#d84315', '#fff'], ['RUKO MAT!', 'Loose Motion Classes · Admissions open', '100% flow rate', '#0d47a1', '#ffeb3b'], ['TO-LET', 'Only vegetarian, bachelor, silent, invisible', '98XXX XXX07', '#fff8e1', '#b71c1c'],
  ['TOOFAN', 'Yeh ad nahi hai. Yeh warning hai.', 'धूम्रपान स्वास्थ्य के लिए हानिकारक है', '#3b0a0a', '#ffcc80'], ['DUMMY SCHOOL', 'Attendance hum sambhal lenge', 'CBSE se shayad affiliated', '#4a148c', '#fff'], ['REELBAAZ', 'Bas ek reel... phir padhunga', '3 ghante baad', '#111', '#ff4081'], ['CHETNA 125', 'Petrol nahi, papa ka paisa jalta hai', 'EMI ₹1,999', '#01579b', '#fff'],
];
export function bannerAtlas() {
  const W = 512, H = 256, [c, g] = cv(W * 4, H * 2);
  BANNERS.forEach(([a, b, d, bg, ink], i) => {
    const x = (i % 4) * W, y = (i >> 2) * H; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(255,255,255,${.03 + rnd() * .05})`; g.beginPath(); g.moveTo(W * .75, H * .4); const q = k * .7; g.lineTo(W * .75 + Math.cos(q) * 700, H * .4 + Math.sin(q) * 700); g.lineTo(W * .75 + Math.cos(q + .3) * 700, H * .4 + Math.sin(q + .3) * 700); g.fill(); }
    if (i === 0 || i === 1 || i === 2) for (let k = 0; k < 4; k++) { const px = 320 + k * 48, py = 60 + (k % 2) * 62; g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 27, 0, 7); g.fill(); g.fillStyle = pick(['#8d5a3b', '#a56b46', '#6f452c']); g.beginPath(); g.arc(px, py - 3, 12, 0, 7); g.fill(); g.beginPath(); g.ellipse(px, py + 22, 19, 13, 0, 3.14, 0); g.fillStyle = bg; g.fill(); g.fillStyle = '#1b1310'; g.beginPath(); g.arc(px, py - 7, 13, 3.14, 0); g.fill(); g.fillStyle = '#111'; g.font = `700 14px ${FB}`; g.textAlign = 'center'; g.fillText('AIR ' + pick(['1', '7', '42', '??', '9999']), px, py + 42); }
    if (i === 4) { g.fillStyle = '#eee'; g.save(); g.translate(400, 100); g.rotate(-.4); g.fillRect(-70, -9, 110, 18); g.fillStyle = '#d98b3a'; g.fillRect(-105, -9, 36, 18); g.fillStyle = '#ff5722'; g.fillRect(40, -9, 9, 18); g.restore(); }
    if (i === 7) { g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(360, 150, 26, 0, 7); g.moveTo(476, 150); g.arc(450, 150, 26, 0, 7); g.moveTo(360, 150); g.lineTo(400, 120); g.lineTo(440, 120); g.lineTo(450, 150); g.moveTo(430, 120); g.lineTo(425, 78); g.stroke(); }
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink; fit(g, a, 22, 72, i < 3 ? 280 : i === 4 || i === 7 ? 300 : 460, 92, FB, '800'); g.fillStyle = i === 3 ? '#222' : '#fff'; fit(g, b, 24, 148, i < 3 || i === 7 ? 290 : 460, 30, FB, '700'); g.fillStyle = ink; g.fillRect(0, H - 48, W, 48); g.fillStyle = bg; fit(g, d, 24, H - 22, W - 48, 32, FK, '700'); g.restore();
  });
  g.globalAlpha = .08; for (let k = 0; k < 300; k++) { g.fillStyle = pick(['#000', '#5b4326']); g.fillRect(rnd() * c.width, rnd() * c.height, 1 + rnd() * 3, rnd() * 70); }
  return tex(c);
}

/** 4x4 cells. Cells 0-7 dark windows, 8-15 the lit ones (emissive). */
export function windowAtlas() {
  const S = 256, [c, g] = cv(S * 4, S * 4), [e, f] = cv(S * 4, S * 4); f.fillStyle = '#000'; f.fillRect(0, 0, e.width, e.height);
  const frames = ['#5b4634', '#8c8f92', '#7a2e1d', '#2f4a45', '#a39a8a', '#4b3a2c', '#6d7378', '#35506b'];
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * S, y = (i >> 2) * S, on = i >= 8, k = i % 8, door = k === 3 || k === 6; g.save(); g.translate(x, y); f.save(); f.translate(x, y);
    const fr = frames[k]; g.fillStyle = fr; g.fillRect(0, 0, S, S); const n = door ? 2 : k % 3 === 0 ? 3 : 2, m = 14, w = (S - m * (n + 1)) / n;
    const warm = pick(['#ffc56b', '#fff0c8', '#ffe2a0', '#cfe4ff', '#ffb64d']);
    for (let p = 0; p < n; p++) {
      const wx = m + p * (w + m), wy = m, wh = S - 2 * m; const q = g.createLinearGradient(0, wy, 0, wy + wh);
      if (on) { q.addColorStop(0, warm); q.addColorStop(1, '#8a5a24'); } else { q.addColorStop(0, '#2c3a45'); q.addColorStop(.5, '#141b21'); q.addColorStop(1, '#0c1013'); }
      g.fillStyle = q; g.fillRect(wx, wy, w, wh); if (on) { f.fillStyle = q; f.fillRect(wx, wy, w, wh); }
      // curtain or wooden leaf
      if (k === 1 || k === 4 || (k === 7 && p === 0)) { for (const G of on ? [g, f] : [g]) { const cc = pick(['#8b2f3f', '#2f5f7a', '#6b5a2f', '#49703b']); for (let s = 0; s < w * (k === 7 ? 1 : .55); s += 7) { G.fillStyle = cc; G.globalAlpha = on ? .55 + .35 * Math.sin(s) : .7 + .3 * Math.sin(s * .9); G.fillRect(wx + (p ? w - s - 7 : s), wy, 7, wh); } G.globalAlpha = 1; } }
      if (k === 0 || k === 5) { g.fillStyle = fr; if (!on || p === 0) { g.fillRect(wx, wy, w, wh); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 4; for (let s = 0; s < 3; s++) g.strokeRect(wx + 7, wy + 8 + s * wh / 3, w - 14, wh / 3 - 14); if (on) { f.fillStyle = '#000'; f.fillRect(wx, wy, w, wh); } } }
    }
    if (on && (k === 2 || k === 1)) for (const G of [g, f]) { G.fillStyle = 'rgba(20,10,5,.92)'; const hx = 90 + rnd() * 70; G.beginPath(); G.arc(hx, 150, 21, 0, 7); G.fill(); G.beginPath(); G.ellipse(hx, 220, 44, 52, 0, 3.14, 0); G.fill(); G.fillRect(hx - 80, 214, 170, 42); }
    if (on && k === 6) for (const G of [g, f]) { G.fillStyle = 'rgba(30,15,8,.8)'; G.fillRect(150, 30, 60, 6); for (let s = 0; s < 4; s++) G.fillRect(152 + s * 15, 36, 11, 26 + 12 * rnd()); }
    // grill bars
    g.strokeStyle = 'rgba(18,14,12,.85)'; g.lineWidth = 3; if (!door) { for (let s = 30; s < S; s += 30) { g.beginPath(); g.moveTo(s, 6); g.lineTo(s, S - 6); g.stroke(); } g.beginPath(); g.moveTo(6, S * .33); g.lineTo(S - 6, S * .33); g.moveTo(6, S * .66); g.lineTo(S - 6, S * .66); g.stroke(); if (on) { f.fillStyle = '#000'; for (let s = 30; s < S; s += 30) f.fillRect(s - 1.5, 6, 3, S - 12); } }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, S, 7); g.restore(); f.restore();
  }
  return { map: tex(c), emissive: tex(e) };
}

/** 4x2 railing and grill designs with alpha. */
export function railAtlas() {
  const S = 256, [c, g] = cv(S * 4, S * 2); g.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    g.save(); g.beginPath(); g.rect((i % 4) * S, (i >> 2) * S, S, S); g.clip(); g.translate((i % 4) * S, (i >> 2) * S); g.strokeStyle = g.fillStyle = ['#2b2724', '#7f8386', '#3a2a20', '#d8d2c4', '#1f3a4a', '#6b2b1c', '#2e2e2e', '#9a7b32'][i]; g.lineWidth = 7;
    const v = (n: number, y0 = 0, y1 = S) => { for (let k = 0; k < n; k++) { const x = (k + .5) * S / n; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); } }, h = (y: number, lw = 10) => { g.fillRect(0, y - lw / 2, S, lw); };
    h(8, 16); h(S - 10, 12);
    if (i === 0) v(9); else if (i === 1) { h(70); h(130); h(190); v(2); } else if (i === 2) { v(8); for (let k = 0; k < 8; k++) { g.beginPath(); g.arc((k + .5) * 32, 128, 13, 0, 7); g.stroke(); } } else if (i === 3) { for (let k = 0; k < 4; k++) { const x = k * 64 + 32; g.beginPath(); g.moveTo(x - 9, 20); g.bezierCurveTo(x - 34, 90, x - 5, 130, x - 20, 240); g.lineTo(x + 20, 240); g.bezierCurveTo(x + 5, 130, x + 34, 90, x + 9, 20); g.fill(); } }
    else if (i === 4) { g.lineWidth = 6; for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32 + 128, S); g.moveTo(k * 32 + 128, 0); g.lineTo(k * 32, S); g.stroke(); } } else if (i === 5) { v(6); h(60, 7); for (let k = 0; k < 6; k++) { g.beginPath(); g.arc((k + .5) * S / 6, 38, 14, 0, 7); g.stroke(); } } else if (i === 6) { v(12); h(128, 7); } else { v(4); g.lineWidth = 5; for (let k = 0; k < 4; k++) { const x = k * 64 + 64; g.beginPath(); g.arc(x, 90, 26, 0, 7); g.stroke(); g.beginPath(); g.arc(x, 170, 26, 0, 7); g.stroke(); } }
    g.restore();
  }
  return tex(c);
}

/** 4x4 shop interiors seen from the street. */
export const INTERIOR: Record<string, number> = { kirana: 0, food: 1, books: 2, medical: 3, mobile: 4, cloth: 5, salon: 6, cafe: 7, xerox: 8, mess: 9, gym: 10, shop: 11, kachori: 12, bank: 13, hostel: 14, coaching: 15 };
export function interiorAtlas() {
  const S = 256, [c, g] = cv(S * 4, S * 4);
  const shelf = (cols: string[], rows: number, w0: number, w1: number) => { for (let r = 0; r < rows; r++) { const y = 26 + r * (170 / rows), h = 170 / rows - 8; g.fillStyle = '#5a4634'; g.fillRect(0, y + h, S, 5); for (let x = 4; x < S - 6;) { const w = w0 + rnd() * (w1 - w0), hh = h * (.6 + .4 * rnd()); g.fillStyle = pick(cols); g.fillRect(x, y + h - hh, w - 1.5, hh); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 2, y + h - hh * .7, w - 6, hh * .2); x += w; } } };
  const counter = (col: string) => { g.fillStyle = col; g.fillRect(0, 200, S, 56); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 200, S, 5); };
  const wall = ['#d9d2bd', '#c9b78f', '#cfd8d4', '#e6efec', '#c9d6e6', '#e3d5dc', '#bfd5d8', '#a5815d', '#ddd6b0', '#cdd3ae', '#4a4a50', '#cbbfa8', '#e0c08a', '#dfe5ec', '#cdbf9f', '#d5e3d8'];
  for (let i = 0; i < 16; i++) {
    g.save(); g.beginPath(); g.rect((i % 4) * S, (i >> 2) * S, S, S); g.clip(); g.translate((i % 4) * S, (i >> 2) * S); g.fillStyle = wall[i]; g.fillRect(0, 0, S, S);
    const bright = ['#d32f2f', '#fbc02d', '#1976d2', '#388e3c', '#f57c00', '#7b1fa2', '#fff', '#00838f'];
    if (i === 0) { shelf(bright, 5, 8, 18); counter('#7a4a2a'); } if (i === 1) { shelf(['#cfd8dc', '#90a4ae', '#b0bec5'], 2, 20, 40); counter('#8d8d8d'); g.fillStyle = '#ff8f00'; g.fillRect(140, 184, 60, 18); }
    if (i === 2) { shelf(['#b71c1c', '#0d47a1', '#1b5e20', '#f9a825', '#4a148c', '#eee'], 5, 5, 10); counter('#5d4037'); } if (i === 3) { shelf(['#fff', '#e3f2fd', '#ffcdd2', '#c8e6c9', '#fff9c4'], 6, 7, 14); counter('#e0e0e0'); g.fillStyle = '#c62828'; g.fillRect(112, 6, 32, 10); g.fillRect(123, -4, 10, 30); }
    if (i === 4) { shelf(['#111', '#333', '#e91e63', '#03a9f4', '#eee'], 4, 14, 20); counter('#263238'); } if (i === 5) { for (let r = 0; r < 2; r++) for (let x = 8; x < 246; x += 17) { g.fillStyle = pick(bright); g.fillRect(x, 24 + r * 90, 14, 72); } counter('#6d4c41'); }
    if (i === 6) { g.fillStyle = '#90a4ae'; g.fillRect(16, 40, 100, 90); g.fillRect(140, 40, 100, 90); g.fillStyle = '#eceff1'; g.fillRect(22, 46, 88, 78); g.fillRect(146, 46, 88, 78); g.fillStyle = '#b71c1c'; g.fillRect(40, 160, 56, 60); g.fillRect(164, 160, 56, 60); } if (i === 7) { g.fillStyle = '#3e2723'; g.fillRect(0, 0, S, 60); g.fillStyle = '#ffe0b2'; g.font = `700 26px ${FH}`; g.fillText('chai ₹10', 20, 40); g.fillText('kaafi ₹90', 135, 40); counter('#4e342e'); g.fillStyle = '#fff'; for (let x = 20; x < 110; x += 18) g.fillRect(x, 188, 11, 13); }
    if (i === 8) { g.fillStyle = '#eceff1'; g.fillRect(20, 110, 90, 100); g.fillStyle = '#455a64'; g.fillRect(16, 96, 98, 20); g.fillStyle = '#69f0ae'; g.fillRect(86, 120, 16, 8); shelf(['#fff', '#eee', '#ddd'], 3, 30, 40); g.fillStyle = '#eceff1'; g.fillRect(20, 120, 90, 90); g.fillStyle = '#37474f'; g.fillRect(16, 108, 98, 18); counter('#90a4ae'); } if (i === 9) { for (let k = 0; k < 3; k++) { g.fillStyle = '#8d6e63'; g.fillRect(10 + k * 84, 170, 70, 10); g.fillStyle = '#e53935'; g.fillRect(20 + k * 84, 190, 18, 30); g.fillRect(52 + k * 84, 190, 18, 30); } g.fillStyle = '#4e342e'; g.fillRect(80, 40, 96, 60); g.fillStyle = '#fff'; g.font = `700 20px ${FB}`; g.fillText('Aaj: Lauki', 86, 66); g.fillText('Kal: Lauki', 86, 90); }
    if (i === 10) { g.fillStyle = '#b71c1c'; g.fillRect(0, 90, S, 12); g.strokeStyle = '#ddd'; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 150); g.lineTo(216, 150); g.stroke(); g.fillStyle = '#111'; g.fillRect(48, 118, 14, 64); g.fillRect(194, 118, 14, 64); } if (i === 11) { shelf(bright, 4, 16, 30); counter('#795548'); }
    if (i === 12) { shelf(['#f57c00', '#ffb300', '#ffd54f'], 3, 22, 34); counter('#b71c1c'); g.fillStyle = '#e0913a'; for (let k = 0; k < 26; k++) { g.beginPath(); g.arc(30 + (k % 13) * 16, 196 - Math.floor(k / 13) * 11, 9, 0, 7); g.fill(); } } if (i === 13) { g.fillStyle = '#1565c0'; g.fillRect(80, 50, 96, 160); g.fillStyle = '#90caf9'; g.fillRect(96, 80, 64, 44); }
    if (i === 14) { g.fillStyle = '#8d6e63'; g.fillRect(150, 60, 70, 150); g.fillStyle = '#5d4037'; g.fillRect(20, 160, 90, 60); g.fillStyle = '#222'; g.fillRect(40, 70, 60, 40); } if (i === 15) { g.fillStyle = '#1b5e20'; g.fillRect(30, 40, 196, 90); g.fillStyle = '#fff'; g.font = `700 20px ${FH}`; g.fillText('F = ma (mostly)', 50, 80); g.fillStyle = '#6d4c41'; for (let k = 0; k < 4; k++) g.fillRect(20 + k * 58, 180, 44, 30); }
    const q = g.createRadialGradient(128, 60, 10, 128, 110, 210); q.addColorStop(0, 'rgba(255,240,200,.35)'); q.addColorStop(1, 'rgba(20,10,0,.62)'); g.fillStyle = q; g.fillRect(0, 0, S, S); g.restore();
  }
  return tex(c);
}

const ADS: [string, string, string, string, string][] = [
  ['हाथी छाप सरिया', 'टूटेगा नहीं, झुकेगा नहीं', '#1c4e9c', '#ffe45c', 'elephant'], ['गुप्त सलाह', 'डॉ. शक्ति कपूरिया · शर्माइए मत, आइए मत', '#f0c419', '#a3130f', 'dot'], ['LAUKI GHEE', 'Mess walon ki pehli pasand', '#2c7a45', '#fff6d0', 'leaf'], ['रामू कूलर हाउस', 'AC jaisi thand, AC jaisa bill nahi', '#d8dfd8', '#17447a', 'grid'],
  ['बाबा सीमेंट', 'दीवार भी पास, बेटा भी पास', '#b5312a', '#ffffff', 'dot'], ['AILAAN', 'Yahan peshab karna mana hai. AIR 1 bhi nahi.', '#0f7a3c', '#ffffff', 'dot'], ['TOOFAN AGARBATTI', 'Sutte ki badbu ka ek hi ilaaj', '#5a2a82', '#ffd54a', 'leaf'], ['खानदानी शफाखाना', 'दादा से चला आ रहा है (इलाज जारी है)', '#e9e2c9', '#b0231c', 'dot'],
];
/** Hand-painted adverts for blank house walls, faded and chipped. */
export function wallAdAtlas() {
  const W = 512, H = 256, [c, g] = cv(W * 2, H * 4);
  ADS.forEach(([a, b, bg, ink, ic], i) => {
    g.save(); g.translate((i % 2) * W, (i >> 1) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = bg; g.fillRect(7, 7, W - 14, H - 14); g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(20, 20, W - 40, H - 40); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (ic === 'elephant') { g.beginPath(); g.ellipse(82, 122, 36, 27, 0, 0, 7); g.ellipse(118, 108, 19, 19, 0, 0, 7); g.fill(); g.fillRect(56, 130, 13, 38); g.fillRect(92, 130, 13, 38); g.lineWidth = 8; g.beginPath(); g.moveTo(134, 112); g.quadraticCurveTo(142, 140, 132, 158); g.stroke(); } else if (ic === 'leaf') { g.beginPath(); g.ellipse(82, 120, 18, 48, 0.5, 0, 7); g.fill(); g.lineWidth = 6; g.beginPath(); g.moveTo(104, 78); g.quadraticCurveTo(112, 60, 128, 62); g.stroke(); } else if (ic === 'grid') { g.strokeRect(50, 74, 76, 92); for (let k = 0; k < 6; k++) g.fillRect(58, 84 + k * 13, 60, 5); } else { g.beginPath(); g.arc(86, 120, 36, 0, 7); g.fill(); g.fillStyle = bg; g.font = `800 40px ${FB}`; g.fillText(a[0] === 'ग' ? '?' : '₹', 86, 124); g.fillStyle = ink; }
    fit(g, a, 312, 104, 330, 84, FB, '800'); fit(g, b, W / 2, 200, W - 76, 34, FH, '700');
    g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 260; k++) { g.globalAlpha = 0.25 + rnd() * 0.75; const r = rnd(), x = r < 0.5 ? rnd() * W : r < 0.75 ? rnd() * 22 : W - rnd() * 22, y = rnd() < 0.4 ? H - rnd() * 40 : rnd() * H; g.beginPath(); g.ellipse(x, y, 1 + rnd() * 7, 1 + rnd() * 4, rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 0.16; for (let k = 0; k < 60; k++) g.fillRect(rnd() * W, 0, 1 + rnd() * 5, H * rnd()); g.restore();
  });
  return tex(c);
}
