import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const mk = (fs: string, u: Record<string, any>, defines: Record<string, any> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, defines });

/** gl.DEPTH_ATTACHMENT */ const DEPTH = [0x8d00];
/** One bad pixel (not a number) would be spread into a glowing patch by the bloom, so it is dropped first. */
const OK = ` vec3 ok(vec3 c){ float s=c.r+c.g+c.b; return (isnan(s)||isinf(s)||!(s<1e5))?vec3(0.):c; }`;
/** HDR scene target, ambient occlusion, bloom and the film look. */
export class Post {
  scene!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; private ao!: THREE.WebGLRenderTarget; private ao2!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private qs = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private down = mk(`uniform sampler2D t; uniform vec2 px; uniform float first,day; varying vec2 vUv;${OK}
    vec3 s(vec2 o){ vec3 c=ok(texture2D(t,vUv+o*px).rgb); c=clamp(c,vec3(0.),vec3(40.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(mix(.55,1.5,day),mix(1.6,5.,day),l); c/=1.+l*.06; } return c; }
    void main(){ vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)); vec3 c=s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0));
      gl_FragColor=vec4(a*.125+b*.03125+c*.0625+s(vec2(0))*.125,1.); }`, { t: null, px: new THREE.Vector2(), first: 0, day: 0 });
  private up = mk(`uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture2D(t,vUv+vec2(i,j)*px).rgb*float((2-abs(i))*(2-abs(j))); gl_FragColor=vec4(c/16.*k,1.); }`, { t: null, px: new THREE.Vector2(), k: 1 });
  private aoM = mk(`uniform sampler2D dt; uniform mat4 ip, p; uniform vec2 px; varying vec2 vUv;
    vec3 vp(vec2 u){ float d=texture2D(dt,u).x; vec4 q=ip*vec4(vec3(u,d)*2.-1.,1.); return q.xyz/q.w; }
    void main(){ float d0=texture2D(dt,vUv).x; if(d0>.99999){ gl_FragColor=vec4(1.,0.,0.,1.); return; } vec3 P=vp(vUv);
      vec3 r=vp(vUv+vec2(px.x,0.))-P, l=P-vp(vUv-vec2(px.x,0.)), u=vp(vUv+vec2(0.,px.y))-P, b=P-vp(vUv-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(b.z)?u:b)); if(P.z<-70.){ gl_FragColor=vec4(1.,-P.z,0.,1.); return; }
      float an=6.2832*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float o=0.; float R=.75;
      float sr=clamp(R*p[1][1]*.5/(-P.z),.004,.22); float asp=px.x/px.y;
      for(int i=0;i<10;i++){ float f=(float(i)+.5)/10.; float a=an+float(i)*2.399; vec2 s=vec2(cos(a)*asp,sin(a))*sr*sqrt(f); vec3 v=vp(vUv+s)-P; float l2=dot(v,v); float c=max(0.,dot(v,n)-.02-.004*-P.z); o+=min(1.1,c/(l2+.05)*max(0.,1.-l2/(R*R))*.6); }
      gl_FragColor=vec4(clamp(1.-o*.13,.22,1.),-P.z,0.,1.); }`, { dt: null, ip: new THREE.Matrix4(), p: new THREE.Matrix4(), px: new THREE.Vector2() });
  private aoB = mk(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec2 c=texture2D(t,vUv).xy; float s=0.,w=0.; for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ vec2 q=texture2D(t,vUv+vec2(i,j)*px).xy; float k=exp(-abs(q.y-c.y)*(4./max(c.y*.15,.3))); s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`, { t: null, px: new THREE.Vector2() });
  comp = mk(`uniform sampler2D t,bl,ao; uniform vec2 res; uniform float con,day; uniform float time,exposure,bloom,aoOn,sat,vig,sutta,hurt,fade,grain,ca,warm; varying vec2 vUv;${OK}
    vec3 agx(vec3 v){ const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
      v=M*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; return v; }
    vec3 agxE(vec3 v){ const mat3 M=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return M*v; }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 c=vUv-.5; float r2=dot(c,c); vec2 uv=vUv; if(sutta>.01) uv+=c*r2*sutta*.18*sin(time*1.7);
      vec2 o=c*r2*(ca+sutta*.02); vec3 col=ok(vec3(texture2D(t,uv+o).r,texture2D(t,uv).g,texture2D(t,uv-o).b));
      if(aoOn>.5){ float a=texture2D(ao,uv).x; float l=dot(col,vec3(.33)); col*=mix(a,1.,smoothstep(.8,3.,l)); }
      col+=texture2D(bl,uv).rgb*bloom; col*=exposure*(1.+.24*day)*(1.-vig*(1.-.45*day)*smoothstep(.12,.62,r2));
      col=agx(col); float L=dot(col,vec3(.2126,.7152,.0722)); vec3 sh=vec3(.985,1.0,1.035), hi=vec3(1.035,1.0,.955); col*=mix(sh,hi,smoothstep(.1,.75,L)*(.5+warm)); col=pow(max(col,0.),vec3(con+.21*day)); L=dot(col,vec3(.2126,.7152,.0722)); col=L+(col-L)*(sat+.10*day+sutta*.25);
      col=agxE(col); col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.25,.35,.3),hurt*.6*smoothstep(.05,.4,r2)); 
      col+=(h(gl_FragCoord.xy+fract(time)*91.7)-.5)*grain*(1.-.6*day); col*=1.-fade; gl_FragColor=vec4(clamp(col,0.,1.),1.); }`,
    { t: null, bl: null, ao: null, res: new THREE.Vector2(), time: 0, exposure: 1.5, bloom: 0.75, aoOn: 1, sat: 1.12, vig: 0.5, sutta: 0, hurt: 0, fade: 0, grain: 0.028, ca: 0.004, warm: 0.5, con: 1.13, day: 0 });
  constructor(private r: THREE.WebGLRenderer) { this.qs.add(this.quad); this.quad.frustumCulled = false; }
  resize(w: number, h: number, samples: number, ao: boolean, lite = false) {
    for (const t of [this.scene, this.ao, this.ao2, ...this.mips]) t?.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    // only the soft shadows in corners read the depth again. Without them it never has to leave the graphics chip, see `drawn`
    this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: ao ? new THREE.DepthTexture(w, h, THREE.UnsignedIntType) : null });
    this.mips = []; let a = lite ? w >> 1 : w, b = lite ? h >> 1 : h; for (let i = 0; i < (lite ? 4 : 6); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); this.ao2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o);
    this.comp.uniforms.aoOn.value = ao ? 1 : 0; this.comp.uniforms.res.value.set(w, h);
  }
  /** The scene is drawn. The chips of phones work on small tiles, and need not carry the depth of every pixel over to the memory if nobody asks for it. */
  drawn() { if (this.scene.depthTexture || this.scene.samples) return; const gl = this.r.getContext() as WebGL2RenderingContext; gl.invalidateFramebuffer(gl.FRAMEBUFFER, DEPTH); }
  /** Has its shaders made before the first picture needs them. */
  ask() { for (const m of [this.down, this.up, this.aoM, this.aoB, this.comp]) { m.blending = THREE.NoBlending; this.quad.material = m; this.r.compile(this.qs, this.cam); } }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, add = false) {
    m.blending = add ? THREE.CustomBlending : THREE.NoBlending; if (add) { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; }
    this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.cam);
  }
  render(cam: THREE.PerspectiveCamera, time: number, out: THREE.WebGLRenderTarget | null = null) {
    const r = this.r, ac = r.autoClear; r.autoClear = false; const u = this.down.uniforms; u.day.value = this.comp.uniforms.day.value;
    let src: THREE.Texture = this.scene.texture, w = this.scene.width, h = this.scene.height;
    this.mips.forEach((m, i) => { u.t.value = src; u.px.value.set(1 / w, 1 / h); u.first.value = i ? 0 : 1; this.pass(this.down, m); src = m.texture; w = m.width; h = m.height; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.up.uniforms.k.value = 0.85; this.pass(this.up, this.mips[i - 1], true); }
    const c = this.comp.uniforms;
    if (c.aoOn.value) {
      const a = this.aoM.uniforms; a.dt.value = this.scene.depthTexture; a.ip.value.copy(cam.projectionMatrixInverse); a.p.value.copy(cam.projectionMatrix); a.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.pass(this.aoM, this.ao);
      this.aoB.uniforms.t.value = this.ao.texture; this.aoB.uniforms.px.value.copy(a.px.value); this.pass(this.aoB, this.ao2);
    }
    c.t.value = this.scene.texture; c.bl.value = this.mips[0].texture; c.ao.value = this.ao2.texture; c.time.value = time % 100; this.pass(this.comp, out); r.autoClear = ac;
  }
}
