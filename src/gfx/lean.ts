import * as THREE from 'three';
import { G } from './shared';

/**
 * The light on a surface, worked out the short way, for phones and for laptops without a graphics card of their own ('lite' and 'low').
 *
 * three.js asks about ten things of every lamp for every pixel, also of a lamp that is off or a street away. That is a third of the work of a weak chip. Here the lamps that every shader
 * knows about stand in one block that is sent once per picture, everything is reckoned in the axes of the world (so nothing has to be turned back and forth), a lamp costs something only
 * where its light falls, and colours are half as precise as places, which such chips can do twice as fast. What comes out is the same light: the sun with its shadow, the sky above and
 * around, the lamp the player walks under, the bulb of the tapri, the light for faces, the street lamps from the grid, and the haze.
 *
 * The names of the steps are those of three.js, so that what `lit` and the materials built on it put in goes into both.
 */
/** What the block holds, four numbers each. The last four are the way into the picture of the sun. */
const PARTS = ['sunD' /* where the sun is; night */, 'sunC' /* its colour; how soft its shadows are */, 'sky', 'soil' /* light from above and from below; share of the mirrored sky, how wet it is */, 'fog' /* colour and thickness of the haze */, 'rect' /* where the grid of the lamps lies, and whether any is on */, 'spotP', 'spotD', 'spotC' /* the lamp close by: place and reach, direction and cone, colour and edge */, 'keyP', 'keyC', 'bulbP', 'bulbC' /* place and reach, colour and fall-off */, 'etc' /* time, rain */, 'sunM'] as const;
const AIR = new Float32Array((PARTS.length + 3) * 4), block = new THREE.UniformsGroup(); block.setName('Air'); block.setUsage(THREE.DynamicDrawUsage); block.add(new THREE.Uniform(AIR)); const BLOCKS = [block];

const BLOCK = /* glsl */ `
layout(std140) uniform Air { highp vec4 air[${PARTS.length + 3}]; };
${PARTS.map((n, i) => `#define a${n[0].toUpperCase()}${n.slice(1)} air[${i}]`).join('\n')}
#define fogCol aFog.rgb
#define fogDen aFog.w
#define gridRect aRect
#define uNight aSunD.w
#define uWet aSoil.w
#define uTime aEtc.x
#define uRain aEtc.y
`;
const VERT = /* glsl */ `
#define STANDARD
varying highp vec3 vViewPosition; /* here: from the point to the eye, in the axes of the world */
varying highp vec3 vSunAt;
${BLOCK}
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	transformedNormal = ( vec4( transformedNormal, 0.0 ) * viewMatrix ).xyz;
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	vec4 atW = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		atW = instanceMatrix * atW;
	#endif
	atW = modelMatrix * atW; vViewPosition = cameraPosition - atW.xyz;
	vec3 atS = atW.xyz + normalize( transformedNormal ) * 0.05; vSunAt = air[ ${PARTS.length - 1} ].xyz * atS.x + air[ ${PARTS.length} ].xyz * atS.y + air[ ${PARTS.length + 1} ].xyz * atS.z + air[ ${PARTS.length + 2} ].xyz; vSunAt.z -= 0.0004;
}
`;
/** One lamp with a place of its own. `cone` may narrow it. */
const LAMP = (n: string, fall: string, cone = '') => /* glsl */ `
	if ( a${n}P.w > 0.0 ) { highp vec3 l = a${n}P.xyz - vWP; highp float d2 = dot( l, l ), i = inversesqrt( d2 ); mediump vec3 L = l * i; mediump float nl = dot( N, L ), w = d2 * a${n}P.w; if ( nl > 0.0 && w < 1.0 ) {
		w = 1.0 - w * w; mediump vec3 k = a${n}C.rgb * ( w * w * nl * ${fall}${cone} ); mediump vec2 g = shine( L, N, V, al, nv, nl ); Ld += k; Ls += k * ( g.y * LEAFY ) * ( f0 + ( 1.0 - f0 ) * g.x ); } }`;
const FRAG = /* glsl */ `
#define STANDARD
precision mediump sampler2D; precision mediump samplerCube; precision mediump sampler2DArray; precision mediump sampler2DShadow;
uniform vec3 diffuse; uniform vec3 emissive; uniform float roughness; uniform float metalness; uniform float opacity;
varying highp vec3 vViewPosition; varying highp vec3 vSunAt;
${BLOCK}
uniform sampler2D gridA, gridB, noiseT; uniform sampler2D dfgLUT; uniform bool receiveShadow;
#define vWP ( cameraPosition - vViewPosition )
#define LEAFY 1.0
#include <common>
#define viewMatrix mat4( 1.0 )
#undef inverseTransformDirection
#define inverseTransformDirection( a, b ) ( a )
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphatest_pars_fragment>
#include <emissivemap_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#ifdef USE_ENVMAP
	uniform samplerCube envMap;
