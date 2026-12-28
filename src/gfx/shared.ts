import * as THREE from 'three';

/** Uniforms every lit material shares. */
export const G = { /** little memory: keep textures small */ small: false,
  gridA: { value: null as THREE.Texture | null },
  gridB: { value: null as THREE.Texture | null },
  gridRect: { value: new THREE.Vector4(0, 0, 1, 1) }, // centre xz, size, unused
  fogColor: { value: new THREE.Color(0.02, 0.025, 0.04) },
  fogDensity: { value: 0.006 },
  night: { value: 1 },
  wet: { value: 0.7 },
  time: { value: 0 },
  noise: { value: null as THREE.Texture | null },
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
  const layer = (fx: number, fy: number) => {
    const g = Array.from({ length: fx * fy }, rnd);
    return (x: number, y: number) => {
      const u = (x / n) * fx, v = (y / n) * fy, i = Math.floor(u), j = Math.floor(v);
      const s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
      const q = (p: number, r: number) => g[((r + fy) % fy) * fx + ((p + fx) % fx)];
      return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    };
  };
  const L = [4, 8, 16, 32, 64, 128].map((f) => layer(f, f));
  const S = [layer(64, 3), layer(128, 6), layer(32, 4)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4, v = L.map((f) => f(x, y));
    out[o] = 255 * (v[0] * 0.55 + v[1] * 0.28 + v[2] * 0.17);
    out[o + 1] = 255 * (v[2] * 0.5 + v[3] * 0.3 + v[4] * 0.2);
    out[o + 2] = 255 * (v[4] * 0.5 + v[5] * 0.5);
    out[o + 3] = 255 * (S[0](x, y) * 0.45 + S[1](x, y) * 0.25 + S[2](x, y) * 0.3);
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const COMMON = /* glsl */ `
varying vec3 vWP;
uniform sampler2D gridA, gridB, noiseT;
uniform vec4 gridRect; uniform vec3 fogCol; uniform float fogDen, uNight, uWet, uTime;
vec3 gridIrr(vec3 p, out vec2 dir){
  vec2 q=(p.xz-gridRect.xy)/gridRect.z+.5; dir=vec2(0.);
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return vec3(0.);
  vec3 a=texture2D(gridA,q).rgb; vec2 b=texture2D(gridB,q).xy; float l=dot(a,vec3(.3,.5,.2))+1e-4; dir=b/l;
  float h=max(p.y-4.5,0.); vec2 e=smoothstep(vec2(.5),vec2(.42),abs(q-.5));
  return a*exp(-h*h*.045)*e.x*e.y;
}
`;

export type LitOpts = { grime?: number; ground?: 'road' | 'walk' | 'dirt' | 'tile'; skin?: boolean; windows?: boolean; leaf?: boolean; interior?: boolean; flood?: string; tint?: boolean };

/** Adds lamp-grid light, fog, grime and wetness to a standard material. */
export function lit<T extends THREE.Material>(m: T, o: LitOpts = {}): T {
  (m as any).fog = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gridA: G.gridA, gridB: G.gridB, gridRect: G.gridRect, fogCol: G.fogColor, fogDen: G.fogDensity, uNight: G.night, uWet: G.wet, uTime: G.time, noiseT: G.noise, reflT: G.refl, reflOn: G.reflOn, reflMat: G.reflMat, uRain: G.rain });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (o.leaf ? 'uniform float uTime;' : ''))
      .replace('#include <project_vertex>', (o.leaf ? 'transformed.x+=sin(uTime*1.3+position.x*2.+position.y*3.)*.03*max(0.,position.y-2.);transformed.z+=cos(uTime*1.1+position.z*2.5)*.03*max(0.,position.y-2.);\n' : '') + `#include <project_vertex>
        vec4 wp_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp_=instanceMatrix*wp_;
        #endif
        vWP=(modelMatrix*wp_).xyz;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + (o.ground ? 'uniform sampler2D reflT; uniform float reflOn, uRain; uniform mat4 reflMat; float wetM=0.;' : ''));
    // shirts of the crowd: swaps the cloth colour and keeps print and folds
    if (o.tint) { Object.assign(s.uniforms, { tA: { value: m.userData.from }, tB: { value: m.userData.to } }); f = f.replace('#include <common>', '#include <common>\nuniform vec3 tA,tB;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 c0=diffuseColor.rgb; float k=smoothstep(.90,.97,dot(normalize(c0+1e-4),normalize(tA))); float l=dot(c0,vec3(.3,.5,.2))/dot(tA,vec3(.3,.5,.2)); diffuseColor.rgb=mix(c0,tB*l,k); }`); }
    if (o.grime) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 an=abs(normalize(cross(dFdx(vWP),dFdy(vWP)))); float along=an.x>an.z?vWP.z:vWP.x;
        float st=texture2D(noiseT,vec2(along*.13+vWP.y*.006,vWP.y*.02)).a*.75+texture2D(noiseT,vec2(along*.013,vWP.y*.03)).r*.25; float bl=texture2D(noiseT,vec2(along,vWP.y)*.045).r; float fi=texture2D(noiseT,vec2(along,vWP.y)*.31).g;
        float vert=1.-smoothstep(.5,.9,an.y);
        float g=smoothstep(.50,.74,st)*.26+smoothstep(.5,.72,bl)*.20+(fi-.5)*.12;
        float low=exp(-max(vWP.y,0.)*1.5)*(.35+.5*bl);
        diffuseColor.rgb*=1.-${o.grime.toFixed(2)}*vert*clamp(g+low,0.,.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.97,.84),.5*bl); }`);
    if (o.ground === 'tile') { /* polished floor inside a building */
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nwetM=.34;');
    } else if (o.ground) {
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
        { float a=texture2D(noiseT,vWP.xz*.021).r, b=texture2D(noiseT,vWP.xz*.083).g, c=texture2D(noiseT,vWP.xz*.0043).r;
          ${o.ground === 'road' ? `diffuseColor.rgb*=.62+.62*a; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.19,.145),.42*smoothstep(.45,.75,b*.6+a*.5));
          vec2 pc=floor(vWP.xz/5.5); float ph=fract(sin(dot(pc,vec2(12.98,78.23)))*4375.5); vec2 pf=abs(fract(vWP.xz/5.5+ph*.3)-.5); if(ph>.86) diffuseColor.rgb*=mix(1.,.62,step(max(pf.x*1.3,pf.y),.27));
          wetM=uWet*smoothstep(.50-.12*uRain,.60,a*.62+b*.30+c*.12+.02);` : o.ground === 'walk' ? `diffuseColor.rgb*=.6+.6*a; wetM=uWet*.35*smoothstep(.6,.75,a*.6+b*.4);` : `diffuseColor.rgb*=.55+.7*a; wetM=uWet*.25*smoothstep(.55,.7,a);`}
          diffuseColor.rgb*=1.-.22*uWet; diffuseColor.rgb*=1.-.45*wetM; }`);
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*(1.-.32*uWet),.045,wetM);');
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 fl=up;
          if(uRain>.01&&wetM>.2){ vec2 q=vWP.xz*3.; vec2 c=floor(q); float r=fract(sin(dot(c,vec2(41.3,289.1)))*4758.5); float t=fract(uTime*1.4+r); vec2 d=fract(q)-.5-(vec2(r,fract(r*7.))-.5)*.4; float l=length(d); float w=sin((l-t*.5)*50.)*smoothstep(.09,.0,abs(l-t*.5))*(1.-t); fl=normalize(up+(viewMatrix*vec4(d.x/l*w,0.,d.y/l*w,0.)).xyz*.35*uRain); }
          normal=normalize(mix(normal,fl,wetM)); }`);
    }
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 gd; vec3 irr=gridIrr(vWP,gd); float gl=min(length(gd),1.); vec3 L=normalize(vec3(gd.x,.35+.9*(1.-gl),gd.y)+vec3(1e-4));
        float up=clamp(wn.y,0.,1.); float wd=max(dot(wn.xz,gd),0.);
        float k=.10+.62*up+.95*wd${o.leaf || o.skin ? '+.18' : ''};
        reflectedLight.indirectDiffuse+=irr*k*diffuseColor.rgb*(1.-metalnessFactor);
        vec3 V=normalize(cameraPosition-vWP), H=normalize(L+V); float r=max(roughnessFactor,.12), a2=r*r*r*r, nh=max(dot(wn,H),0.), dd=nh*nh*(a2-1.)+1.; float fr=.04+.96*pow(clamp(1.-dot(V,H),0.,1.),5.);
        vec3 f0=mix(vec3(fr),diffuseColor.rgb,metalnessFactor);
        reflectedLight.indirectSpecular+=irr*f0*min(a2/(3.14*dd*dd),14.)*.22*max(dot(wn,L),0.);
        ${o.skin ? `reflectedLight.indirectDiffuse+=irr*diffuseColor.rgb*vec3(.22,.07,.04);` : ''}
      }
      ${o.ground ? `if(reflOn>.5){ vec4 rp=reflMat*vec4(vWP,1.); vec2 q=rp.xy/rp.w; vec3 wn=inverseTransformDirection(normal,viewMatrix); q+=wn.xz*.10; vec3 V=normalize(cameraPosition-vWP); float fz=.03+.97*pow(clamp(1.-V.y,0.,1.),5.);
          vec3 rc=texture2D(reflT,q).rgb; vec3 rb=(texture2D(reflT,q+vec2(0.,.02)).rgb+texture2D(reflT,q-vec2(0.,.02)).rgb+texture2D(reflT,q+vec2(.006,.045)).rgb+texture2D(reflT,q-vec2(.006,.045)).rgb+rc)*.2;
          reflectedLight.indirectSpecular+=mix(rb*.35,rc,wetM)*fz*(.25*uWet+.95*wetM); }` : ''}`);
    // floodlights on monuments: warm or white light from below that keeps the relief readable
    if (o.flood) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); float sh=.30+.70*max(0.,dot(wn,normalize(vec3(.35,-.18,.9))))+.35*max(0.,dot(wn,normalize(vec3(-.8,-.3,-.3)))); sh*=.55+.45*exp(-max(vWP.y,0.)*.05); totalEmissiveRadiance+=diffuseColor.rgb*vec3(${o.flood})*uNight*sh; }`);
    if (o.windows) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=uNight;');
    f = f.replace('#include <fog_fragment>', `{ float d=length(cameraPosition-vWP); float hf=exp(-max(vWP.y,0.)*.03); float fa=1.-exp(-d*fogDen*mix(.6,1.,hf)); vec2 gd2; vec3 fi=gridIrr(vec3(vWP.x,min(vWP.y,4.),vWP.z),gd2);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogCol+fi*.05*uNight,fa); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify(o);
  return m;
}
