import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { G } from '../gfx/shared';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/** Sun, moon, sky dome, fog colour and ambient for any hour. */
export class Sky {
  /** set inside a building: no sun, even light, reflections of a room instead of the sky */ room: { hemi: number; env: number; warm: number } | null = null; private roomEnv?: THREE.Texture; private wasRoom = false;
  hour = 2; clouds = 0.55; haze = 1;
  sun = new THREE.DirectionalLight(0xffffff, 1); hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  dome: THREE.Mesh; night = 1; private u: any; get uniforms() { return this.u; } private env?: THREE.WebGLRenderTarget; private pm: THREE.PMREMGenerator; private envHour = -99; private envScene = new THREE.Scene();
  constructor(r: THREE.WebGLRenderer, private scene: THREE.Scene) {
    this.pm = new THREE.PMREMGenerator(r);
    this.u = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, moonD: { value: new THREE.Vector3(-0.45, 0.55, -0.7).normalize() }, night: G.night, noiseT: G.noise, time: G.time, cl: { value: 0.5 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u,
      vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `varying vec3 d; uniform vec3 zen,hor,sunC,sunD,moonD; uniform float night,time,cl; uniform sampler2D noiseT;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.54); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,zen,pow(y,.5)); float s=max(dot(v,sunD),0.); c+=sunC*(pow(s,900.)*40.+pow(s,24.)*.35+pow(s,4.)*.10);
          float cloud=0.; if(v.y>.01){ vec2 q=v.xz/(v.y+.18)*.09+vec2(time*.0004,0.); float n=texture2D(noiseT,q).r*.6+texture2D(noiseT,q*2.7+.3).r*.28+texture2D(noiseT,q*7.).g*.14; cloud=smoothstep(.62-cl*.25,.82-cl*.2,n)*smoothstep(.02,.22,v.y); }
          vec3 cc=mix(hor*1.35+sunC*.10+vec3(.02),vec3(.035,.032,.04)+hor*.6,night); 
          if(night>.05){ vec3 g=floor(v*190.); float st=h(g); vec3 f=fract(v*190.)-.5; c+=vec3(.8,.87,1.)*step(.9965,st)*smoothstep(.45,.0,length(f))*(.6+.5*sin(time*3.+st*999.))*night*(1.-cloud)*smoothstep(.05,.4,v.y)*1.6;
            float m=dot(v,moonD); float disk=smoothstep(.99955,.99968,m); float cr=texture2D(noiseT,v.xy*9.).r; c+=night*(vec3(1.,.96,.86)*disk*(1.4+cr*1.5)*(1.-cloud*.7)+vec3(.22,.25,.32)*(pow(max(m,0.),260.)*.55+pow(max(m,0.),12.)*.07)); }
          c=mix(c,cc,cloud*.85); gl_FragColor=vec4(c,1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    const e = new THREE.Mesh(this.dome.geometry, m.clone()); (e.material as THREE.ShaderMaterial).uniforms = this.u; this.envScene.add(e);
    scene.add(this.dome, this.sun, this.sun.target, this.hemi);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(2048, 2048); s.bias = -0.0004; s.normalBias = 0.05; const c = s.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.near = 1; c.far = 220;
  }
  update(target: THREE.Vector3, force = false) {
    if (this.room) { this.inside(target, this.room); return; } if (this.wasRoom) { this.wasRoom = false; force = true; }
    const H = ((this.hour % 24) + 24) % 24, a = ((H - 6) / 12) * Math.PI, el = Math.sin(a), sd = this.u.sunD.value as THREE.Vector3;
    sd.set(Math.cos(a) * 0.9, el, 0.45).normalize();
    const day = smooth(-0.08, 0.22, el), dusk = smooth(-0.22, 0.02, el) * (1 - smooth(0.12, 0.5, el)); this.night = 1 - smooth(-0.1, 0.12, el); G.night.value = this.night;
    const z = mix(mix([0.006, 0.009, 0.022], [0.03, 0.15, 0.62], day), [0.09, 0.13, 0.30], dusk * 0.5), h = mix(mix([0.030, 0.027, 0.036], [0.30, 0.54, 0.92], day), [0.95, 0.44, 0.14], dusk * 0.62);
    this.u.zen.value.setRGB(z[0], z[1], z[2]); this.u.hor.value.setRGB(h[0], h[1], h[2]); const sc = mix([1, 0.42, 0.15], [1, 0.93, 0.8], smooth(0.02, 0.45, el)).map((v) => v * smooth(-0.06, 0.06, el)); this.u.sunC.value.setRGB(sc[0], sc[1], sc[2]); this.u.cl.value = this.clouds * (0.5 + 0.5 * this.night) + 0.42 * day;
    G.fogColor.value.setRGB(h[0] * 0.8, h[1] * 0.8, h[2] * 0.82); G.fogDensity.value = (0.0055 * this.night + 0.0013 * (1 - this.night)) * this.haze;
    if (this.night < 0.6) { this.sun.color.setRGB(sc[0], sc[1], sc[2]); this.sun.intensity = 6.6 * smooth(-0.02, 0.25, el) * (1 - this.clouds * 0.25); this.sun.position.copy(target).addScaledVector(sd, 110); }
    else { this.sun.color.setRGB(0.55, 0.68, 1); this.sun.intensity = 0.22; this.sun.position.copy(target).addScaledVector(this.u.moonD.value, 110); }
    // keep the shadow map from crawling
    const st = 90 / 2048 * 8; this.sun.target.position.set(Math.round(target.x / st) * st, 0, Math.round(target.z / st) * st); this.sun.position.sub(target).add(this.sun.target.position); this.sun.target.updateMatrixWorld();
    this.hemi.color.setRGB(...(mix([0.10, 0.12, 0.2], [0.86, 0.82, 0.78], day) as [number, number, number])); this.hemi.groundColor.setRGB(...(mix([0.045, 0.036, 0.035], [0.80, 0.60, 0.42], day) as [number, number, number])); this.hemi.intensity = 0.55 + 0.35 * day;
    this.dome.position.copy(target);
    if (force || Math.abs(H - this.envHour) > 0.5) { this.envHour = H; const old = this.env; this.env = this.pm.fromScene(this.envScene, 0, 0.1, 10); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.55 - 0.33 * day; old?.dispose(); }
  }  private inside(target: THREE.Vector3, o: { hemi: number; env: number; warm: number }) {
    this.night = 1; G.night.value = 1; this.sun.intensity = 0; this.sun.position.set(target.x, 100, target.z + 1); this.sun.target.position.set(target.x, 0, target.z); this.sun.target.updateMatrixWorld(); this.dome.position.copy(target); const w = o.warm;
    this.hemi.color.setRGB(1, 1 - 0.1 * w, 1 - 0.3 * w); this.hemi.groundColor.setRGB(0.95, 0.9 - 0.08 * w, 0.84 - 0.24 * w); this.hemi.intensity = o.hemi; this.u.zen.value.setRGB(0.02, 0.02, 0.03); this.u.hor.value.setRGB(0.04, 0.04, 0.05); this.u.sunC.value.setRGB(0, 0, 0); G.fogColor.value.setRGB(0.3, 0.28, 0.26); G.fogDensity.value = 0.0006;
    this.roomEnv ??= this.pm.fromScene(new RoomEnvironment(), 0.04).texture; if (this.scene.environment !== this.roomEnv) this.scene.environment = this.roomEnv; this.scene.environmentIntensity = o.env; this.wasRoom = true;
  }
}
