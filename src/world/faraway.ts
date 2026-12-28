import * as THREE from 'three';
import { Buf } from './geo';
import { lit } from '../gfx/shared';
import type { City } from './city';
import { tint } from './building';

const C = 64, BLOCK = 320;
/** Two by two windows, dark by day and some of them lit at night. */
function windows() {
  const make = (night: boolean) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d')!; q.fillStyle = night ? '#000' : '#fff'; q.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 4; i++) { const x = (i % 2) * 32, y = (i >> 1) * 32; if (night) { q.fillStyle = ['#ffb45c', '#000', '#1a1a1a', '#8fb6d8'][i]; } else { q.fillStyle = '#c9c6c0'; q.fillRect(x, y, 32, 2); q.fillStyle = ['#56616c', '#4a535d', '#6a6660', '#50606e'][i]; } q.fillRect(x + 9, y + 9, 14, 14); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  return { map: make(false), night: make(true) };
}
/**
 * The whole city as plain blocks and round trees, always in memory and nearly free to draw. Each block steps aside once the
 * detailed version of its square is loaded, so the city never ends in front of the player, not even in the lightest mode.
 */
export class FarAway {
  group = new THREE.Group(); private tex: THREE.DataTexture; private x0: number; private z0: number; private nx: number; private nz: number; private u = { eye: { value: new THREE.Vector2() }, near: { value: 100 } };
  constructor(c: City) {
    const B = c.bounds; this.x0 = Math.floor(B[0] / C) - 2; this.z0 = Math.floor(B[1] / C) - 2; this.nx = Math.ceil(B[2] / C) + 3 - this.x0; this.nz = Math.ceil(B[3] / C) + 3 - this.z0;
    this.tex = new THREE.DataTexture(new Uint8Array(this.nx * this.nz * 4), this.nx, this.nz); this.tex.needsUpdate = true;
    const w = windows(), mk = (m: THREE.MeshStandardMaterial, windowsOn: boolean, test: string) => { lit(m, { windows: windowsOn }); const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f.call(m, s, r); Object.assign(s.uniforms, { farT: { value: this.tex }, farE: this.u.eye, farN: this.u.near }); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 base; uniform sampler2D farT; uniform vec2 farE; uniform float farN;\nvoid main() {').replace(/\}\s*$/, `if(${test}) gl_Position=vec4(2.,2.,2.,1.);\n}`); }; m.customProgramCacheKey = () => 'far' + test; return m; };
    const house = mk(new THREE.MeshStandardMaterial({ vertexColors: true, map: w.map, emissiveMap: w.night, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.9 }), true, 'texelFetch(farT,ivec2(base),0).r>.5'), tree = mk(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), false, 'distance(base,farE)<farN');
    const cells = new Map<string, [Buf, number[], Buf, number[]]>(), cell = (x: number, z: number) => { const k = Math.floor(x / BLOCK) + ',' + Math.floor(z / BLOCK); let q = cells.get(k); if (!q) cells.set(k, (q = [new Buf(), [], new Buf(), []])); return q; };
    for (const b of c.blds) {
      const [f, a] = cell(b.cx, b.cz), n = b.pts.length / 2, k0 = f.verts, col = tint(b), H = b.h + 0.8, pts: THREE.Vector2[] = [];
      for (let e = 0; e < n; e++) { const j = (e + 1) % n, x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[j * 2], z1 = b.pts[j * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); pts.push(new THREE.Vector2(x0, z0)); if (L < 0.3) continue; const u = Math.round(L / 3.2) / 2; f.quad([x1, 0, z1], [x0, 0, z0], [x0, H, z0], [x1, H, z1], u ? [0, 0, u, b.floors / 2] : [0.02, 0.02, 0.03, 0.03], col); }
      const k = f.verts; for (const p of pts) { f.p.push(p.x, H, p.y); f.n.push(0, 1, 0); f.u.push(0.02, 0.02); f.c.push(col[0] * 0.7, col[1] * 0.7, col[2] * 0.7); } for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) f.i.push(k + t[0], k + t[2], k + t[1]);
      const cx = Math.floor(b.cx / C) - this.x0, cz = Math.floor(b.cz / C) - this.z0; for (let q = k0; q < f.verts; q++) a.push(cx, cz);
    }
    for (const [x, z, s] of c.trees) { const [, , f, a] = cell(x, z), k = f.verts, r = 2.7 * s, y = 5.1 * s, g = 0.8 + ((x * 7.3 + z) % 1) * 0.3, ring = 6; f.p.push(x, y + r * 0.8, z, x, y - r * 0.55, z); f.n.push(0, 1, 0, 0, -1, 0); for (let i = 0; i < ring; i++) { const t = (i / ring) * 6.283 + x; f.p.push(x + Math.cos(t) * r, y, z + Math.sin(t) * r); f.n.push(Math.cos(t) * 0.8, 0.6, Math.sin(t) * 0.8); } for (let i = 0; i < ring + 2; i++) { f.u.push(0, 0); f.c.push(0.13 * g, 0.2 * g, 0.06 * g); a.push(x, z); } for (let i = 0; i < ring; i++) { const p = k + 2 + i, q = k + 2 + ((i + 1) % ring); f.i.push(k, q, p, k + 1, p, q); } }
    for (const [f, a, t, d] of cells.values()) for (const [b, at, m] of [[f, a, house], [t, d, tree]] as const) if (b.verts) { const g = b.geo(); g.setAttribute('base', new THREE.Float32BufferAttribute(at, 2)); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; this.group.add(o); }
  }
  /** Say which squares have their detailed version. */
  loaded(keys: Iterable<string>) { const d = this.tex.image.data as Uint8Array; d.fill(0); for (const k of keys) { const [a, b] = k.split(',').map(Number), x = a - this.x0, z = b - this.z0; if (x >= 0 && z >= 0 && x < this.nx && z < this.nz) d[(z * this.nx + x) * 4] = 255; } this.tex.needsUpdate = true; }
  move(x: number, z: number, treeR: number) { this.u.eye.value.set(x, z); this.u.near.value = treeR; this.group.visible = x < 2600; }
}
