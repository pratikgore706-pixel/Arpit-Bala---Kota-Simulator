import * as THREE from 'three';
import './chunks';
import { finish, key } from './lean';

/** On computers with little memory, a large picture at half its size. */
export function thin<T extends HTMLCanvasElement | HTMLImageElement>(c: T, from = 1024): T | HTMLCanvasElement {
  if (!G.small || Math.max(c.width, c.height) < from) return c; const h = document.createElement('canvas'); h.width = c.width >> 1; h.height = c.height >> 1; const g = h.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, h.width, h.height); return h;
}

/** A canvas to paint on, in the units of its full size. On computers with little memory a large one is half as big from the start. */
export function sheet(w: number, h: number, from = 1024) { const c = document.createElement('canvas'), k = G.small && Math.max(w, h) >= from ? 0.5 : 1; c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d')!; g.scale(k, k); return [c, g] as const; }

/** Empties the canvas or the unpacked photo of a texture. As its `onUpdate`: as soon as the graphics card has it. */
export const letGo = (t: THREE.Texture) => { const c = t.image; if (c instanceof HTMLCanvasElement) c.width = c.height = 0; else if (typeof ImageBitmap !== 'undefined' && c instanceof ImageBitmap) c.close(); };
/** A picture that is painted once and then only needed on the graphics card. */
export class Painted extends THREE.CanvasTexture { onUpdate = letGo; }

/** Short pieces of work that can wait until the menu is open. */
export const chores: (() => void)[] = [];

/** Shows the first `n` of a crowd, and sends no more than those to the graphics card. */
export function crowd(m: THREE.InstancedMesh, n: number) { m.count = n; m.visible = n > 0; if (n) for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }

/** Uniforms every lit material shares. */
export const G = { /** counts the pictures of the game */ frame: 0, /** little memory: keep textures small */ small: false, /** the light is worked out the short way, see lean.ts */ lean: false,
  gridA: { value: null as THREE.Texture | null },
  gridB: { value: null as THREE.Texture | null },
  gridRect: { value: new THREE.Vector4(0, 0, 1, 1) }, // centre xz, size, 1 when any lamp is on
  fogColor: { value: new THREE.Color(0.02, 0.025, 0.04) },
  fogDensity: { value: 0.006 },
  night: { value: 1 },
  wet: { value: 0.7 },
  time: { value: 0 },
  noise: { value: null as THREE.Texture | null },
  /** the photo of grass that shows through on open earth */ turf: { value: null as THREE.Texture | null },
  refl: { value: null as THREE.Texture | null },
  reflOn: { value: 0 },
  reflMat: { value: new THREE.Matrix4() },
  res: { value: new THREE.Vector2(1, 1) },
  rain: { value: 0 },
};

/** Tileable value-noise texture: r coarse, g mid, b fine, a streaky. */
export function makeNoise(n = 256): THREE.DataTexture {
  const out = new Uint8Array(n * n * 4);
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // each layer is a coarse grid of chance, smoothed in between. Where a pixel lies in the grid is the same for a whole row or column
  const layer = (fx: number, fy: number) => {
    const g = Array.from({ length: fx * fy }, rnd), s = (t: number) => t * t * (3 - 2 * t), axis = (f: number) => { const at = new Int32Array(n), next = new Int32Array(n), k = new Float64Array(n); for (let q = 0; q < n; q++) { const u = (q / n) * f, i = Math.floor(u); at[q] = i % f; next[q] = (i + 1) % f; k[q] = s(u - i); } return { at, next, k }; }, X = axis(fx), Y = axis(fy), out = new Float64Array(n * n);
    for (let y = 0, o = 0; y < n; y++) { const r0 = Y.at[y] * fx, r1 = Y.next[y] * fx, b = Y.k[y]; for (let x = 0; x < n; x++, o++) { const a = X.k[x], i = X.at[x], j = X.next[x]; out[o] = (g[r0 + i] * (1 - a) + g[r0 + j] * a) * (1 - b) + (g[r1 + i] * (1 - a) + g[r1 + j] * a) * b; } } return out;
  };
  const L = [4, 8, 16, 32, 64, 128].map((f) => layer(f, f)), S = [layer(64, 3), layer(128, 6), layer(32, 4)];
  for (let i = 0, o = 0; i < n * n; i++, o += 4) {
    out[o] = 255 * (L[0][i] * 0.55 + L[1][i] * 0.28 + L[2][i] * 0.17);
    out[o + 1] = 255 * (L[2][i] * 0.5 + L[3][i] * 0.3 + L[4][i] * 0.2);
    out[o + 2] = 255 * (L[4][i] * 0.5 + L[5][i] * 0.5);
    out[o + 3] = 255 * (S[0][i] * 0.45 + S[1][i] * 0.25 + S[2][i] * 0.3);
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
/** The same noise read on the processor, so that plants can stand where the shader paints them. */
function noiseAt(u: number, v: number, ch: number) { const im = G.noise.value?.image as { data: Uint8Array; width: number } | undefined; if (!im) return 0.5; const n = im.width, x = (u - Math.floor(u)) * n - 0.5, y = (v - Math.floor(v)) * n - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (p: number, r: number) => im.data[(((r + n) % n) * n + ((p + n) % n)) * 4 + ch]; return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) / 255; }
/** How overgrown open ground is at a spot; plants from about 0.5. */
export const patchAt = (x: number, z: number) => noiseAt(x * 0.0093, z * 0.0093, 0) * 0.55 + noiseAt(x * 0.047, z * 0.047, 1) * 0.3 + noiseAt(x * 0.19, z * 0.19, 2) * 0.15;

const COMMON = /* glsl */ `
varying vec3 vWP;
uniform sampler2D gridA, gridB, noiseT;
uniform vec4 gridRect; uniform vec3 fogCol; uniform float fogDen, uNight, uWet, uTime;
vec3 gridIrr(vec3 p, out vec2 dir){
  vec2 q=(p.xz-gridRect.xy)/gridRect.z+.5; dir=vec2(0.);
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return vec3(0.);
  vec3 a=texture2D(gridA,q).rgb; vec2 b=texture2D(gridB,q).xy; float l=dot(a,vec3(.3,.5,.2))+1e-4; dir=b/l;
  vec2 e=smoothstep(vec2(.5),vec2(.42),abs(q-.5)); return a*e.x*e.y;
}
vec3 gHaze=vec3(0.); /* the light of the lamps in the haze */
`;

export type LitOpts = { grime?: number; ground?: 'road' | 'walk' | 'dirt' | 'tile'; skin?: boolean; windows?: boolean; leaf?: boolean; interior?: boolean; flood?: string; /** floodlight in pools of light, one to every bay and storey */ pools?: boolean; /** cut stone: where u is above 500 the stone is one piece without joints; 'marble' makes it white with grey veins */ cut?: 'sand' | 'marble'; tint?: boolean; /** sand, grit and litter along the edge of a road; red is how close the edge is */ dust?: boolean; /** open earth: dry grass grows in patches */ patch?: boolean };

/** Grime on walls: streaks from the roof, blotches, a dirty foot. For weak chips with half the looks at the noise. */
const GRIME = (k: string) => G.lean ? /* glsl */ `
      { mediump vec3 an=abs(normalize(vNormal)); highp float along=an.x>an.z?vWP.z:vWP.x, off=an.x>an.z?vWP.x:vWP.z; highp vec2 q=vec2(along,vWP.y); mediump float vert=1.-smoothstep(.5,.9,an.y), age=smoothstep(.34,.66,texture2D(noiseT,vWP.xz*.0061+.37).r); mediump vec3 bl=texture2D(noiseT,q*.037+off*.011).rgb; mediump float mi=texture2D(noiseT,q*.13).g;
        if(vert>0.){ mediump float st=texture2D(noiseT,vec2(along*.11+off*.07+vWP.y*.004,vWP.y*.013)).a, run=smoothstep(.56,.80,st)*smoothstep(.44,.62,bl.g)*(.06+.24*age), patchy=smoothstep(.50,.74,bl.r)*(.02+.13*age)+(mi-.5)*.10, foot=exp(-max(vWP.y-.02,0.)*(2.6-1.1*age))*(.17+.32*bl.r);
          diffuseColor.rgb*=1.-${k}*vert*clamp(run+patchy,-.08,.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.165,.12),${k}*vert*clamp(foot,0.,.62)); }
        diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.80,.70),smoothstep(.75,.95,an.y)*(.35+.5*bl.r))*mix(vec3(1.),vec3(1.03,.98,.90),.4*bl.r*age); }` : /* glsl */ `
      { vec3 an=abs(normalize(cross(dFdx(vWP),dFdy(vWP)))); float along=an.x>an.z?vWP.z:vWP.x, off=an.x>an.z?vWP.x:vWP.z;
        // one house was painted last Diwali, the next one ten years ago
        float age=smoothstep(.34,.66,texture2D(noiseT,vWP.xz*.0061+.37).r); vec2 q=vec2(along,vWP.y);
        float st=texture2D(noiseT,vec2(along*.11+off*.07+vWP.y*.004,vWP.y*.013)).a; float gate=texture2D(noiseT,q*vec2(.021,.017)+off*.03).r; float bl=texture2D(noiseT,q*.037+off*.011).r; float fi=texture2D(noiseT,q*.33).g, mi=texture2D(noiseT,q*.11).g;
        float vert=1.-smoothstep(.5,.9,an.y);
        float run=smoothstep(.56,.80,st)*smoothstep(.47,.66,gate)*(.06+.24*age);
        float patchy=smoothstep(.50,.74,bl)*(.02+.13*age)+(fi-.5)*.05+(mi-.5)*.05;
        float foot=exp(-max(vWP.y-.02,0.)*(2.6-1.1*age))*(.17+.32*bl);
        diffuseColor.rgb*=1.-${k}*vert*clamp(run+patchy,-.08,.7);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.165,.12),${k}*vert*clamp(foot,0.,.62));
        float flat_=smoothstep(.75,.95,an.y); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.80,.70),flat_*(.35+.5*bl));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.03,.98,.90),.4*bl*age); }`;

/** Adds lamp-grid light, fog, grime and wetness to a standard material. */
export function lit<T extends THREE.Material>(m: T, o: LitOpts = {}): T {
  (m as any).fog = false;
  m.onBeforeCompile = (s) => {
    const q = G.lean; Object.assign(s.uniforms, { gridA: G.gridA, gridB: G.gridB, gridRect: G.gridRect, fogCol: G.fogColor, fogDen: G.fogDensity, uNight: G.night, uWet: G.wet, uTime: G.time, noiseT: G.noise, reflT: G.refl, reflOn: G.reflOn, reflMat: G.reflMat, uRain: G.rain }); if (o.patch) s.uniforms.turfT = G.turf;
    if (o.leaf) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed.x+=(sin(uTime*1.3+position.x*2.+position.y*3.)*.014+sin(uTime*.6+position.y*.4)*.008)*max(0.,position.y-2.);transformed.z+=cos(uTime*1.1+position.z*2.5)*.014*max(0.,position.y-2.);\n#include <project_vertex>');
    if (!q) s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (o.leaf ? 'uniform float uTime;' : ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp_=instanceMatrix*wp_;
        #endif
        vWP=(modelMatrix*wp_).xyz;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (q ? '' : COMMON) + (o.ground ? `${q ? '' : 'uniform sampler2D reflT; uniform float reflOn, uRain; uniform mat4 reflMat;'} float wetM=0.;` : '') + (o.patch ? 'uniform sampler2D turfT;' : ''));
    // shirts of the crowd: swaps the cloth colour and keeps print and folds
    if (o.tint) { Object.assign(s.uniforms, { tA: { value: m.userData.from }, tB: { value: m.userData.to } }); f = f.replace('#include <common>', '#include <common>\nuniform vec3 tA,tB;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 c0=diffuseColor.rgb; float k=smoothstep(.90,.97,dot(normalize(c0+1e-4),normalize(tA))); float l=dot(c0,vec3(.3,.5,.2))/dot(tA,vec3(.3,.5,.2)); diffuseColor.rgb=mix(c0,tB*l,k); }`); }
    if (o.grime) f = f.replace('#include <color_fragment>', '#include <color_fragment>' + GRIME(o.grime.toFixed(2)));
    if (o.ground === 'tile') { /* polished floor inside a building */
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nwetM=.34;');
    } else if (o.ground) {
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
        { float a=texture2D(noiseT,vWP.xz*.021).r, b=texture2D(noiseT,vWP.xz*.083).g;
          ${o.ground === 'road' ? `diffuseColor.rgb*=.78+.50*a; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.215,.16)*(.6+.8*b),.34*smoothstep(.42,.78,b*.6+a*.5)); float fi=texture2D(noiseT,vWP.xz*.37).b; diffuseColor.rgb*=.9+.2*fi;
          vec2 pc=floor(vWP.xz/5.5); float ph=fract(sin(dot(pc,vec2(12.98,78.23)))*4375.5); vec2 pf=abs(fract(vWP.xz/5.5+ph*.3)-.5); if(ph>.88) diffuseColor.rgb*=mix(1.,.74,smoothstep(.285,.27,max(pf.x*1.3,pf.y)+(fi-.5)*.03));
          if(uWet>0.) wetM=uWet*smoothstep(.50-.12*uRain,.60,a*.62+b*.30+textureLod(noiseT,vWP.xz*.0043,0.).r*.12+.02);` : o.ground === 'walk' ? `diffuseColor.rgb*=.6+.6*a; wetM=uWet*.35*smoothstep(.6,.75,a*.6+b*.4);` : `#ifdef USE_MAP
          { /* a second, larger and turned copy of the photo breaks up the rows of tiles that open land shows from a height */ vec3 m2=texture2D(map,mat2(.8,.6,-.6,.8)*vMapUv*.231+.37).rgb; diffuseColor.rgb*=mix(vec3(1.),(m2+.03)/(sampledDiffuseColor.rgb+.03),mix(.2,.66,smoothstep(8.,70.,distance(vWP,cameraPosition)))); }
          #endif
          diffuseColor.rgb*=.72+.56*a; diffuseColor.rgb*=.86+.28*b; wetM=uWet*.25*smoothstep(.55,.7,a);${o.patch ? ` { float pv=texture2D(noiseT,vWP.xz*.0093).r*.55+texture2D(noiseT,vWP.xz*.047).g*.30+texture2D(noiseT,vWP.xz*.19).b*.15, br=texture2D(noiseT,vWP.xz*.41).g; vec3 gc=texture2D(turfT,vWP.xz*.34).rgb; gc=mix(gc*vec3(1.75,1.30,.72),gc*vec3(1.12,1.08,.80),smoothstep(.57,.72,pv)); diffuseColor.rgb=mix(diffuseColor.rgb,gc*(.8+.4*a),smoothstep(.47,.60,pv+(br-.5)*.10)*.80); }` : ''}`}
          diffuseColor.rgb*=1.-.22*uWet; diffuseColor.rgb*=1.-.45*wetM; }`);
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*(1.-.32*uWet),.045,wetM);');
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 fl=up;
          if(uRain>.01&&wetM>.2){ vec2 q=vWP.xz*3.; vec2 c=floor(q); float r=fract(sin(dot(c,vec2(41.3,289.1)))*4758.5); float t=fract(uTime*1.4+r); vec2 d=fract(q)-.5-(vec2(r,fract(r*7.))-.5)*.4; float l=length(d); float w=sin((l-t*.5)*50.)*smoothstep(.09,.0,abs(l-t*.5))*(1.-t); fl=normalize(up+(viewMatrix*vec4(d.x/l*w,0.,d.y/l*w,0.)).xyz*.35*uRain); }
          normal=normalize(mix(normal,fl,wetM)); }`);
    }
    if (o.dust) f = f.replace('#include <color_fragment>', `
      { vec2 q=vWP.xz; float k=vColor.r, big=texture2D(noiseT,q*.047).r, mid=texture2D(noiseT,q*.19).g, fi=texture2D(noiseT,q*.83).b, gr=texture2D(noiseT,q*3.7).b; float a=smoothstep(.60,1.10,k*.92+(big-.5)*.75+(mid-.5)*.8+(fi-.5)*.45)*(.42+.75*gr);
        vec3 c=mix(vec3(.24,.195,.135),vec3(.43,.365,.265),mid*.6+gr*.5); float l=0.; vec2 g=q*6.5, id=floor(g); float h=fract(sin(dot(id,vec2(41.3,289.1)))*4758.5); if(h>.93-.05*k){ float t=h*913.; vec2 f=fract(g)-.5; f=mat2(cos(t),-sin(t),sin(t),cos(t))*f; float e=fract(h*77.7); l=e>.86?1.-smoothstep(.16,.18,max(abs(f.x),abs(f.y)*1.5)):1.-smoothstep(.22,.27,length(f*vec2(1.,2.6+e))); c=mix(c,e>.95?vec3(.55,.05,.04):e>.90?vec3(.06,.16,.42):e>.86?vec3(.62,.60,.55):e>.5?vec3(.24,.13,.05):e>.25?vec3(.42,.30,.08):vec3(.13,.17,.05),l); l*=smoothstep(.1,.45,k); }
        diffuseColor=vec4(c,clamp(max(a,l),0.,1.)*smoothstep(0.,.12,k)); }`);
    if (q) f = finish(f, o); else f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(gridRect.w>.5){ vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 gd; vec3 irr=gridIrr(vWP,gd); gHaze=irr*.05*uNight; { float h=max(vWP.y-4.5,0.); irr*=exp(-h*h*.045); } float gl=min(length(gd),1.); vec3 L=normalize(vec3(gd.x,.35+.9*(1.-gl),gd.y)+vec3(1e-4));
        float up=clamp(wn.y,0.,1.); float wd=max(dot(wn.xz,gd),0.);
        float k=.10+.62*up+.95*wd${o.leaf || o.skin ? '+.18' : ''};
        reflectedLight.indirectDiffuse+=irr*k*diffuseColor.rgb*(1.-metalnessFactor);
        vec3 V=normalize(cameraPosition-vWP), H=normalize(L+V); float r=max(roughnessFactor,.12), a2=r*r*r*r, nh=max(dot(wn,H),0.), dd=nh*nh*(a2-1.)+1.; float fr=.04+.96*pow(clamp(1.-dot(V,H),0.,1.),5.);
        vec3 f0=mix(vec3(fr),diffuseColor.rgb,metalnessFactor);
        reflectedLight.indirectSpecular+=irr*f0*min(a2/(3.14*dd*dd),14.)*.22*max(dot(wn,L),0.);
        ${o.skin ? `reflectedLight.indirectDiffuse+=irr*diffuseColor.rgb*vec3(.22,.07,.04);` : ''}
      }${o.leaf ? '\n      reflectedLight.indirectSpecular*=.3;' : ''}
      ${o.ground ? `if(reflOn>.5){ vec4 rp=reflMat*vec4(vWP,1.); vec2 q=rp.xy/rp.w; vec3 wn=inverseTransformDirection(normal,viewMatrix); q+=wn.xz*.10; vec3 V=normalize(cameraPosition-vWP); float fz=.03+.97*pow(clamp(1.-V.y,0.,1.),5.);
          vec3 rc=texture2D(reflT,q).rgb; vec3 rb=(texture2D(reflT,q+vec2(0.,.02)).rgb+texture2D(reflT,q-vec2(0.,.02)).rgb+texture2D(reflT,q+vec2(.006,.045)).rgb+texture2D(reflT,q-vec2(.006,.045)).rgb+rc)*.2;
          reflectedLight.indirectSpecular+=mix(rb*.35,rc,wetM)*fz*(.25*uWet+.95*wetM); }` : ''}`);
    // floodlights on monuments: warm or white light from below that keeps the relief readable
    if (o.flood) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); float sh=.30+.70*max(0.,dot(wn,normalize(vec3(.35,-.18,.9))))+.35*max(0.,dot(wn,normalize(vec3(-.8,-.3,-.3)))); sh*=.55+.45*exp(-max(vWP.y,0.)*.05); ${o.pools ? 'vec3 an=abs(wn); float al=an.x>an.z?vWP.z:vWP.x, h=mod(max(vWP.y-1.15,0.),4.55), u=(fract(al/3.65)-.5)*3.65; sh=sh*.42+(1.-smoothstep(.55,.9,an.y))*smoothstep(.85,1.25,vWP.y)*1.15*exp(-h*.62)*exp(-u*u/(.10+h*h*.22+h*.12));' : ''} totalEmissiveRadiance+=diffuseColor.rgb*vec3(${o.flood})*uNight*sh; }`);
    // leaves keep the soft normals of the whole crown on both faces, and let the sun shine through them
    if (o.leaf) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Leaf(const in IncidentLight l, const in vec3 P, const in vec3 n, const in vec3 V, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){ vec3 s0=r.directSpecular; RE_Direct_Physical(l,P,n,V,cn,m,r); r.directSpecular=mix(s0,r.directSpecular,.16); float b=clamp(.5-dot(n,l.direction)*.5,0.,1.); float w=pow(max(dot(-V,l.direction),0.),3.); r.directDiffuse+=l.color*BRDF_Lambert(m.diffuseColor)*vec3(1.05,1.25,.30)*(b*.62+w*.62); }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf`)
      // small leaves would thin out with distance; this keeps the crown as full as it is up close
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 tx=vMapUv*1024.; float lv=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx))))); diffuseColor.a*=1.+lv*.32; }`);
    if (o.cut) f = f.replace('#include <map_fragment>', `{ vec4 bl=texture2D(map,vMapUv); vec2 q=vMapUv-vec2(1000.,0.); float one=step(500.,vMapUv.x); float a=texture2D(noiseT,q*.43).g, b=texture2D(noiseT,q*.11+.3).r, e=texture2D(noiseT,q*1.9).b;
        ${o.cut === 'sand' ? 'vec3 st=vec3(.70,.64,.57)*(.80+.16*a+.14*b+.12*e); diffuseColor.rgb*=mix(bl.rgb,st,one);' : `vec2 w=mix(vMapUv,q,one); float n1=texture2D(noiseT,w*vec2(.17,.11)+.1).r, n2=texture2D(noiseT,w*vec2(.61,.37)).g, v=abs(n1*.7+n2*.3-.5); float vein=smoothstep(.0,.035,v)*.5+.5*smoothstep(.0,.11,v); vec3 st=mix(vec3(.60,.61,.62),vec3(.88,.865,.835),.35+.65*vein)*(.93+.12*a); float jo=smoothstep(.10,.34,bl.g); diffuseColor.rgb*=st*mix(mix(.62,1.,jo),1.,one);`} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float one=step(500.,vMapUv.x); normal=normalize(mix(normal,normalize(vNormal)*(gl_FrontFacing?1.:-1.),one)); }`);
    if (o.windows) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uNight;');
    f = f.replace('#include <fog_fragment>', `{ float d=length(cameraPosition-vWP); float hf=exp(-max(vWP.y,0.)*.03); float fa=1.-exp(-d*fogDen*mix(.6,1.,hf));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogCol+gHaze,fa); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = key(JSON.stringify(o));
  return m;
}
