import * as THREE from 'three';
import { G } from './shared';
import { SKY } from './window';

/**
 * River, canal and lake: slow waves from three layers of noise, the mirror picture of the banks where the graphics setting has one, sun glitter by day
 * and the colours of the lamps at night. Without a mirror picture the lower part of the reflected sky is darkened, because banks and trees stand there.
 * `flow` is the direction the water runs in, in metres a second.
 */
export function waterMat(deep: string, flow: [number, number] = [0.25, 0.05], bank = 0.75) {
  return new THREE.ShaderMaterial({
    uniforms: { reflT: G.refl, reflOn: G.reflOn, reflMat: G.reflMat, noiseT: G.noise, time: G.time, night: G.night, fogCol: G.fogColor, fogDen: G.fogDensity, gridA: G.gridA, gridRect: G.gridRect, hor: SKY.hor, zen: SKY.zen, sunC: SKY.sunC, sunD: SKY.sunD, rain: G.rain, deep: { value: new THREE.Color(deep) }, flow: { value: new THREE.Vector2(...flow) }, bank: { value: bank } },
    vertexShader: `varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `varying vec3 w; uniform sampler2D reflT,noiseT,gridA; uniform mat4 reflMat; uniform vec4 gridRect; uniform float reflOn,time,night,fogDen,bank,rain; uniform vec2 flow; uniform vec3 fogCol,hor,zen,sunC,sunD,deep;
      vec2 gr(vec2 p,float e){ float a=texture2D(noiseT,p).g; return vec2(texture2D(noiseT,p+vec2(e,0.)).g-a,texture2D(noiseT,p+vec2(0.,e)).g-a); }
      vec2 gb(vec2 p,float e){ float a=texture2D(noiseT,p).b; return vec2(texture2D(noiseT,p+vec2(e,0.)).b-a,texture2D(noiseT,p+vec2(0.,e)).b-a); }
      void main(){ vec3 V=cameraPosition-w; float d=length(V); V/=d; vec2 q=w.xz-flow*time;
        float calm=.35+.65*smoothstep(.32,.68,texture2D(noiseT,w.xz*.0031+time*.0004).r); // a breeze touches only a part of the surface
        vec2 n=gr(q*.021+vec2(time*.004,-time*.003),.02)*1.1+gr(q.yx*.077+vec2(-time*.011,time*.008),.02)*.75; float nr=smoothstep(70.,6.,d); if(nr>0.) n+=nr*(gb(q*.071+time*.013,.008)*.55+gb(q.yx*.19-time*.021,.008)*(.16+.9*rain));
        n*=calm*mix(1.,.30,smoothstep(25.,260.,d)); vec3 N=normalize(vec3(n.x*.62,1.,n.y*.62)); float nv=max(dot(N,V),0.), f=.02+.98*pow(1.-nv,5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 s=mix(hor,zen,pow(R.y,.45)); s=mix(s*(1.-bank*smoothstep(.30,.02,R.y)),s,step(.5,reflOn)); s+=sunC*pow(max(dot(R,sunD),0.),18.)*.25*(1.-night);
        if(reflOn>.5){ vec4 p=reflMat*vec4(w,1.); vec2 u=p.xy/p.w+n*vec2(.11,.26)*mix(1.,.5,smoothstep(0.,60.,d)); float b=.004+.018*calm; s=(texture2D(reflT,u).rgb*2.+texture2D(reflT,u+vec2(0.,b)).rgb+texture2D(reflT,u-vec2(0.,b)).rgb)*.25; }
        vec2 gq=(w.xz-gridRect.xy)/gridRect.z+.5; vec3 lamp=(gq.x>0.&&gq.y>0.&&gq.x<1.&&gq.y<1.)?texture2D(gridA,gq).rgb:vec3(0.);
        float silt=texture2D(noiseT,w.xz*.0061+3.1).g; vec3 body=deep*(.78+.5*silt); vec3 c=body*(hor*.55+zen*.35+sunC*max(sunD.y,0.)*1.5*(1.-night)+.012+lamp*.5);
        c+=body*vec3(.6,1.,.75)*sunC*max(0.,n.x*sunD.x+n.y*sunD.z)*2.2*(1.-night); // light through the back of a wave
        c=mix(c,s,clamp(f*1.05,0.,.97)); float g=max(dot(normalize(R+vec3(n.x,0.,n.y)*.35),sunD),0.); c+=sunC*(pow(g,900.)*30.+pow(g,140.)*.7)*(1.-night); c+=lamp*pow(max(0.,1.-abs(N.x*7.)),8.)*.10;
        float fa=1.-exp(-d*fogDen); gl_FragColor=vec4(mix(c,fogCol,fa),1.); }` });
}
