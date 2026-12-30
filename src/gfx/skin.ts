import * as THREE from 'three';
import { Buf } from '../world/geo';
import { G, lit } from './shared';

/**
 * One material for everything a building is made of. The photo textures lie on top of each other in one stack and every corner
 * of the geometry says which sheet it wants, so a street with ten kinds of wall is still a single draw call.
 */
type Sheet = { /** file in public/tex, or null for plain paint */ tex: string | null; /** repeats per uv unit */ s: number; rough: number; metal: number; bump: number; grime: number };
export const SHEETS = {
  wall: { tex: 'wall', s: 1, rough: 0.93, metal: 0, bump: 0.8, grime: 1 }, brick: { tex: 'brick', s: 2.7, rough: 0.95, metal: 0, bump: 1, grime: 0.7 }, stone: { tex: 'stone', s: 1.55, rough: 0.72, metal: 0, bump: 1, grime: 0.45 }, granite: { tex: 'granite', s: 1.2, rough: 0.2, metal: 0, bump: 0.6, grime: 0.2 },
  cemen: { tex: 'cemen', s: 1, rough: 0.96, metal: 0, bump: 1, grime: 0.7 }, tin: { tex: 'tin', s: 1, rough: 0.55, metal: 0.3, bump: 1, grime: 0.6 }, shutter: { tex: 'shutter', s: 1, rough: 0.5, metal: 0.35, bump: 1.4, grime: 0.7 }, wood: { tex: 'wood', s: 1, rough: 0.5, metal: 0, bump: 0.6, grime: 0.25 },
  kota: { tex: 'kota', s: 1.26, rough: 0.62, metal: 0, bump: 1, grime: 0.3 }, paver: { tex: 'paver', s: 1.5, rough: 0.92, metal: 0, bump: 1, grime: 0.3 },
  flat: { tex: null, s: 1, rough: 0.68, metal: 0.03, bump: 0, grime: 0.35 }, panel: { tex: null, s: 1, rough: 0.24, metal: 0.12, bump: 0, grime: 0.12 }, steel: { tex: null, s: 1, rough: 0.24, metal: 0.95, bump: 0, grime: 0 },
} satisfies Record<string, Sheet>;
export type SheetName = keyof typeof SHEETS; const NAMES = Object.keys(SHEETS) as SheetName[], LIST = NAMES.map((n) => SHEETS[n] as Sheet), FILES = [...new Set(LIST.map((s) => s.tex).filter((t): t is string => !!t))];

/** Geometry that remembers the sheet of every corner. */
export class SkinBuf extends Buf {
  lay: number[] = []; private cur = 0;
  as(k: number) { if (k !== this.cur) { this.mark(); this.cur = k; } return this; }
  private mark() { for (let i = this.lay.length, n = this.verts; i < n; i++) this.lay.push(this.cur); }
  geo() { this.mark(); const g = super.geo(); g.setAttribute('sheet', new THREE.BufferAttribute(Uint8Array.from(this.lay), 1)); this.lay = []; return g; }
}
/** Looks like a buffer of its own, but writes one sheet of the shared one. */
export class SkinView extends Buf {
  constructor(private to: SkinBuf, private k: number) { super(); for (const f of ['p', 'n', 'u', 'c', 'i'] as const) Object.defineProperty(this, f, { get: () => to.as(k)[f] }); }
  quad(...a: Parameters<Buf['quad']>) { this.to.as(this.k).quad(...a); }
  box(...a: Parameters<Buf['box']>) { this.to.as(this.k).box(...a); }
  cyl(...a: Parameters<Buf['cyl']>) { this.to.as(this.k).cyl(...a); }
  tube(...a: Parameters<Buf['tube']>) { this.to.as(this.k).tube(...a); }
  add(...a: Parameters<Buf['add']>) { this.to.as(this.k).add(...a); }
}
export const views = (to: SkinBuf) => Object.fromEntries(NAMES.map((n, i) => [n, new SkinView(to, i)])) as unknown as Record<SheetName, Buf>;

