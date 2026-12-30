import * as THREE from 'three';
import { Buf } from '../world/geo';
import { G, lit } from './shared';
import { key } from './lean';
import { ROOM_MAIN, ROOMS } from './rooms';

/**
 * Windows without a picture of a window. Every opening is one flat quad. The shader sets the glass back into the wall, draws
 * the frame, the sliding panes, the iron grill and the curtain, looks into a room behind it and mirrors the street in the glass.
 */
/** The light of the sky, shared so glass can mirror it. */
export const SKY = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) } };

/** Kinds of opening, the low three bits of the cell number. 8 more means somebody has the light on. From 16 on come the rooms of rooms.ts. */
export const WIN = { panes: 0, curtain: 1, slide: 2, door: 3, blind: 4, old: 5, glass: 6, net: 7 } as const;

/** Openings only. Turns the cell numbers in the uvs into what the shader needs: size in metres, a seed and the kind. */
export class WinBuf extends Buf {
  geo(own = true) {
    const n = this.verts, w = new Float32Array(n * 4), u = new Float32Array(n * 2);
    for (let i = 0; i + 3 < n; i += 4) {
      const p = this.p, a = i * 3, b = a + 3, d = a + 9, W = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), H = Math.hypot(p[d] - p[a], p[d + 1] - p[a + 1], p[d + 2] - p[a + 2]);
      const lo = Math.min(this.u[i * 2], this.u[i * 2 + 2]), kind = Math.min(3, Math.floor(lo * 4 + 0.02)) + 4 * Math.max(0, 3 - Math.floor(this.u[i * 2 + 1] * 4 + 0.02)), s = Math.sin(p[a] * 12.9898 + p[a + 1] * 37.719 + p[a + 2] * 78.233) * 43758.5453, sd = s - Math.floor(s);
      for (let q = 0; q < 4; q++) { w.set([W, H, sd, kind], (i + q) * 4); u[(i + q) * 2] = q === 1 || q === 2 ? 1 : 0; u[(i + q) * 2 + 1] = q > 1 ? 1 : 0; }
    }
    const g = super.geo(own); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('win', new THREE.BufferAttribute(w, 4)); return g;
  }
}

