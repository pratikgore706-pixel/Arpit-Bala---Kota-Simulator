import * as THREE from 'three';
import { Engine } from './gfx/engine';
import { Character, loadChar } from './char/character';
(async () => {
  await Promise.all(['700 20px "Baloo 2"', '800 20px "Baloo 2"', '700 20px "Baloo Dev"', '20px "Rozha One"', '20px "Rozha Dev"', '20px Kalam', '20px "Kalam Dev"', '20px Khand', '20px "Khand Dev"'].map((f) => document.fonts.load(f, 'अAa')));
  const e = new Engine(document.getElementById('c') as HTMLCanvasElement); await e.load(); e.setQuality('high');
  const names = ['arpit', 'pappu', 'ira', 'golu', 'warden', 'stud1_lo', 'stud2_lo', 'girl1_lo'], cs: Character[] = [];
  for (const [i, n] of names.entries()) { const c = new Character(await loadChar(n), n); c.obj.position.set(-3 - (i % 4) * 0.9, 0.05, 50 + Math.floor(i / 4) * 1.2); e.scene.add(c.obj); cs.push(c); }
  Object.assign(window, { e, cs, THREE, step: (n: number, dt = 1 / 30) => { for (let i = 0; i < n; i++) { for (const c of cs) c.update(dt); } }, shot: (dt = 0.033) => { e.frame(dt, cs[0].obj.position); return e.r.info.render; }, ready: true });
})();