/** Loads pictures into the sheets of an array texture as they arrive. */
function stack(suffix: string, srgb: boolean, base: number[]) {
  const S = G.small ? 256 : 512, n = FILES.length, d = new Uint8Array(S * S * 4 * n); for (let i = 0; i < d.length; i += 4) { d[i] = base[0]; d[i + 1] = base[1]; d[i + 2] = base[2]; d[i + 3] = 255; }
  const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  let left = n; FILES.forEach((f, k) => { const im = new Image(); const done = () => { if (!--left) t.needsUpdate = true; }; im.onerror = done; im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true })!; g.translate(0, S); g.scale(1, -1); g.drawImage(im, 0, 0, S, S); d.set(g.getImageData(0, 0, S, S).data, k * S * S * 4); done(); }; im.src = `tex/${f}${suffix}.webp`; });
  return t;
}
export function skinMat() {
  const map = stack('', true, [200, 196, 190]), nor = stack('_n', false, [128, 128, 255]), num = (f: (s: Sheet) => number) => `float[${LIST.length}](${LIST.map((s) => f(s).toFixed(3)).join(',')})`;
  const m = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), { grime: 1 }), f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); Object.assign(s.uniforms, { skM: { value: map }, skN: { value: nor } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `attribute float sheet; flat varying int vSh; varying vec2 vSu; const float SS[${LIST.length}]=${num((q) => q.s)};\n#include <common>`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvSh=int(sheet+.5); vSu=uv*SS[vSh];');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `flat varying int vSh; varying vec2 vSu; uniform highp sampler2DArray skM,skN; const float ST[${LIST.length}]=${num((q) => (q.tex ? FILES.indexOf(q.tex) : -1))}, SR[${LIST.length}]=${num((q) => q.rough)}, SK[${LIST.length}]=${num((q) => q.metal)}, SB[${LIST.length}]=${num((q) => q.bump)}, SG[${LIST.length}]=${num((q) => q.grime)}; float skL=1.;\n#include <common>`)
      .replace('#include <map_fragment>', 'if(ST[vSh]>-.5){ vec3 c=texture(skM,vec3(vSu,ST[vSh])).rgb; skL=dot(c,vec3(.3,.5,.2)); diffuseColor.rgb*=c; } else if(vSh==PANEL){ vec2 g=abs(fract(vSu/vec2(.4,.4))-.5),fw=fwidth(vSu)/.4; vec2 l=smoothstep(.5-.011-fw,.5-.011+fw*.2,g)*clamp(.03/max(fw,vec2(1e-4)),0.,1.); diffuseColor.rgb*=1.-.6*max(l.x,l.y); }'.replace('PANEL', String(NAMES.indexOf('panel'))))
      // how dirty a surface gets depends on what it is made of
      .replace('1.-1.00*vert*clamp(run', '1.-SG[vSh]*vert*clamp(run').replace('vec3(.20,.165,.12),1.00*vert', 'vec3(.20,.165,.12),SG[vSh]*vert')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(SR[vSh]*(ST[vSh]>-.5?1.25-.35*skL:1.),.08,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=SK[vSh];')
      .replace('#include <normal_fragment_maps>', `
      #ifndef LITE
      if(ST[vSh]>-.5){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vSu),s1=dFdy(vSu); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 t=q1p*s0.x+q0p*s1.x,b=q1p*s0.y+q0p*s1.y; float dt=max(dot(t,t),dot(b,b)); float sc=dt==0.?0.:inversesqrt(dt); vec3 mn=texture(skN,vec3(vSu,ST[vSh])).xyz*2.-1.; mn.xy*=SB[vSh]; normal=normalize(mat3(t*sc,b*sc,normal)*mn); }
      #endif
      `);
  };
  m.customProgramCacheKey = () => 'skin'; return m;
}
