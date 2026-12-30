import * as THREE from 'three';
import { G } from './shared';

export type Lamp = { x: number; y: number; z: number; color: THREE.Color; power: number; radius: number; flicker?: number; dir?: [number, number]; w: number; always?: boolean };

const MAXL = 220;
/** Top-down lamp light around the player: colour in one target, direction in the other. Cheap for hundreds of lamps. */
export class LightGrid {
  size = 200;
  rt: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mesh: THREE.InstancedMesh;
  private a: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private d: THREE.InstancedBufferAttribute;
  constructor(res = 512) {
    this.rt = new THREE.WebGLRenderTarget(res, res, { type: THREE.HalfFloatType, count: 2, depthBuffer: false });
    const g = new THREE.PlaneGeometry(2, 2);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAXL * 4), 4);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAXL * 4), 4);
    this.d = new THREE.InstancedBufferAttribute(new Float32Array(MAXL * 2), 2);
    for (const q of [this.a, this.c, this.d]) q.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', this.a); g.setAttribute('aC', this.c); g.setAttribute('aD', this.d);
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { rect: G.gridRect }, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `in vec4 aP,aC; in vec2 aD; uniform vec4 rect; out vec2 q; out vec4 P,C; out vec2 D;
        void main(){ q=position.xy*aP.w; P=aP;C=aC;D=aD; vec2 w=aP.xz+q; gl_Position=vec4((w-rect.xy)/rect.z*2.,0.,1.); }`,
      fragmentShader: `precision highp float; in vec2 q; in vec4 P,C; in vec2 D; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
        void main(){ float d2=dot(q,q), R=P.w, h=P.y; float win=max(0.,1.-d2/(R*R)); win*=win; float r=d2+h*h; float e=C.w*h/(r*sqrt(r))*h*h*win;
          float side=dot(D,D)>.1?smoothstep(-.8,.6,dot(q,D)):1.; e*=side; vec3 c=C.rgb*e; o0=vec4(c,1.); float l=dot(c,vec3(.3,.5,.2)); o1=vec4(-q/sqrt(r)*l,0.,1.); }`,
    });
    this.mesh = new THREE.InstancedMesh(g, m, MAXL); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    const I = new THREE.Matrix4(); for (let i = 0; i < MAXL; i++) this.mesh.setMatrixAt(i, I);
    G.gridA.value = this.rt.textures[0]; G.gridB.value = this.rt.textures[1];
  }
  /** Has its shader made before the first lamp is lit. */
  ask(r: THREE.WebGLRenderer) { const old = r.getRenderTarget(); r.setRenderTarget(this.rt); r.compile(this.scene, this.cam); r.setRenderTarget(old); }
  private had = [1e9, 0, 0, 0];
  /** With `rest` it may stay as it is for a picture or two: street lamps stand still. Not when somebody has jumped, while the lamps are being switched on, or if one of the `moving` ones has moved or changed. */
  render(r: THREE.WebGLRenderer, lamps: Lamp[], x: number, z: number, night: number, t: number, rest: boolean, moving: Lamp[], near: number) {
    let s = near * 50; for (const l of moving) if (l.power > 0.001 && (l.always || night > 0.01) && Math.hypot(l.x - x, l.z - z) < this.size * 0.71 + l.radius) s += l.x + l.z * 3 + l.power * 5 + (l.dir ? l.dir[0] * 5 + l.dir[1] * 9 : 0);
    const h = this.had; if (rest && Math.hypot(x - h[0], z - h[1]) < 2 && Math.abs(night - h[2]) < 0.02 && Math.abs(s - h[3]) < 0.02) return; h[0] = x; h[1] = z; h[2] = night; h[3] = s;
    const px = this.size / this.rt.width; x = Math.round(x / px) * px; z = Math.round(z / px) * px;
    G.gridRect.value.set(x, z, this.size, 0);
    let n = 0; const H = this.size / 2;
    for (const l of lamps) {
      if (n >= MAXL) break;
      if (Math.abs(l.x - x) > H + l.radius || Math.abs(l.z - z) > H + l.radius) continue;
      let k = l.power * l.w * (l.always ? 1 : night);
      if (l.flicker) { const s = Math.sin(t * 13 * l.flicker) + Math.sin(t * 7.3 * l.flicker + 2) + Math.sin(t * 31 + l.x); k *= s > 1.6 ? 0.15 : 1; }
      if (k <= 0.001) continue;
      this.a.setXYZW(n, l.x, l.y, l.z, l.radius); this.c.setXYZW(n, l.color.r, l.color.g, l.color.b, k); this.d.setXY(n, l.dir?.[0] ?? 0, l.dir?.[1] ?? 0); n++;
    }
    this.mesh.count = n; G.gridRect.value.w = n ? 1 : 0; this.a.needsUpdate = this.c.needsUpdate = this.d.needsUpdate = true;
    const old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); if (n) r.render(this.scene, this.cam); r.setRenderTarget(old); r.setClearColor(cc, ca);
  }
}