/** What any smooth surface sees of the street around it. */
export const MIRROR = /* glsl */ `
uniform vec3 skZ, skH, skS, skD;
float h1(float n){ return fract(sin(n*91.3458)*47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 skyAt(vec3 r){ float y=max(r.y,0.); vec3 c=mix(skH,skZ,sqrt(y)); float s=max(dot(r,skD),0.); return c+skS*(pow(s,300.)*6.+pow(s,24.)*.35); }
/* what a pane shows of the street: the houses across the road, then the sky above them */
vec3 street(vec3 r, float day){
  float hz=max(length(r.xz),.02), D=12., y=vWP.y+r.y/hz*D, al=atan(r.z,r.x)*D;
  float c=floor(al/11.), top=8.+9.*h1(c+3.7); vec3 s=skyAt(r)*mix(.9,1.,day);
  if(y<.1) return mix(vec3(.012),vec3(.16,.145,.12),day);
  if(y>top) return s;
  vec3 w=mix(vec3(.62,.54,.42),vec3(.5,.52,.5),h1(c+9.1)); w=mix(w,vec3(.55,.3,.2),step(.82,h1(c+5.)))*mix(.05,.62,day);
  vec2 g=fract(vec2(al/2.9,y/3.1)); float o=step(.24,g.x)*step(g.x,.74)*step(.3,g.y)*step(g.y,.74); w=mix(w,vec3(.05,.06,.075)*mix(.3,1.,day),o*.6);
  if(uNight>.5&&o>.5&&h2(vec2(floor(al/2.9),floor(y/3.1)+c))>.66) w=vec3(.9,.62,.3)*.55*uNight;
  return w;
}
`;
/** The same for flat glass in a wall: the front across the road runs parallel to it, so its lines meet where the lines of the wall meet. */
const ACROSS = /* glsl */ `
vec3 across(vec3 r, vec3 N, vec3 T, float day){
  float k=max(dot(r,N),.04), D=12.; vec3 q=vWP+r*(D/k); float al=dot(q,T), y=q.y, c=floor(al/9.5), u=al-c*9.5, top=6.+11.*h1(c+3.7), far_=smoothstep(.22,.05,k); vec3 s=skyAt(r)*mix(.9,1.,day);
  if(y<.1) return mix(vec3(.012),vec3(.17,.155,.13),day); if(y>top) return s;
  float a=h1(c+9.1), b=h1(c+5.); vec3 w=a<.35?vec3(.62,.54,.42):a<.6?vec3(.56,.55,.52):a<.8?vec3(.62,.42,.34):vec3(.42,.50,.52); w*=mix(.045,.55,day);
  float fy=fract(y/3.1), n=floor(2.+2.*b), f=fract(u/9.5*n); vec3 o=vec3(.045,.055,.07)*mix(.25,1.,day);
  float win=step(.26,f)*step(f,.74)*step(.30,fy)*step(fy,.76); w=mix(w,o,win*.9); w*=1.-.45*smoothstep(.1,.0,fy)*step(3.2,y); w=mix(w,w*1.25,step(.93,fy)); if(b>.55&&y>3.2) w=mix(w,mix(w,vec3(.35,.12,.08)*mix(.08,1.,day),.6),step(fy,.3)*step(.08,fy)); w*=mix(1.,.72,step(u,.25));
  if(uNight>.5&&win>.5&&h2(vec2(floor(u/9.5*n)+c*7.,floor(y/3.1)))>.62) w=vec3(.9,.62,.3)*.55*uNight;
  return mix(w,s*.55,far_*day);
}
`;
export const mirrorU = () => ({ skZ: SKY.zen, skH: SKY.hor, skS: SKY.sunC, skD: SKY.sunD });
const GLSL = /* glsl */ `
varying vec4 vWin; varying vec2 vQ; uniform float uGloss;
float wGlass=0.; float wRough=.6; vec3 wEmit=vec3(0.);
${MIRROR}${ACROSS}
/* a line of half width w around 0, soft at one pixel */
float ln(float d, float w, float a){ return 1.-smoothstep(w-a*.5,w+a*.5,abs(d)); }
${ROOMS}
`;
const MAIN = /* glsl */ `
{
  float W=vWin.x,H=vWin.y,sd=floor(vWin.z*4096.+.5)/4096.,kd=mod(floor(vWin.w+.5),8.); bool on=vWin.w>7.5||(uNight>.3&&abs(kd-3.)>.5&&h1(sd*13.7+9.)<.36), door=abs(kd-3.)<.5, full=abs(kd-6.)<.5; vec2 S=vec2(W,H); vec2 pu=vQ*S, p=clamp(pu,vec2(0.),S); float day=1.-uNight;
  vec3 N=inverseTransformDirection(normalize(vNormal),viewMatrix); N=normalize(vec3(N.x,0.,N.z)+vec3(1e-5,0.,0.)); vec3 T=vec3(N.z,0.,-N.x);
  vec3 V=normalize(vWP-cameraPosition); vec3 d=vec3(dot(V,T),V.y,max(-dot(V,N),.02)); float px=max(length(vec2(dFdx(pu.x),dFdy(pu.x))),length(vec2(dFdx(pu.y),dFdy(pu.y))))+1e-4; /* pixels on an edge ask for points just outside the pane, hence the clamp */
  vec3 tint=vColor.rgb; bool wall=full&&(W>2.3||H>2.6)||tint.b>tint.r*1.25; float s1=h1(sd*17.3+1.),s2=h1(sd*31.7+2.),s3=h1(sd*53.1+3.),s4=h1(sd*71.9+4.),s5=h1(sd*97.3+5.);
  float rec=(wall?.035:door?.09:.12)*(1.-smoothstep(.05,.2,px))+.002; vec3 plaster=vec3(.62,.59,.53);
  vec3 L=vec3(dot(skD,T),skD.y,dot(skD,N)); /* which way the glass mirrors, and how much */ vec3 mr=vec3(0.,1.,0.),mw=vec3(0.);
  if(vWin.w>15.5){
${ROOM_MAIN}
  } else {
  /* 1. the opening is as deep as the wall */
  vec2 p1=p+d.xy*(rec/d.z); vec2 lo=step(p1,vec2(0.)),hi=step(S,p1);
  if(lo.x+hi.x+lo.y+hi.y>.5){
    float tx=d.x>0.?(W-p.x)/d.x:-p.x/d.x, ty=d.y>0.?(H-p.y)/d.y:-p.y/d.y; float t=min(tx,ty); float z=clamp(t*d.z/rec,0.,1.); bool side=tx<ty;
    diffuseColor.rgb=(wall?vec3(.09,.095,.10):plaster)*(side?.62:(d.y>0.?.34:1.05))*mix(1.,.6,z); wRough=.9;
  } else {
    /* 2. frame and panes */
    float pw=door?W:wall?(W>2.?W/max(1.,floor(W/1.15+.5)):W):(W>1.9?W/3.:W/2.); float n=floor(p1.x/pw); float fx=p1.x-n*pw; float edge=min(min(p1.x,W-p1.x),min(p1.y,H-p1.y)); float fw=wall?.03:.045;
    float fr=1.-smoothstep(fw-px*.5,fw+px*.5,edge); float mu=min(fx,pw-fx); if(!door) fr=max(fr,1.-smoothstep(fw*.62-px*.5,fw*.62+px*.5,mu)); 
    float tr=wall?(H>2.6?H*.34:H*.3):(H>1.55&&!door&&s2>.35?H-.42:-1.); if(tr>0.) fr=max(fr,ln(p1.y-tr,.022,px)); if(wall&&H>2.4) fr=max(fr,ln(p1.y-H*.72,.018,px));
    vec3 fc=wall?mix(vec3(.10,.105,.11),vec3(.5,.51,.52),step(.7,s1)):s1<.30?vec3(.56,.57,.58):s1<.52?vec3(.16,.105,.07):s1<.74?vec3(.80,.79,.75):s1<.86?vec3(.035,.035,.04):vec3(.30,.16,.085);
    vec2 sh=p1+vec2(L.x,L.y)*(rec/max(L.z,.03)); float sunny=L.z>0.02&&sh.x>0.&&sh.x<W&&sh.y>0.&&sh.y<H?1.:.42;
    if(door&&!on){ /* flush door in teak ply or painted steel */
      vec3 dc=s3<.45?vec3(.20,.095,.045):s3<.7?vec3(.30,.17,.09):s3<.85?vec3(.17,.22,.25):vec3(.42,.38,.31); vec2 g=abs(fract(vec2(p1.x/W,p1.y/H*2.)*vec2(1.,1.))-.5); float pan=ln(max(g.x*W-.27,g.y*H*.5-.40*H*.25-.2),.012,px);
      diffuseColor.rgb=mix(dc*(.86+.14*sin(p1.y*31.+sin(p1.x*47.)*2.)),fc*.8,fr)*(1.-.45*pan)*sunny; if(length((p1-vec2(W-.11,1.02))*vec2(1.,.5))<.028) diffuseColor.rgb=vec3(.6,.58,.5); wRough=.5;
    } else {
      /* 3. iron grill in front of the glass */
      float gr=0.; vec2 p2=p+d.xy*(rec*.32/d.z); bool grill=!full&&!door&&s4<.78; if(grill){ float gs=s4<.3?.105:s4<.55?.12:.15; float v=abs(fract(p2.x/gs)-.5)*gs, h=abs(fract(p2.y/(s4<.3?.30:s4<.55?.12:.45))-.5)*(s4<.3?.30:s4<.55?.12:.45); float f=smoothstep(.09,.03,px); gr=max(ln(gs*.5-v,.0065,px),ln((s4<.3?.15:s4<.55?.06:.225)-h,.0075,px)); if(s4>=.55){ vec2 c=vec2((fract(p2.x/gs)-.5)*gs,(fract(p2.y/.45)-.5)*.45); gr=max(gr,ln(length(c)-.055,.0055,px)); } gr=mix(.14,gr,f); }
      /* 4. glass, with the room behind it */
      float pid=h1(sd*7.1+n*3.3+(tr>0.&&p1.y>tr?2.:0.)); bool net=!wall&&!full&&kd>6.5&&n<.5; 
      vec3 room=vec3(0.); vec3 cur=vec3(0.); float cv=0.;
      #ifndef LITE
      { float mx=.55+s3*.8, fl=full||door||wall?.02:.92; vec3 a=vec3(-mx,-fl,0.),b=vec3(W+mx,-fl+2.95,3.1+s5*1.6); if(wall){ a.x=-6.; b.x=W+6.; b.z=6.; }
        vec3 o=vec3(p1,0.); vec3 t3=vec3((d.x>0.?b.x-o.x:a.x-o.x)/(abs(d.x)<1e-4?1e-4:d.x),(d.y>0.?b.y-o.y:a.y-o.y)/(abs(d.y)<1e-4?1e-4:d.y),b.z/d.z); float t=min(t3.x,min(t3.y,t3.z)); vec3 h=o+d*t;
        vec3 wc=s2<.25?vec3(.55,.66,.60):s2<.5?vec3(.74,.68,.54):s2<.7?vec3(.52,.60,.70):s2<.85?vec3(.72,.55,.50):vec3(.72,.72,.70); vec3 c; float up=h.y+fl;
        if(t==t3.z){ c=wc; float ax=h.x-W*.5; if(!wall){ c=mix(c,vec3(.23,.13,.07),step(abs(ax-(s3-.5)*2.2),.46)*step(up,2.05)); c=mix(c,vec3(.75,.7,.55)*(.5+.5*h2(floor(h.xy*9.))),step(abs(ax+(s3-.5)*2.4),.33)*step(abs(up-1.65),.24)); c=mix(c,vec3(.30,.24,.2),step(up,.78)*step(.4,fract(ax*.33+s5))); } else c=mix(vec3(.6),vec3(.25,.3,.32),step(up,1.1)); }
        else if(t==t3.x) c=wc*.82; else if(d.y>0.) c=wall?vec3(.8)*(.6+.4*step(.1,fract(h.x/.62))*step(.1,fract(h.z/.62))):vec3(.82); else c=vec3(.34,.30,.26)*(.8+.2*step(.05,fract(h.x*1.6))*step(.05,fract(h.z*1.6)));
        float in_=.30/(1.+h.z*h.z*.55)*sqrt(max(W*H,.5))*(.6+.4*max(0.,L.z)); vec3 dl=(skH*.8+skS*.35)*in_; vec3 lamp=(s5<.7?vec3(.86,.95,1.):vec3(1.,.72,.42)); float lp=wall?1.:1./(.5+.35*dot(h-vec3(W*.5,2.4-fl,b.z-.3),h-vec3(W*.5,2.4-fl,b.z-.3)));
        room=c*dl*day; if(on) room+=c*lamp*min(lp,1.6)*(wall?.55:.75)*mix(.16,1.9,uNight); else room+=c*.004;
        if(on&&t==t3.z&&!wall&&abs(up-2.45)<.03&&abs(h.x-W*.5)<.6) room+=lamp*mix(1.4,3.,uNight); if(on&&wall&&d.y>0.&&t==t3.y&&fract(h.x/2.48)>.5&&fract(h.z/2.48)>.75) room+=lamp*mix(.8,1.8,uNight);
        /* curtain on a rail right behind the pane */
        vec2 p3=p1+d.xy*(.09/d.z); if(!wall&&!net){ float op=kd<.5?.25:kd<1.5?.8:kd<2.5?.0:kd<4.5?.62:.4; op*=.55+.6*s3; float half_=W*.5; float e=half_*op; float left=step(p3.x,e+.015*sin(p3.y*4.)), right=step(W-e*(s5>.6?.25:1.)+.015*sin(p3.y*5.),p3.x); cv=max(left,right)*step(.06,op); float fo=.62+.38*sin(p3.x*52.+sin(p3.x*13.+sd*9.)*2.2); cur=s3<.16?vec3(.42,.10,.12):s3<.32?vec3(.14,.24,.36):s3<.5?vec3(.62,.52,.34):s3<.66?vec3(.24,.36,.22):s3<.84?vec3(.66,.64,.58):vec3(.45,.28,.4); if(h1(s3*7.)>.6) cur*=.75+.45*step(.5,fract(p3.x*7.)*step(.3,fract(p3.y*4.))); cur*=fo; } }
      #else
      room=mix(vec3(.05,.055,.06),vec3(.004),uNight); if(on) room+=vec3(1.,.78,.5)*mix(.02,.55,uNight)*(.6+.4*p1.y/H); cv=kd>.5&&kd<1.5?.6*step(fract(p1.x*3.),.7):0.; cur=vec3(.4,.32,.26);
      #endif
      /* 5. the street in the pane. Every pane hangs a little crooked, which is what makes glass look like glass */
      vec3 wob=T*((pid-.5)*.045+.0035*sin(p1.y*4.+pid*20.)+.002*sin(p1.x*7.+p1.y*3.))+vec3(0.,(h1(pid*5.)-.5)*.025+.003*sin(p1.x*5.+pid*9.),0.); vec3 GN=normalize(N+wob*(wall?.45:1.)); vec3 r=reflect(V,GN); float cs=clamp(dot(-V,GN),0.,1.); float f0=wall?.24:.075; float F=f0+(1.-f0)*pow(1.-cs,5.); vec3 mt=wall?mix(vec3(1.),tint*1.25,.75):vec3(1.);
      vec3 gt=wall?tint*.32:vec3(.80,.86,.84); if(net){ gt*=.35; F*=.25; } float dirt=.012+.05*smoothstep(.35,.0,p1.y)*s2;
      vec3 dif=mix(cur*.62*gt*cv,vec3(.55,.52,.46),dirt)*sunny; vec3 em=room*gt*(1.-cv)*(1.-F); if(on&&cv>.5) em+=cur*gt*(s5<.7?vec3(.95,.98,1.):vec3(1.,.78,.5))*mix(.03,1.25,uNight)*(.75+.35*p1.y/H);
      if(net){ dif+=vec3(.035); }
      float ff=max(fr,0.); diffuseColor.rgb=mix(dif,fc*sunny,ff); wEmit=em*(1.-ff); mr=r; mw=mt*F*(1.-ff); wGlass=(1.-ff)*(net?.2:1.)*uGloss; wRough=mix(.42,.08,wGlass);
      if(gr>0.){ vec3 gc=s5<.4?vec3(.035,.03,.03):s5<.65?vec3(.62,.60,.55):s5<.8?vec3(.10,.16,.20):vec3(.20,.09,.05); diffuseColor.rgb=mix(diffuseColor.rgb,gc*sunny,gr); wEmit*=1.-gr; mw*=1.-gr; wGlass*=1.-gr; wRough=mix(wRough,.55,gr); }
    }
  }
  }
  if(mw.x+mw.y+mw.z>0.) wEmit+=across(mr,N,T,day)*mw; wEmit=min(wEmit,vec3(6.));
}
`;
/** The one material for every opening in the city. */
export function windowMat() {
  const m = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, emissive: 0x000000 }), {}), f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); Object.assign(s.uniforms, mirrorU(), { uGloss: { value: 1 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 win; varying vec4 vWin; varying vec2 vQ;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin=win; vQ=uv;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', GLSL + '\nvoid main() {').replace('#include <color_fragment>', MAIN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wRough;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=wEmit;')
      // the glass brings its own mirror picture, so the blurred sky must not be added on top
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance*=1.-wGlass;');
  };
  m.customProgramCacheKey = key('window'); void G; return m;
}