#endif
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
#endif
/* how bright a lamp in direction L shines back from a surface of this roughness, and in x how much more at a flat angle */
mediump vec2 shine( const mediump vec3 L, const mediump vec3 N, const mediump vec3 V, const mediump float a, const mediump float nv, const mediump float nl ) {
	mediump vec3 H = normalize( L + V ), X = cross( N, H ); mediump float t = dot( N, H ) * a, f = 1.0 - clamp( dot( V, H ), 0.0, 1.0 ), g = f * f; highp float k = a / ( dot( X, X ) + t * t + 1e-6 );
	return vec2( g * g * f, min( k * k * ( 0.1592 / ( mix( 2.0 * nl * nv, nl + nv, a ) + 1e-3 ) ), 60000.0 ) );
}
void main() {
	mediump vec4 diffuseColor = vec4( diffuse, opacity ); mediump vec3 totalEmissiveRadiance = emissive; mediump float radiance = 1.0;
	#include <normal_fragment_begin>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_fragment_maps>
	highp float q2 = dot( vViewPosition, vViewPosition ), iq = inversesqrt( q2 ); mediump vec3 N = normal, V = vViewPosition * iq; mediump float nv = clamp( dot( N, V ), 0.0, 1.0 ), ro = clamp( roughnessFactor, 0.045, 1.0 ), al = ro * ro;
	mediump vec3 dif = diffuseColor.rgb * ( 1.0 - metalnessFactor ), f0 = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor ), Ls = vec3( 0.0 ), Ld = mix( aSoil.rgb, aSky.rgb, N.y * 0.5 + 0.5 ); mediump vec2 ab = textureLod( dfgLUT, vec2( ro, nv ), 0.0 ).rg;
	#ifdef USE_ENVMAP
	{
		mediump vec3 R = normalize( mix( reflect( - V, N ), N, al * al ) ); Ld += textureLod( envMap, N, ENVMAP_MAX_LOD ).rgb * ( 3.1416 * aSky.w * ( 1.0 - 0.04 * ab.x - ab.y ) );
		Ls = textureLod( envMap, R, ENVMAP_MAX_LOD * ro * ( 2.0 - ro ) ).rgb * ( f0 * ab.x + ab.y ) * ( radiance * aSky.w );
	}
	#endif
	/*leafsky*/
	{
		mediump vec3 L = aSunD.xyz; mediump float nl = clamp( dot( N, L ), 0.0, 1.0 ), s = 1.0;
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
			if ( receiveShadow && abs( vSunAt.x - 0.5 ) < 0.5 && abs( vSunAt.y - 0.5 ) < 0.5 && vSunAt.z < 1.0 ) { highp vec2 o = ( fract( gl_FragCoord.xy * 0.5 ) - 0.5 ) * aSunC.w; s = 0.5 * ( texture( directionalShadowMap[ 0 ], vec3( vSunAt.xy + o, vSunAt.z ) ) + texture( directionalShadowMap[ 0 ], vec3( vSunAt.xy - o, vSunAt.z ) ) ); }
		#endif
		mediump vec2 g = shine( L, N, V, al, nv, nl ); mediump vec3 c = aSunC.rgb * s; Ld += c * nl; Ls += c * ( nl * g.y * LEAFY ) * ( f0 + ( 1.0 - f0 ) * g.x );
		/*leafback*/
	}${LAMP('Spot', 'pow( i, 1.6 )', ' * smoothstep( aSpotD.w, aSpotC.w, dot( L, aSpotD.xyz ) )')}${LAMP('Key', 'min( pow( i, aKeyC.w ), 100.0 )')}${LAMP('Bulb', 'min( pow( i, aBulbC.w ), 100.0 )')}
	Ls *= 1.0 + f0 * ( 1.0 / max( ab.x + ab.y, 0.05 ) - 1.0 );
	mediump vec3 outgoingLight = Ld * dif * 0.31831, haze = aFog.rgb;
	/*grid*/
	outgoingLight += Ls + totalEmissiveRadiance;
	/*fog*/
	#include <opaque_fragment>
	#include <premultiplied_alpha_fragment>
}
`;
/** What a thing of `lit` gets on top: the light of the street lamps from the grid, and the haze. */
const GRID = (soft: boolean, skin: boolean, leaf: boolean) => /* glsl */ `
	if ( aRect.w > 0.5 ) { highp vec2 q = ( vWP.xz - aRect.xy ) / aRect.z + 0.5; if ( abs( q.x - 0.5 ) < 0.5 && abs( q.y - 0.5 ) < 0.5 ) {
		mediump vec3 a = texture2D( gridA, q ).rgb; mediump vec2 gd = texture2D( gridB, q ).xy / ( dot( a, vec3( 0.3, 0.5, 0.2 ) ) + 1e-3 ), e = smoothstep( vec2( 0.5 ), vec2( 0.42 ), vec2( abs( q - 0.5 ) ) ); a *= e.x * e.y; haze += a * ( 0.05 * aSunD.w );
		highp float h = max( vWP.y - 4.5, 0.0 ); a *= exp( - h * h * 0.045 ); mediump float gl = min( length( gd ), 1.0 ); mediump vec3 L = normalize( vec3( gd.x, 1.25 - 0.9 * gl, gd.y ) + 1e-3 );
		outgoingLight += a * dif * ( ${soft ? '0.28' : '0.10'} + 0.62 * clamp( N.y, 0.0, 1.0 ) + 0.95 * max( dot( N.xz, gd ), 0.0 ) );${skin ? ' outgoingLight += a * diffuseColor.rgb * vec3( 0.22, 0.07, 0.04 );' : ''}
		mediump vec3 H = normalize( L + V ), X = cross( N, H ); mediump float r = max( al, 0.0144 ), t = dot( N, H ) * r, f = 1.0 - clamp( dot( V, H ), 0.0, 1.0 ), f2 = f * f; highp float k = r / ( dot( X, X ) + t * t + 1e-6 );
		outgoingLight += a * mix( vec3( 0.04 + 0.96 * f2 * f2 * f ), diffuseColor.rgb, metalnessFactor ) * ( min( k * k * 0.318, 14.0 ) * ${leaf ? '0.066' : '0.22'} * max( dot( N, L ), 0.0 ) );
	} }`;
const FOG = /* glsl */ `
	outgoingLight = mix( outgoingLight, haze, 1.0 - exp( - q2 * iq * aFog.w * ( 0.6 + 0.4 * exp( - max( vWP.y, 0.0 ) * 0.03 ) ) ) );`;
/** Finishes the fragment shader of a thing of `lit`. */
export function finish(f: string, o: { skin?: boolean; leaf?: boolean }) {
  f = f.replace('/*grid*/', GRID(!!(o.leaf || o.skin), !!o.skin, !!o.leaf)).replace('/*fog*/', FOG); if (!o.leaf) return f;
  return f.replace('#define LEAFY 1.0', '#define LEAFY 0.16').replace('/*leafsky*/', 'Ls *= 0.3;').replace('/*leafback*/', 'mediump float w = max( dot( - V, L ), 0.0 ); Ld += c * vec3( 1.05, 1.25, 0.30 ) * ( ( clamp( 0.5 - dot( N, L ) * 0.5, 0.0, 1.0 ) + w * w * w ) * 0.62 );');
}

const PHYS = THREE.ShaderLib.physical, FULL = [PHYS.vertexShader, PHYS.fragmentShader], STD = THREE.MeshStandardMaterial.prototype;
/** From now on the shaders of all standard materials are made this way, or as three.js makes them. The key of every material must tell which: see `key`. */
export function lean(on: boolean) { G.lean = on; [PHYS.vertexShader, PHYS.fragmentShader] = on ? [VERT, FRAG] : FULL; }
/** For a picture with lamps of its own. */
export function asIs<T>(f: () => T): T { const was = G.lean; lean(false); try { return f(); } finally { lean(was); } }
/** The name a material has for its shader. */
export const key = (s: string) => () => (G.lean ? 'lean ' : '') + s;
STD.customProgramCacheKey = function () { return (G.lean ? 'lean ' : '') + this.onBeforeCompile.toString(); }; Object.defineProperty(STD, 'uniformsGroups', { get: () => (G.lean ? BLOCKS : undefined) });

/** Before every picture: puts the lamps, the sky and the weather into the block. */
export function air(scene: THREE.Scene, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, spot: THREE.SpotLight, key: THREE.PointLight, bulb: THREE.PointLight) {
  const put = (n: (typeof PARTS)[number], x: number, y: number, z: number, w: number) => { const i = PARTS.indexOf(n) * 4; AIR[i] = x; AIR[i + 1] = y; AIR[i + 2] = z; AIR[i + 3] = w; }, colour = (n: (typeof PARTS)[number], c: THREE.Color, k: number, w: number) => put(n, c.r * k, c.g * k, c.b * k, w);
  const to = (n: 'sunD' | 'spotD', l: THREE.DirectionalLight | THREE.SpotLight, w: number) => { const p = l.position, t = l.target.position, x = p.x - t.x, y = p.y - t.y, z = p.z - t.z, k = 1 / Math.hypot(x, y, z); put(n, x * k, y * k, z * k, w); }, place = (n: 'spotP' | 'keyP' | 'bulbP', l: THREE.PointLight | THREE.SpotLight) => put(n, l.position.x, l.position.y, l.position.z, l.intensity > 0 ? 1 / (l.distance * l.distance) : 0);
  to('sunD', sun, G.night.value); colour('sunC', sun.color, sun.intensity, (2 * sun.shadow.radius) / sun.shadow.mapSize.x); colour('sky', hemi.color, hemi.intensity, scene.environmentIntensity); colour('soil', hemi.groundColor, hemi.intensity, G.wet.value); colour('fog', G.fogColor.value, 1, G.fogDensity.value); const r = G.gridRect.value; put('rect', r.x, r.y, r.z, r.w); put('etc', G.time.value, G.rain.value, 0, 0);
  place('spotP', spot); to('spotD', spot, Math.cos(spot.angle)); colour('spotC', spot.color, spot.intensity, Math.cos(spot.angle * (1 - spot.penumbra))); place('keyP', key); colour('keyC', key.color, key.intensity, key.decay); place('bulbP', bulb); colour('bulbC', bulb.color, bulb.intensity, bulb.decay);
}
/** Right after the picture of the sun has been laid out: the way into it. */
export const sunAt = (m: THREE.Matrix4) => { m.toArray(AIR, (PARTS.length - 1) * 4); };
