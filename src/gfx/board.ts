import * as THREE from 'three';
import { Buf } from '../world/geo';
import { lit } from './shared';
import { key } from './lean';

/**
 * Name boards. The sheet only holds where letters and strips are (red: name, green: strip or border, blue: second line), the
 * colours come with the geometry. So letters stay sharp from a hand's breadth away, stand out of the board and glow at night.
 */
export const FB = '"Baloo 2","Baloo Dev",sans-serif', FR = '"Rozha One","Rozha Dev",serif', FK = 'Khand,"Khand Dev",sans-serif', FH = 'Kalam,"Kalam Dev",cursive', FP = 'Poppins,"Baloo Dev",sans-serif', FO = 'Oswald,"Khand Dev",sans-serif', FC = 'Cinzel,"Rozha Dev",serif';
/** 0 printed flex, 1 painted with a border, 2 neon, 3 wall of wishes, 4 single letters, 5 metal panel with raised letters, 6 light box */
export const FLEX = 0, PAINTED = 1, NEON = 2, WISH = 3, LETTERS = 4, PANEL = 5, BOX = 6;
export function fit(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, px: number, font: string, weight = '') { let p = px; do { g.font = `${weight} ${p}px ${font}`; p -= 2; } while (g.measureText(s).width > w && p > 8); g.fillText(s, x, y); return p; }
/** A long name goes on two lines if that makes it bigger. */
function name(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number, font: string, weight = '') {
  const one = (t: string, m: number) => { g.font = `${weight} 100px ${font}`; return Math.min(m, (100 * w) / g.measureText(t).width); }, up = /[a-z\u0900-\u097f]/.test(s) ? 0.92 : 1.12, a = one(s, h * up), words = s.split(' '); let best = a, cut = 0;
  for (let i = 1; i < words.length; i++) { const p = Math.min(one(words.slice(0, i).join(' '), h * 0.56 * up), one(words.slice(i).join(' '), h * 0.56 * up)); if (p > best * 1.12) { best = p; cut = i; } }
  g.font = `${weight} ${best}px ${font}`; if (!cut) { g.fillText(s, x, y + best * 0.05); return; } g.fillText(words.slice(0, cut).join(' '), x, y - best * 0.42); g.fillText(words.slice(cut).join(' '), x, y + best * 0.52);
}
const R_ = '#f00', G_ = '#0f0', B_ = '#00f';
/** Paints one board as masks. `ar` is width to height of the real board, the sheet cell is stretched to it later. */
export function paintMask(g: CanvasRenderingContext2D, CW: number, CH: number, a: string, b: string, st: number, i: number, ar = 4) {
  g.save(); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = 'lighter'; const H = 128, W = H * ar; g.scale(CW / W, CH / H); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (st === FLEX) { const f = [FB, FK, FO, FP][i % 4], bar = 32; g.fillStyle = G_; g.fillRect(0, H - bar, W, bar); g.fillRect(0, 0, W, 3); g.fillStyle = R_; name(g, a, W / 2, (H - bar) / 2 + 2, W - 34, H - bar - 20, f, f === FO ? '600' : f === FB ? '800' : '700'); g.fillStyle = B_; fit(g, b, W / 2, H - bar / 2 + 1, W - 24, 23, FB, '700'); }
  else if (st === PAINTED) { g.strokeStyle = G_; g.lineWidth = 6; g.strokeRect(7, 7, W - 14, H - 14); g.lineWidth = 2; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = R_; name(g, a, W / 2, 50, W - 54, 58, FR); g.fillStyle = B_; fit(g, b, W / 2, 98, W - 54, 23, FH, '700'); }
  else if (st === NEON) { g.strokeStyle = G_; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16); g.fillStyle = R_; name(g, a, W / 2, 50, W - 46, 62, FB, '800'); g.fillStyle = B_; fit(g, b, W / 2, 100, W - 46, 23, FH, '700'); }
  else if (st === LETTERS) { const f = [FP, FC, FO, FP][i % 4]; g.fillStyle = R_; name(g, a, W / 2, H / 2, W - 8, H - 14, f, f === FC ? '800' : f === FO ? '600' : '700'); }
  else if (st === PANEL) { const f = [FP, FC, FO, FC][i % 4]; g.fillStyle = R_; name(g, a, W / 2, b ? 52 : 66, W - 44, b ? 68 : 92, f, f === FC ? '800' : f === FO ? '600' : '700'); g.fillStyle = B_; if (b) { fit(g, b, W / 2, 104, W - 60, 21, FP, '700'); g.fillStyle = G_; g.fillRect(W * 0.06, 87, W * 0.88, 1.6); } }
  else if (st === BOX) { g.fillStyle = G_; g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H); g.fillStyle = R_; name(g, a, W / 2, b ? 50 : 66, W - 62, b ? 72 : 90, [FB, FP][i % 2], i % 2 ? '700' : '800'); g.fillStyle = B_; fit(g, b, W / 2, 105, W - 62, 23, FB, '700'); }
  g.restore();
}
/** Quads with name boards on them. `look` tells the colours of the board at a spot of the sheet. */
export abstract class SignBuf extends Buf {
  abstract look(u: number, v: number): { bg: number[]; ink: number[]; st: number; lit: number };
  geo(own = true) {
    const n = this.verts, a = new Float32Array(n * 4), e = new Float32Array(n * 2);
    for (let i = 0; i + 3 < n; i += 4) { let u = 0, v = 0; for (let q = 0; q < 4; q++) { u += this.u[(i + q) * 2] / 4; v += this.u[(i + q) * 2 + 1] / 4; } const l = this.look(u, v), k = this.c[i * 3]; for (let q = 0; q < 4; q++) { const j = i + q; a.set([l.ink[0], l.ink[1], l.ink[2], l.st], j * 4); e[j * 2] = l.lit; e[j * 2 + 1] = k; if (l.st !== LETTERS) { this.c[j * 3] = l.bg[0]; this.c[j * 3 + 1] = l.bg[1]; this.c[j * 3 + 2] = l.bg[2]; } } }
    const g = super.geo(own); g.setAttribute('ink', new THREE.BufferAttribute(a, 4)); g.setAttribute('glow', new THREE.BufferAttribute(e, 2)); return g;
  }
}
const MAIN = /* glsl */ `
{
  /* counted as if the picture had its full size, whatever it has been painted in */ vec2 ts=vec2(textureSize(map,0)); ts*=sheetW/ts.x; vec2 tx=vMapUv*ts; float px=max(length(dFdx(tx)),length(dFdy(tx))), w=clamp(px*.55,.05,.5); int st=int(vInk.w+.5);
  vec3 m=smoothstep(vec3(.5-w),vec3(.5+w),texture2D(map,vMapUv).rgb); vec3 bg=diffuseColor.rgb, ink=vInk.rgb, c=bg; float day=1.-uNight, sd=fract(sin(dot(floor(vWP.xz*.5),vec2(12.98,78.23)))*4375.5);
  if(st==4){ if(m.r<.5) discard; bEm=c*vGlow.x*step(.9,vGlow.y); bRough=.28; bMetal=.25; }
  else if(st==3){ c=mix(mix(mix(vec3(.86,.82,.72),vec3(.03,.08,.30),m.r),vec3(.42,.02,.02),m.g),vec3(.01,.12,.04),m.b); }
  else {
    float r3=texture2D(map,vMapUv,min(3.5,max(0.,3.5-log2(max(px,1.))))).r; bool rise=st==5||st==2||st==6; vec2 o=(rise?vec2(-1.5,1.9):vec2(-.8,1.1))/ts; float fade=clamp(1.4-px*.35,0.,1.);
    float sh=smoothstep(.2,.85,texture2D(map,vMapUv+o,1.).r)*fade; float gx=texture2D(map,vMapUv+vec2(1.3,0.)/ts).r-texture2D(map,vMapUv-vec2(1.3,0.)/ts).r, gy=texture2D(map,vMapUv+vec2(0.,1.3)/ts).r-texture2D(map,vMapUv-vec2(0.,1.3)/ts).r;
    if(st==0){ float g=fract(vMapUv.y*ts.y/128.); c=bg*mix(.72,1.18,smoothstep(.2,1.,g)); }
    if(st==5){ vec2 j=abs(fract(vMapUv*ts/vec2(171.,128.))-.5); c*=1.-.45*smoothstep(.4935,.4975,j.x)*fade; }
    c=mix(c,ink,m.g*(st==5?.75:st==6?.9:1.)); vec3 c3=st==0?bg*.9:st==1?vec3(.035):st==6?mix(ink,vec3(.03),.3):ink; c=mix(c,c3,m.b); c*=1.-(rise?.62:.42)*sh*(1.-m.r); vec3 face=ink; if(rise){ face*=1.+clamp((gx-gy)*1.5,-.55,.5)*fade; } c=mix(c,face,m.r);
    float lt=vGlow.x; bEm=st==2?ink*(m.r*1.5+m.b*.8+m.g*.8+r3*.32)*lt:st==5?ink*m.r*1.05*lt+mix(bg,ink,.6)*(r3*.42+.05)*lt*(1.-m.r):st==6?c*1.1*lt:c*.62*lt; bRough=st==5?.26:st==1?.62:.42; bMetal=st==5?.15*(1.-m.r):0.;
    if(st==0||st==1){ float d=texture2D(noiseT,vec2(vWP.x+vWP.z,vWP.y*.12)*.21).a, e=texture2D(noiseT,vec2(vWP.x+vWP.z,vWP.y)*.09).r; c=mix(c,vec3(dot(c,vec3(.33)))*1.1+.03,.05+.22*sd); c*=1.-.32*smoothstep(.5,.85,d)*sd; c=mix(c,vec3(.36,.31,.24),.16*smoothstep(.45,.8,e)); }
  }
  diffuseColor.rgb=c;
}
`;
/** `width` is that of the whole sheet at its full size, in pixels. */
export function boardMat(t: THREE.Texture, width: number) {
  const m = lit(new THREE.MeshStandardMaterial({ vertexColors: true, map: t, emissive: 0x000000, roughness: 0.5 }), {}), f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); s.uniforms.sheetW = { value: width }; s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 ink; attribute vec2 glow; varying vec4 vInk; varying vec2 vGlow;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk=ink; vGlow=glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float sheetW; varying vec4 vInk; varying vec2 vGlow; vec3 bEm=vec3(0.); float bRough=.5, bMetal=0.;\n#include <common>').replace('#include <map_fragment>', '').replace('#include <color_fragment>', '#include <color_fragment>\n' + MAIN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=bMetal;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=bEm*uNight;');
  };
  m.customProgramCacheKey = key('board'); return m;
}
