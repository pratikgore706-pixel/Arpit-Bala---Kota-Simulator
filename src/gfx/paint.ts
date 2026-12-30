import * as THREE from 'three';
import type { Buf } from '../world/geo';
import { lit } from './shared';
import { key } from './lean';
import { MIRROR, mirrorU } from './window';

/** Finishes on loose things. They are kept in the texture coordinates, which props have no other use for. */
export const PAINT = 10, GLASS = 20, CHROME = 30, RUBBER = 40, FUR = 50;
/** Gives every part of one colour a finish. */
export function finish(b: Buf, map: [number[], number][]) { for (let i = 0; i < b.verts; i++) { let k = 0; for (const [c, id] of map) if (Math.abs(c[0] - b.c[i * 3]) + Math.abs(c[1] - b.c[i * 3 + 1]) + Math.abs(c[2] - b.c[i * 3 + 2]) < 1e-4) k = id; b.u[i * 2] = k; b.u[i * 2 + 1] = -99; } return b; }

/** Material of all props. Painted metal has a clear coat and glass is glass: both mirror the street around them. */
export function propMat() {
  const m = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.12 })), f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); Object.assign(s.uniforms, mirrorU());
    s.vertexShader = s.vertexShader.replace('#include <common>', 'varying float vFin;\n#include <common>')
      // one mesh serves for all vehicles of a kind: only the paint takes the colour of the single one, not the seat, the tyres or the lamps
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif(uv.y<-90.&&(uv.x<5.||(uv.x>15.&&uv.x<45.))) vColor.rgb=color.rgb;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin=uv.y<-90.?uv.x:0.;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vFin;\n' + MIRROR + '\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\nint fin=vFin<5.?0:vFin<15.?1:vFin<25.?2:vFin<35.?3:vFin<45.?4:5; if(fin==5){ vec2 h=vec2(vWP.x*.8+vWP.z,vWP.y); float a=texture2D(noiseT,h*vec2(3.1,1.3)).g,b=texture2D(noiseT,h*vec2(.9,.7)+.37).r; diffuseColor.rgb*=.72+.36*a+.22*b; } float dst=0.; if(fin>0&&fin<4){ float n=texture2D(noiseT,vec2(vWP.x+vWP.z,vWP.y)*.6).g; dst=smoothstep(.75,.15,vWP.y)*.55*n+.05*n; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.29,.22),dst*(fin==1?.8:.5)); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fin==0?roughness:fin==1?.34:fin==2?.1:fin==3?.18:fin==4?.9:1.;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fin==0?metalness:fin==3?.85:0.;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nif(fin>0&&fin<4) radiance*=.12;')
      .replace('#include <emissivemap_fragment>', `
      if(fin>0&&fin<4){ vec3 N=inverseTransformDirection(normal,viewMatrix), V=normalize(vWP-cameraPosition), R=reflect(V,N); float c=clamp(dot(-V,N),0.,1.), f0=fin==1?.045:fin==2?.09:.62, F=f0+(1.-f0)*pow(1.-c,5.); vec3 sm=street(R,1.-uNight); totalEmissiveRadiance+=mix(vec3(dot(sm,vec3(.33))),sm,.55)*F*(1.-dst)*(fin==3?diffuseColor.rgb*1.4:vec3(1.)); }`);
  };
  m.customProgramCacheKey = key('prop'); return m;
}
