import * as THREE from 'three';
import { Buf, rng } from './geo';
import { Painted, lit, thin } from '../gfx/shared';
import { fixed } from '../gfx/beam';
import type { City } from './city';
import { tint } from './building';
import { grow, pickTree, TREES } from './trees';

const C = 64, BLOCK = 320;
/**
 * The fronts of houses for a distance, eight bays wide: seven storeys with windows under sunshades, balconies with washing, pipes and air coolers, and below them a row of
 * shops. The second picture is what shines at night.
 */
function fronts(lite: boolean) {
  const S = lite ? 512 : 1024, k = S / 1024, R = rng(4242), mk = (bg: string) => { const c = document.createElement('canvas'); c.width = c.height = S; const q = c.getContext('2d')!; q.scale(k, k); q.fillStyle = bg; q.fillRect(0, 0, 1024, 1024); return [c, q] as const; };
  const [cd, d] = mk('#ffffff'), [cn, n] = mk('#000000'), box = (q: CanvasRenderingContext2D, col: string, x: number, y: number, w: number, h: number) => { q.fillStyle = col; q.fillRect(x, y, w, h); }, pick = <T>(l: T[]) => l[Math.floor(R() * l.length)];
  const glass = (x: number, y: number, w: number, h: number, panes: number, on: number) => {
    const g = d.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, '#6f8596'); g.addColorStop(0.5, '#3c4751'); g.addColorStop(1, '#2b3035'); box(d, '#8b857a', x - 3, y - 3, w + 6, h + 6); d.fillStyle = g; d.fillRect(x, y, w, h); if (R() < 0.4) box(d, pick(['#8c5a52', '#7d8a6a', '#8a7a55', '#5f6d84']), x, y, w * (0.3 + R() * 0.25), h);
    for (let i = 1; i < panes; i++) box(d, '#cfc9bd', x + (w * i) / panes - 1.5, y, 3, h); if (R() < 0.7) for (let i = 1; i < 7; i++) box(d, 'rgba(235,230,220,.45)', x + (w * i) / 7, y, 1, h);
    if (R() < on) { const c = pick(['#ffbf6e', '#ffd9a0', '#cfe4ff', '#e8f1ff', '#ffb45c']); n.globalAlpha = 0.55 + R() * 0.45; box(n, c, x, y, w, h); n.globalAlpha = 1; for (let i = 1; i < panes; i++) box(n, '#000', x + (w * i) / panes - 1.5, y, 3, h); }
  };
  const kinds = ['win', 'balc', 'win', 'bath', 'wide', 'balc', 'win', 'wide'];
  for (let c = 0; c < 8; c++) for (let r = 0; r < 7; r++) {
    const x = c * 128, y = r * 128, t = kinds[c]; box(d, '#d9d5cc', x, y, 128, 5); box(d, 'rgba(60,50,40,.16)', x, y + 5, 128, 4); { const g = d.createLinearGradient(0, y + 9, 0, y + 70); g.addColorStop(0, 'rgba(70,60,45,.13)'); g.addColorStop(1, 'rgba(70,60,45,0)'); d.fillStyle = g; for (let i = 0; i < 4; i++) d.fillRect(x + R() * 116, y + 9, 5 + R() * 9, 30 + R() * 50); }
    const shade = (a: number, w: number, h: number) => { box(d, '#efece4', x + a - 7, y + h - 9, w + 14, 6); box(d, 'rgba(30,25,20,.42)', x + a - 4, y + h - 3, w + 8, 9); };
    if (t === 'balc') {
      box(d, 'rgba(45,38,32,.48)', x + 10, y + 12, 108, 100); box(d, pick(['#5a3a26', '#6b4a30', '#4c5a5e', '#7a5a3c']), x + 24, y + 28, 32, 84); glass(x + 70, y + 40, 36, 44, 2, 0.42); if (R() < 0.35) box(n, 'rgba(255,205,140,.5)', x + 10, y + 12, 108, 60);
      const solid = R() < 0.4; box(d, '#e9e5dc', x + 4, y + 112, 120, 9); box(d, 'rgba(30,25,20,.35)', x + 4, y + 121, 120, 7); if (solid) box(d, '#dcd7cb', x + 6, y + 78, 116, 34); else { box(d, '#6e675c', x + 6, y + 76, 116, 3); for (let i = 0; i < 19; i++) box(d, '#7d766a', x + 7 + i * 6.3, y + 78, 1.6, 34); }
      if (R() < 0.45) for (let i = 0, u = 14 + R() * 20; i < 3 + R() * 3 && u < 100; i++) { const w = 9 + R() * 10; box(d, pick(['#b4433a', '#3f6c9c', '#d8b13c', '#e8e4da', '#557a4a', '#7a4a78']), x + u, y + 80, w, 18 + R() * 12); u += w + 3; }
    } else if (t === 'bath') { for (const a of [34, 84]) { shade(a - 12, 24, 40); glass(x + a - 12, y + 40, 24, 24, 1, 0.3); } box(d, '#b9b4a8', x + 58, y, 5, 128); box(d, 'rgba(40,35,30,.3)', x + 63, y, 2, 128); box(d, '#8f8a80', x + 67, y, 4, 128);
    } else { const w = t === 'wide' ? 76 : 52, a = 64 - w / 2, h = t === 'wide' ? 52 : 50; shade(a, w, 40); glass(x + a, y + 40, w, h, t === 'wide' ? 3 : 2, 0.46); box(d, '#e6e1d6', x + a - 6, y + 43 + h, w + 12, 4); if (R() < 0.22) { box(d, '#dedbd2', x + a + w - 20, y + 104, 30, 18); d.fillStyle = '#6f6c66'; d.beginPath(); d.arc(x + a + w - 8, y + 113, 6.5, 0, 7); d.fill(); } }
  }
  // the shops on the street
  for (let c = 0; c < 8; c++) {
    const x = c * 128, y = 896, col = pick(['#b3352c', '#1f5fa8', '#e0a324', '#2f7d46', '#6a3c8a', '#d6d0c2', '#c2521e', '#15707a']), ink = col === '#d6d0c2' || col === '#e0a324' ? '#3a2a1c' : '#fff6e2'; box(d, '#cfc9be', x, y, 128, 128); box(d, 'rgba(30,25,20,.55)', x + 6, y + 40, 116, 88);
    if (c % 3 === 1) for (let i = 0; i < 14; i++) box(d, i % 2 ? '#8d9499' : '#a8afb3', x + 9, y + 42 + i * 6.2, 110, 6.2); else { const g = d.createLinearGradient(0, y + 42, 0, y + 128); g.addColorStop(0, '#4a4640'); g.addColorStop(1, '#8a7d69'); d.fillStyle = g; d.fillRect(x + 9, y + 42, 110, 86); for (let i = 0; i < 26; i++) box(d, pick(['#c9583f', '#e0b04a', '#5d86a8', '#e7dfcc', '#6f9457', '#8f4f68']), x + 12 + (i % 9) * 11.6, y + 50 + Math.floor(i / 9) * 21, 8, 13); n.globalAlpha = 0.8; box(n, pick(['#ffe0ad', '#eaf3ff', '#ffd08a']), x + 9, y + 42, 110, 86); n.globalAlpha = 1; }
    box(d, col, x + 4, y + 8, 120, 30); box(n, col, x + 4, y + 8, 120, 30); for (const q of [d, n]) for (let i = 0, u = 14; u < 104; i++) { const w = 4 + R() * 8; box(q, ink, x + u, y + 15 + R() * 2, w, 13); u += w + 3 + (i % 4 === 3 ? 7 : 0); } box(d, 'rgba(30,25,20,.4)', x + 4, y + 38, 120, 5);
  }
  const t = (c: HTMLCanvasElement) => { const v = new Painted(thin(c)); v.wrapS = THREE.RepeatWrapping; v.colorSpace = THREE.SRGBColorSpace; v.anisotropy = lite ? 4 : 8; return v; }; return { map: t(cd), night: t(cn) };
}
/** Half the memory: there are half a million corners in the distance. */
function small(g: THREE.BufferGeometry) { const A = g.attributes, by = (k: string) => A[k].array; g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(by('normal'), (v) => Math.round(v * 127)), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(by('color'), (v) => Math.round(Math.min(1, v) * 255)), 3, true)); g.setAttribute('uv', new THREE.Float16BufferAttribute([...by('uv')], 2)); g.setAttribute('base', new THREE.BufferAttribute(Uint8Array.from(by('base')), 2)); }
/** A spot of plain wall in the picture, for sides without windows and for roofs. */
const BLANK = [0.004, 0.86, 0.006, 0.862];
/** Size of the picture taken of each kind of tree, in metres. */
const CARD = TREES.map((t) => [(t.rx + 1.25) * 2, t.h * 1.07 + 0.5]);
/** Which kind of tree stands at a place. Near and far have to agree on it. */
export const treeAt = (c: City, x: number, z: number) => pickTree(c.room(x, z), Math.abs(Math.sin(x * 12.7 + z * 7.31) * 4375.5) % 1);
/**
 * The whole city as plain blocks and photographed trees on a painted aerial picture of the land, always in memory and nearly free to draw. Each block steps aside once the
 * detailed version of its square is loaded, so the city never ends in front of the player, not even in the lightest mode.
 */
