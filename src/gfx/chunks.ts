import { ShaderChunk as C } from 'three';

/** Small changes to the shaders of three.js that leave the picture as it is and save work in every quality. To be read before the first shader is made. */
const change = (n: keyof typeof C, from: string | RegExp, to: string) => { const s = C[n].replace(from, to); if (s === C[n]) console.warn('three.js has changed: ' + n); C[n] = s; };

// how a surface shines under a lamp is only worked out where the light of the lamp arrives
for (const k of ['POINT', 'SPOT']) change('lights_fragment_begin', new RegExp(`(#if \\( NUM_${k}_LIGHTS > 0 \\)[\\s\\S]*?)(RE_Direct\\( directLight,)`), '$1if ( directLight.visible ) $2');

// The four bones of a corner are added up while they are read. three.js keeps four whole matrices and multiplies each, which does not fit into the registers of the chips in phones: they spent most of a crowd on that
const bone = (k: string) => `{ int j = int( skinIndex.${k} ) * 4; ivec2 at = ivec2( j % size, j / size ); float w = skinWeight.${k}; bone0 += w * texelFetch( boneTexture, at, 0 ).xyz; bone1 += w * texelFetch( boneTexture, at + ivec2( 1, 0 ), 0 ).xyz; bone2 += w * texelFetch( boneTexture, at + ivec2( 2, 0 ), 0 ).xyz; bone3 += w * texelFetch( boneTexture, at + ivec2( 3, 0 ), 0 ).xyz; }`;
C.skinbase_vertex = /* glsl */ `
#ifdef USE_SKINNING
	vec3 bone0 = vec3( 0.0 ), bone1 = vec3( 0.0 ), bone2 = vec3( 0.0 ), bone3 = vec3( 0.0 );
	{ int size = textureSize( boneTexture, 0 ).x; ${['x', 'y', 'z', 'w'].map(bone).join(' ')} }
#endif`;
const turn = (v: string) => `{ vec3 v = mat3( bindMatrix ) * ${v}; ${v} = mat3( bindMatrixInverse ) * ( bone0 * v.x + bone1 * v.y + bone2 * v.z ); }`;
C.skinnormal_vertex = /* glsl */ `
#ifdef USE_SKINNING
	${turn('objectNormal')}
	#ifdef USE_TANGENT
		${turn('objectTangent')}
	#endif
#endif`;
C.skinning_vertex = /* glsl */ `
#ifdef USE_SKINNING
	{ vec3 v = ( bindMatrix * vec4( transformed, 1.0 ) ).xyz; transformed = ( bindMatrixInverse * vec4( bone0 * v.x + bone1 * v.y + bone2 * v.z + bone3, 1.0 ) ).xyz; }
#endif`;

// how the colours of `arena.ts` are packed
change('color_vertex', 'vColor *= color;', 'vColor.rgb *= color.rgb * color.rgb * ( color.a > 0.5 ? 4.0 : 1.0 );');

// colours do not need more than half precision
change('map_fragment', 'vec4 sampledDiffuseColor', 'mediump vec4 sampledDiffuseColor');
