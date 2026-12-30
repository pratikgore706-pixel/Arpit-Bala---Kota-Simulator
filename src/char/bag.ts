import * as THREE from 'three';
import { Painted, lit } from '../gfx/shared';
import type { Character } from './character';

const NEON = '#a6f02c', CLOTH = '#17191b';
/** The back panel: arch pocket, neon piping, the name on the label. */
function panel() {
  const W = 512, H = 768, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; const weave = g.createImageData(W, H), d = new Uint32Array(weave.data.buffer); d.fill(0xff1b1917); /* threads, two pixels wide */ for (let y = 0; y < H; y += 3) for (let x = y % 2; x < W; x += 3) { const k = Math.random() < 0.5 ? 0xff23211e : 0xff151312, i = y * W + x; d[i] = d[i + W] = k; if (x + 1 < W) d[i + 1] = d[i + W + 1] = k; } g.putImageData(weave, 0, 0);
  g.strokeStyle = NEON; g.lineWidth = 7; g.lineJoin = 'round'; const arch = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.bezierCurveTo(x, y, x + w * 0.2, y, x + w / 2, y); g.bezierCurveTo(x + w * 0.8, y, x + w, y, x + w, y + r); g.lineTo(x + w, y + h); };
  arch(16, 16, W - 32, H - 34, 210); g.lineTo(16, H - 18); g.stroke(); arch(62, 78, W - 124, 480, 170); g.stroke(); g.beginPath(); g.moveTo(16, 575); g.lineTo(W - 16, 575); g.stroke(); g.strokeStyle = '#3a3d40'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 300); g.lineTo(W - 66, 300); g.stroke(); g.fillStyle = '#c9ccd0'; g.fillRect(78, 292, 34, 16); g.fillRect(W - 60, 380, 14, 40);
  g.fillStyle = NEON; g.fillRect(136, 112, 240, 150); g.fillStyle = '#14240a'; g.textAlign = 'center'; g.font = '800 58px "Baloo 2"'; g.fillText('ARPIT', 256, 176); g.fillText('BALA', 256, 234); g.fillRect(156, 247, 200, 4);
  g.fillStyle = NEON; g.font = '82px "Rozha One"'; g.save(); g.translate(256, 440); g.scale(1.1, 1); g.fillText('AILAAN', 0, 0); g.restore(); g.font = '700 25px "Baloo 2"'; g.fillText('SAPNE YAHIN BIKTE HAIN', 256, 486); g.font = '800 80px "Baloo 2"'; g.fillText('27', 256, 676);
  const t = new Painted(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Things of the same stuff as one, so that the bag is drawn in three goes and not in ten. */
function joined(l: THREE.Mesh[]) {
  const all = { position: [] as number[], normal: [] as number[], uv: [] as number[] }, ix: number[] = []; let n = 0;
  for (const o of l) { o.updateMatrix(); const q = o.geometry.clone().applyMatrix4(o.matrix), c = q.attributes.position.count; for (const k of ['position', 'normal', 'uv'] as const) for (const v of q.attributes[k].array) all[k].push(v); for (let i = 0; i < (q.index?.count ?? c); i++) ix.push(n + (q.index ? q.index.array[i] : i)); n += c; }
  const g = new THREE.BufferGeometry(), m = new THREE.Mesh(g, l[0].material); g.setAttribute('position', new THREE.Float32BufferAttribute(all.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(all.normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(all.uv, 2)); g.setIndex(ix); m.castShadow = m.receiveShadow = true; return m;
}
/** The famous coaching bag, on both shoulders. */
export function wearBag(ch: Character) {
  const g = new THREE.Group(), cloth = lit(new THREE.MeshStandardMaterial({ color: CLOTH, roughness: 0.86 }), {}), neon = lit(new THREE.MeshStandardMaterial({ color: NEON, roughness: 0.7 }), {}), face = lit(new THREE.MeshStandardMaterial({ map: panel(), roughness: 0.82 }), {});
  const w = 0.15, h = 0.44, s = new THREE.Shape(); s.moveTo(-w, 0.03); s.quadraticCurveTo(-w, 0, -w + 0.03, 0); s.lineTo(w - 0.03, 0); s.quadraticCurveTo(w, 0, w, 0.03); s.lineTo(w, h - 0.13); s.bezierCurveTo(w, h, w * 0.6, h, 0, h); s.bezierCurveTo(-w * 0.6, h, -w, h, -w, h - 0.13); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.014, bevelSegments: 4, curveSegments: 10 }), f = new THREE.ShapeGeometry(s, 12), p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * w), p.getY(i) / h);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const B = -0.135, Y = 0.985; add(body, cloth, 0, Y, B, Math.PI); add(f, face, 0, Y, B - 0.1225, Math.PI).scale.set(1.04, 1.02, 1);
  const pocket = new THREE.CapsuleGeometry(0.03, 0.15, 4, 10); for (const q of [-1, 1]) { const o = add(pocket, cloth, q * 0.168, Y + 0.12, B - 0.055); o.scale.set(0.75, 1, 1.5); }
  const tube = (pts: number[][], r: number, m: THREE.Material, flat = 1) => { const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...(q as [number, number, number])))), 22, r, 7); void flat; return add(geo, m); };
  for (const q of [-1, 1]) { const S = [[0.062, 1.39, -0.125], [0.085, 1.475, -0.07], [0.105, 1.485, 0.0], [0.118, 1.43, 0.075], [0.13, 1.32, 0.118], [0.145, 1.2, 0.118], [0.17, 1.1, 0.06], [0.165, 1.03, -0.05], [0.14, 1.0, -0.14]]; tube(S.map(([x, y, z]) => [x * q, y, z]), 0.015, cloth); tube(S.slice(0, 7).map(([x, y, z]) => [(x + 0.013) * q, y + 0.004, z + 0.006]), 0.0045, neon); }
  tube([[-0.035, Y + h, B - 0.03], [-0.03, Y + h + 0.045, B - 0.04], [0.03, Y + h + 0.045, B - 0.04], [0.035, Y + h, B - 0.03]], 0.009, cloth); tube([[-w - 0.008, Y + 0.02, B - 0.02], [-w - 0.012, Y + h - 0.13, B - 0.02], [-w * 0.5, Y + h + 0.005, B - 0.02], [w * 0.5, Y + h + 0.005, B - 0.02], [w + 0.012, Y + h - 0.13, B - 0.02], [w + 0.008, Y + 0.02, B - 0.02]], 0.005, neon);
  const parts = g.children as THREE.Mesh[]; g.children = []; for (const m of [cloth, neon, face]) g.add(joined(parts.filter((q) => q.material === m)));
  const bone = ch.bones['spine02'], o = new THREE.Matrix4().copy(bone.matrixWorld).invert(); g.applyMatrix4(o); bone.add(g); return g;
}
