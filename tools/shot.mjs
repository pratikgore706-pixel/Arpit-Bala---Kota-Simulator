// node tools/shot.mjs script.js  -- runs a page script and saves what it asks for: window.save(name) after a frame
import { chromium } from 'playwright'; import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2], 'utf8'), url = process.env.URL || 'http://localhost:5199/', [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH }); const t0 = Date.now(); let ne = 0;
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && ne++ < 12) console.log(m.type(), m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('PAGEERR', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
await p.exposeFunction('save', async (name, data) => { fs.writeFileSync(`/tmp/w/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64')); console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's'); });
await p.exposeFunction('snap', async (name) => { await p.screenshot({ path: `/tmp/w/${name}.jpg`, type: 'jpeg', quality: 85 }); console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's'); });
await p.exposeFunction('log', (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))));
await p.goto(url + (process.env.Q || '?test')); await p.waitForFunction('window.ready', null, { timeout: 100000 }); console.log('ready', ((Date.now() - t0) / 1000).toFixed(1) + 's');
await p.evaluate(`(async()=>{g.set.quality='${process.env.QUALITY || 'high'}';g.applySettings();const cap=(n)=>save(n,document.getElementById('c').toDataURL('image/jpeg',.88));${src}})()`); await b.close();