export class FarAway {
  private shot = new THREE.WebGLRenderTarget(256 * TREES.length, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); private taken = false; private pose?: ReturnType<FarAway['row']>;
  group = fixed(new THREE.Group()); private tex: THREE.DataTexture; private x0: number; private z0: number; private nx: number; private nz: number; private u = { eye: { value: new THREE.Vector2() }, near: { value: 100 } };
  constructor(c: City) {
    const B = c.bounds; this.x0 = Math.floor(B[0] / C) - 2; this.z0 = Math.floor(B[1] / C) - 2; this.nx = Math.ceil(B[2] / C) + 3 - this.x0; this.nz = Math.ceil(B[3] / C) + 3 - this.z0;
    this.tex = new THREE.DataTexture(new Uint8Array(this.nx * this.nz * 4), this.nx, this.nz); this.tex.needsUpdate = true;
    const w = fronts(c.lite), mk = (m: THREE.MeshStandardMaterial, windowsOn: boolean, test: string) => { lit(m, windowsOn ? { windows: true } : { leaf: true }); const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f.call(m, s, r); Object.assign(s.uniforms, { farT: { value: this.tex }, farE: this.u.eye, farN: this.u.near }); s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 base; uniform sampler2D farT; uniform vec2 farE; uniform float farN;\nvoid main() {').replace(/\}\s*$/, `if(${test}) gl_Position=vec4(2.,2.,2.,1.);\n}`);
      // a tree is a picture that always turns to the eye, lit as the round crown it shows
      if (!windowsOn) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec2 toE=normalize(cameraPosition.xz-position.xz+vec2(1e-4,0.)); vec3 acr=vec3(toE.y,0.,-toE.x); vec3 objectNormal=normalize(vec3(toE.x,0.,toE.y)*.6+acr*sign(normal.x)*.8+vec3(0.,normal.y>0.?1.1:-.25,0.));').replace('#include <begin_vertex>', 'vec3 transformed=position+acr*normal.x+vec3(0.,normal.y,0.);'); }; m.customProgramCacheKey = () => 'far' + test; return m; };
    const house = mk(new THREE.MeshStandardMaterial({ vertexColors: true, map: w.map, emissiveMap: w.night, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.9 }), true, 'texelFetch(farT,ivec2(base),0).r>.5'), tree = mk(new THREE.MeshStandardMaterial({ map: this.shot.texture, alphaTest: 0.42, alphaToCoverage: true, vertexColors: true, roughness: 0.62 }), false, 'distance(base,farE)<farN');
    this.land(c); const cells = new Map<string, [Buf, number[], Buf, number[]]>(), cell = (x: number, z: number) => { const k = Math.floor(x / BLOCK) + ',' + Math.floor(z / BLOCK); let q = cells.get(k); if (!q) cells.set(k, (q = [new Buf(), [], new Buf(), []])); return q; };
    for (const b of c.blds) {
      const [f, a] = cell(b.cx, b.cz), n = b.pts.length / 2, k0 = f.verts, col = tint(b), H = b.h + 0.8, pts: THREE.Vector2[] = [], h0 = Math.abs(Math.sin(b.id * 12.9898) * 43758.5) % 1; let best = 0, dir = [1, 0];
      for (let e = 0; e < n; e++) {
        const j = (e + 1) % n, x0 = b.pts[e * 2], z0 = b.pts[e * 2 + 1], x1 = b.pts[j * 2], z1 = b.pts[j * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); pts.push(new THREE.Vector2(x0, z0)); if (L < 0.3) continue; const u = Math.round(L / 3.2), way = (b.fr >> (2 * e)) & 3, u0 = Math.floor(h0 * 8 + e * 3) / 8; if (way === 1 && L > best) { best = L; dir = [(x1 - x0) / L, (z1 - z0) / L]; }
        const wall = (y0: number, y1: number, uv: number[]) => f.quad([x1, y0, z1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z1], uv, col); if (!u || way > 1) { wall(0, H, BLANK); continue; }
        // shops below, then up to seven storeys at a time from the picture
        const fl = Math.max(1, b.floors), hF = b.h / fl, shop = way === 1 && b.kind !== 'house' && fl > 1 ? 1 : 0; if (shop) wall(0, hF, [u0, 0.001, u0 + u / 8, 0.124]); for (let q = shop; q < fl; ) { const m = Math.min(7, fl - q), v0 = 1 + Math.floor(((h0 * 57.3) % 1) * (8 - m)); wall(q * hF, (q + m) * hF, [u0, v0 / 8, u0 + u / 8, (v0 + m) / 8]); q += m; } wall(b.h, H, BLANK);
      }
      const k = f.verts; for (const p of pts) { f.p.push(p.x, b.h + 0.1, p.y); f.n.push(0, 1, 0); f.u.push(BLANK[0], BLANK[1]); f.c.push(col[0] * 0.62, col[1] * 0.6, col[2] * 0.58); } for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) f.i.push(k + t[0], k + t[2], k + t[1]);
      // the stair house on the roof with the water tanks on top
      if (b.r > 4.5 && b.floors > 1 && !b.kind.startsWith('temple')) {
        const r = [-dir[0], -dir[1]], g = [-r[1], r[0]], hh = b.kind === 'hostel' && b.floors > 4 ? 3.6 : 2.5, bx = (x: number, z: number, w: number, dd: number, y0: number, y1: number, cc: number[]) => { const P = (i: number, j2: number, y: number) => [b.cx + r[0] * (x + i * w) + g[0] * (z + j2 * dd), y, b.cz + r[1] * (x + i * w) + g[1] * (z + j2 * dd)]; for (const [p, q] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) f.quad(P(p[0], p[1], y0), P(q[0], q[1], y0), P(q[0], q[1], y1), P(p[0], p[1], y1), BLANK, cc); f.quad(P(-1, 1, y1), P(1, 1, y1), P(1, -1, y1), P(-1, -1, y1), BLANK, cc); };
        bx(0, 0, 1.4, 1.7, b.h, b.h + hh, col); bx(h0 < 0.5 ? 0 : -0.62, 0, 0.5, 0.5, b.h + hh, b.h + hh + 1.2, h0 < 0.75 ? [0.012, 0.012, 0.014] : [0.02, 0.07, 0.24]); if (h0 >= 0.5) bx(0.62, 0, 0.5, 0.5, b.h + hh, b.h + hh + 1.2, [0.012, 0.012, 0.014]);
      }
      const cx = Math.floor(b.cx / C) - this.x0, cz = Math.floor(b.cz / C) - this.z0; for (let q = k0; q < f.verts; q++) a.push(cx, cz);
    }
    for (const [x, z, s] of c.trees) { const [, , f, a] = cell(x, z), k = f.verts, t = treeAt(c, x, z), [w, h] = CARD[t], y = c.lift(x, z), g = 0.88 + (Math.abs(x * 7.3 + z) % 1) * 0.24; for (const [e, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { f.p.push(x, y, z); f.n.push((e * w * s) / 2, v * h * s, 0); f.u.push((t + 0.5 + e * 0.496) / TREES.length, v * 0.99 + 0.005); f.c.push(g, g, g); a.push(x, z); } f.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    for (const [f, a, t, d] of cells.values()) for (const [b, at, m] of [[f, a, house], [t, d, tree]] as const) if (b.verts) { const g = b.geo(); g.setAttribute('base', new THREE.Float32BufferAttribute(at, 2)); g.computeBoundingSphere(); g.boundingSphere!.radius += 14; g.boundingBox!.expandByScalar(14); if (m === house) small(g); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; this.group.add(o); }
    cells.clear(); // the materials' functions above would keep it
  }
  /** The trees side by side, ready for their picture. */
  private row(leaf: THREE.Texture, bark: THREE.Texture) {
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, TREES.length, 1, 0, -4, 4), ms = [new THREE.MeshBasicMaterial({ map: leaf, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }), new THREE.MeshBasicMaterial({ map: bark, vertexColors: true })], gs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < TREES.length; i++) { const t = grow(i, true), [w, h] = CARD[i]; gs.push(t.leaf, t.bark); for (const [g, m] of [[t.leaf, ms[0]], [t.bark, ms[1]]] as const) { const o = new THREE.Mesh(g, m); o.position.set(i + 0.5, 0.01, 0); o.scale.set(1 / w, 1 / h, 1 / w); o.frustumCulled = false; sc.add(o); } }
    return { sc, cam, trash: [...ms, ...gs] };
  }
  /** Has the shaders for the pictures of the trees made. */
  ask(r: THREE.WebGLRenderer, leaf: THREE.Texture, bark: THREE.Texture) { const old = r.getRenderTarget(), { sc, cam } = (this.pose = this.row(leaf, bark)); r.setRenderTarget(this.shot); r.compile(sc, cam); r.setRenderTarget(old); }
  /** Takes the pictures of the trees, once the photos of their leaves and bark have arrived. */
  take(r: THREE.WebGLRenderer, leaf: THREE.Texture, bark: THREE.Texture) {
    if (this.taken || !leaf.version || !bark.version) return; this.taken = true; const { sc, cam, trash } = this.pose ?? this.row(leaf, bark), old = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); this.pose = undefined;
    r.setRenderTarget(this.shot); r.setClearColor(0x2c3a14, 0); r.clear(); r.render(sc, cam); r.setRenderTarget(old); r.setClearColor(col, al); for (const o of trash) o.dispose();
  }
  /** Say which squares have their detailed version. */
  loaded(keys: Iterable<string>) { const d = this.tex.image.data as Uint8Array; d.fill(0); for (const k of keys) { const [a, b] = k.split(',').map(Number), x = a - this.x0, z = b - this.z0; if (x >= 0 && z >= 0 && x < this.nx && z < this.nz) d[(z * this.nx + x) * 4] = 255; } this.tex.needsUpdate = true; }
  private land(c: City) {
    const B = c.bounds, E = 900, T = c.T, X0 = B[0] - E, Z0 = B[1] - E, X1 = B[2] + E, Z1 = B[3] + E, W = 1400, s = W / (X1 - X0), H = Math.round((Z1 - Z0) * s), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const q = cv.getContext('2d')!, R = rng(77); q.fillStyle = '#a99674'; q.fillRect(0, 0, W, H);
    // open country: small fields all round, as far as one can see
    for (let z = 0; z < H; ) { const h = (55 + R() * 75) * s; for (let x = -R() * 60; x < W; ) { const w = (50 + R() * 110) * s; q.fillStyle = ['#7d8a4a', '#8a9a50', '#b9a33a', '#a08a66', '#8f7552', '#b3a274', '#9a9560'][Math.floor(R() * 7)]; q.beginPath(); q.moveTo(x, z); q.lineTo(x + w - 1, z + (R() - 0.5) * 3); q.lineTo(x + w - 1, z + h - 1); q.lineTo(x, z + h - 1); q.fill(); x += w; } z += h; }
    q.setTransform(s, 0, 0, s, -X0 * s, -Z0 * s); q.fillStyle = '#a99674'; q.fillRect(B[0] + 60, -1600, B[2] - B[0] - 120, 2360); for (let i = 0; i < 2600; i++) { q.fillStyle = ['rgba(120,112,70,.35)', 'rgba(190,170,135,.3)', 'rgba(105,95,72,.25)'][i % 3]; q.beginPath(); q.ellipse(B[0] + R() * (B[2] - B[0]), B[1] + R() * (B[3] - B[1]), 6 + R() * 26, 5 + R() * 18, R() * 3, 0, 7); q.fill(); }
    for (const [t, l] of c.river?.fields ?? []) { q.fillStyle = ['#6f8a3c', '#b7a02c', '#8a6c49', '#b39d6a'][t]; q.beginPath(); for (let i = 0; i < l.length; i += 2) q.lineTo(l[i] / 10, l[i + 1] / 10); q.fill(); }
    const paint = (i: number, col: string) => { q.fillStyle = col; for (const k in c.ground) for (const poly of c.ground[k][i] ?? []) { q.beginPath(); for (const r of poly) { for (let j = 0; j < r.length; j += 2) j ? q.lineTo(r[j] / 10, r[j + 1] / 10) : q.moveTo(r[0] / 10, r[1] / 10); q.closePath(); } q.fill('evenodd'); } }; paint(2, '#6f7f3f'); paint(1, '#a39887'); paint(0, '#58565a'); paint(3, '#2c4034');
    for (const b of c.blds) { q.fillStyle = '#7d766c'; q.beginPath(); for (let i = 0; i < b.pts.length; i += 2) q.lineTo(b.pts[i], b.pts[i + 1]); q.fill(); }
    const map = new Painted(thin(cv)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const g = new Buf(), P = c.relief.list, cut = (a: number, b: number, i: 0 | 1) => [...new Set([a, b, ...P.flatMap((p) => { const s0 = i ? p.z : p.x, L = ((i ? p.nz : p.nx) - 1) * p.s; return [s0, s0 + L]; })])].filter((v) => v >= a && v <= b).sort((u, v) => u - v), xs = cut(X0, X1, 0), zs = cut(Z0, Z1, 1);
    const quad = (x0: number, z0: number, x1: number, z1: number, up: boolean) => { const k = g.verts; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { g.p.push(x, (up ? c.relief.lift(Math.min(x, x1 - 0.01), Math.min(z, z1 - 0.01)) : 0) - 0.3, z); g.n.push(0, 1, 0); g.u.push((x - X0) / (X1 - X0), 1 - (z - Z0) / (Z1 - Z0)); g.c.push(1, 1, 1); } g.i.push(k, k + 2, k + 1, k, k + 3, k + 2); };
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], p = P.find((r) => x0 >= r.x && x1 <= r.x + (r.nx - 1) * r.s && z0 >= r.z && z1 <= r.z + (r.nz - 1) * r.s); if (!p) { quad(x0, z0, x1, z1, false); continue; } const st = p.s > 4 ? p.s * 2 : 12; for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) quad(x, z, Math.min(x1, x + st), Math.min(z1, z + st), true); }
    const geo = g.geo(); if (P.length) { geo.computeVertexNormals(); } const m = lit(new THREE.MeshStandardMaterial({ map, roughness: 1 }), {}), f = m.onBeforeCompile; this.tx = Math.floor(X0 / T) - 1; this.tz = Math.floor(Z0 / T) - 1; const nx = Math.ceil(X1 / T) + 1 - this.tx, nz = Math.ceil(Z1 / T) + 1 - this.tz; this.have = new THREE.DataTexture(new Uint8Array(nx * nz * 4), nx, nz); this.have.needsUpdate = true; this.T = T;
    m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.uniforms.haveT = { value: this.have }; sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vLand;\nvoid main() {\nvLand=position.xz;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec2 vLand; uniform sampler2D haveT;\nvoid main() {\nif(texelFetch(haveT,ivec2(floor(vLand/${T.toFixed(1)}))-ivec2(${this.tx},${this.tz}),0).r>.5) discard;`); }; m.customProgramCacheKey = () => 'land';
    const o = new THREE.Mesh(geo, m); o.matrixAutoUpdate = false; o.frustumCulled = false; this.group.add(o);
  }
  private have!: THREE.DataTexture; private tx = 0; private tz = 0; private T = 96;
  /** Say which squares of ground have their detailed version. */
  tiles(keys: Iterable<string>) { const { data, width, height } = this.have.image as { data: Uint8Array; width: number; height: number }; data.fill(0); for (const k of keys) { const [a, b] = k.split(',').map(Number), x = a - this.tx, z = b - this.tz; if (x >= 0 && z >= 0 && x < width && z < height) data[(z * width + x) * 4] = 255; } this.have.needsUpdate = true; }
  move(x: number, z: number, treeR: number) { this.u.eye.value.set(x, z); this.u.near.value = treeR; this.group.visible = x < 2600; }
}
