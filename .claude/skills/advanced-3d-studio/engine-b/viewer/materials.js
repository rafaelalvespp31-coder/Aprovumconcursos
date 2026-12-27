// Materiais PBR com iluminação global assada por vértice, sombra dinâmica perto e visibilidade do sol assada longe.
import * as THREE from "three";
// "AgX - Medium High Contrast" do Blender (GradingPrimary em AgX Log, pivô no cinza médio, 0.606 na escala de 16,5 stops do three), para a versão web bater com o master
{ const k = "tonemapping_pars_fragment", c = THREE.ShaderChunk[k], r = c.replace("color = agxDefaultContrastApprox( color );", "color = max( ( color - .606 ) * 1.2 + .606, 0. ); { float l_ = dot( color, vec3( .2126, .7152, .0722 ) ); color = clamp( mix( vec3( l_ ), color, SAT_ ), 0., 1. ); }\n\tcolor = agxDefaultContrastApprox( color );".replace("SAT_", "1.")); if (r === c) throw new Error("materials: AgX do three mudou"); THREE.ShaderChunk[k] = r; }
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/, `
  { float s_ = $1; vec3 q_ = vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w * 2. - 1.; float f_ = smoothstep( .82, .98, max( max( abs( q_.x ), abs( q_.y ) ), abs( q_.z ) ) ); a3dSun = mix( s_, vGi.a, f_ ); directLight.color *= a3dSun; }`);
if (LIGHTS === THREE.ShaderChunk.lights_fragment_begin) throw new Error("materials: o chunk de luzes do three mudou; revise a injeção de sombra");
const NOSHADOW = LIGHTS.replace("#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )", "#if ! ( defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS ) )\n a3dSun = vGi.a; directLight.color *= a3dSun;\n#endif\n#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )");
const INST_PARS = `attribute vec3 iPos; attribute vec4 iQuat; attribute vec2 iST; attribute vec4 iGi; uniform float uTime, uWind; uniform vec2 uFade; uniform vec3 uEye;
vec3 a3dRot( vec4 q, vec3 v ){ return v + 2. * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }`;
const INST_POS = `float fd_ = distance( uEye, iPos ); float sc_ = iST.x * ( 1. - smoothstep( uFade.x, uFade.y, fd_ ) ); transformed = a3dRot( iQuat, transformed * sc_ ) + iPos;
if ( uWind > 0. ) { float h_ = max( position.y, 0. ); vec2 ph_ = iPos.xz * .35 + transformed.xz * .6; transformed.xz += uWind * h_ * iST.x * vec2( sin( uTime * 1.3 + ph_.x ) + .5 * sin( uTime * 3.1 + ph_.y * 2.3 ), cos( uTime * 1.1 + ph_.y ) ) ; }`;

const px = (r, g, b, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const BLANK = { base: px(150, 138, 118, true), normal: px(128, 128, 255), orm: px(255, 220, 0), black: px(0, 0, 0) };        // até a textura real chegar por streaming

export class Materials {
  constructor(world) { this.w = world; this.u = { uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Vector3() }, uHazeSun: { value: new THREE.Vector3(...world.sun.dir) }, uDist: { value: world.atmosphere.dist } }; const h = world.atmosphere.haze; this.u.uHaze.value.set(h[0] * .8, h[1] * .8, h[2] * .8); this.cache = new Map(); this.tex = {}; this.detail = 1; }
  setTextures(name, set) { this.tex[name] = set; for (const [k, m] of this.cache) this.bind(m, this.w.materials[k.split("|")[0]]); }
  bind(m, d) {
    if (d.terrain) { d.terrain.forEach((n, i) => { const t = this.tex[n] || BLANK; for (const k of ["base", "normal", "orm"]) m.userData.u[`t${k[0]}${i}`].value = t[k]; }); return; }
    if (!d.tex) return; const t = this.tex[d.tex] || BLANK; m.map = t.base; if (m.isMeshStandardMaterial) { m.normalMap = t.normal; m.userData.u.tOrm.value = t.orm; }
  }
  get(name, instanced, opt = {}) {
    const key = `${name}|${instanced ? 1 : 0}|${opt.wind || 0}|${(opt.fade || []).join()}`; if (this.cache.has(key)) return this.cache.get(key); const d = this.w.materials[name]; if (!d) throw new Error("material sem definição no world.json: " + name);
    const leafy = !!d.leaf, cut = name.startsWith("leaf"), m = new THREE.MeshStandardMaterial({ name, vertexColors: true, roughness: d.tex || d.terrain ? 1 : d.roughness, metalness: d.metalness || 0, side: leafy || d.double ? THREE.DoubleSide : THREE.FrontSide }); if (d.color) m.color.setRGB(...d.color); if (d.tex) m.normalScale.set(1, -1); if (cut) { m.alphaTest = .42; m.alphaToCoverage = !!opt.msaa; }
    const u = m.userData.u = { ...this.u, tOrm: { value: null }, uLeaf: { value: new THREE.Vector3(...(d.leaf || [0, 0, 0])) }, uWind: { value: opt.wind || 0 }, uFade: { value: new THREE.Vector2(...(opt.fade || [1e6, 2e6])) } }; if (d.terrain) { d.terrain.forEach((_, i) => { u["tb" + i] = { value: null }; u["tn" + i] = { value: null }; u["to" + i] = { value: null }; }); u.tCover = this.cover || { value: BLANK.black }; u.uCover = this.coverP || { value: new THREE.Vector3(1, 1e6, 2e6) }; u.uSizes = { value: new THREE.Vector3(...d.sizes) }; }
    const self = this; m.customProgramCacheKey = () => `${name}|${instanced ? 1 : 0}|${self.detail}`;
    m.onBeforeCompile = s => {
      const detail = self.detail; Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec4 vGi; varying vec3 vWp, vGn; varying float vTone;\nattribute vec4 _gi;\n${instanced ? INST_PARS : ""}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${instanced ? "objectNormal = a3dRot( iQuat, objectNormal );" : ""}`)
        .replace("#include <project_vertex>", `${instanced ? INST_POS : ""}\nvGi = ${instanced ? "iGi" : "_gi"}; vTone = ${instanced ? "iST.y" : "1."}; vGi.rgb = vGi.rgb * vGi.rgb * 8.;${instanced ? " vGi *= vec4( vec3( _gi.r ), _gi.a );" : ""} vWp = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vGn = normalize( mat3( modelMatrix ) * objectNormal );\n#include <project_vertex>`);
      let f = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec4 vGi; varying vec3 vWp, vGn; varying float vTone; uniform vec3 uLeaf, uHaze, uHazeSun; uniform float uDist; uniform sampler2D tOrm; float a3dSun = 1.; vec3 a3dOrm = vec3( 1., 1., 0. );
${d.terrain ? `uniform sampler2D tb0, tb1, tb2, tn0, tn1, tn2, to0, to1, to2; uniform vec3 uSizes, uEye; uniform sampler2D tCover; uniform vec3 uCover; vec3 a3dTn;
float h21( vec2 p ){ p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vn( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + 1. ), f.x ), f.y ); }
void layer( sampler2D b, sampler2D n, sampler2D o, float sz, float w, float k, inout vec3 B, inout vec3 N, inout vec3 O ){ if ( w < .01 ) return; vec2 a = vWp.xz / sz; vec2 c = mat2( .8, .6, -.6, .8 ) * vWp.xz / ( sz * 1.37 ) + 7.3; vec2 dx = dFdx( a ), dy = dFdy( a );
 ${detail ? "vec3 nb = textureGrad( n, c, dFdx( c ), dFdy( c ) ).xyz * 2. - 1.; nb.xy = mat2( .8, -.6, .6, .8 ) * nb.xy;" : "vec3 nb = texture2D( n, a ).xyz * 2. - 1.;"} vec3 na = textureGrad( n, a, dx, dy ).xyz * 2. - 1.; vec3 bb = textureGrad( b, a, dx, dy ).rgb, b2 = ${detail ? "textureGrad( b, c, dFdx( c ), dFdy( c ) ).rgb" : "bb"};
 B += w * mix( bb, b2, k ); N += w * mix( na, nb, k ); O += w * texture2D( o, a ).rgb; }` : ""}`)
        .replace("#include <color_fragment>", d.terrain ? `{ vec3 w = max( vColor - .02, 0. ); float n1 = vn( vWp.xz * .9 ), n2 = vn( vWp.xz * .13 + 9. ); w = pow( w, vec3( 1. + .8 * n1 ) ); w /= w.x + w.y + w.z + 1e-4; float k = smoothstep( .35, .65, vn( vWp.xz * .31 + 3. ) ); vec3 B = vec3( 0. ), N = vec3( 0. ), O = vec3( 0. ); layer( tb0, tn0, to0, uSizes.x, w.x, k, B, N, O ); layer( tb1, tn1, to1, uSizes.y, w.y, k, B, N, O ); layer( tb2, tn2, to2, uSizes.z, w.z, k, B, N, O ); diffuseColor.rgb = B * mix( .72, 1.22, n2 ) * mix( .9, 1.08, n1 ); { vec2 cu = vWp.xz / uCover.x + .5; float cv = texture2D( tCover, cu ).r * step( max( abs( cu.x - .5 ), abs( cu.y - .5 ) ), .5 ); float far_ = smoothstep( uCover.y, uCover.z, distance( vWp, uEye ) ); float tf = vn( vWp.xz * 3.1 ) * .6 + vn( vWp.xz * 8.3 + 4. ) * .4, g_ = smoothstep( .10, .55, cv + ( tf - .5 ) * .5 ) * smoothstep( .02, .2, cv ), tuft = smoothstep( .46, .66, tf + ( cv - .5 ) * .35 );
 vec3 gc = mix( vec3( .185, .150, .060 ), vec3( .050, .050, .015 ), tuft * .85 ) * mix( .75, 1.25, n2 ); diffuseColor.rgb = mix( diffuseColor.rgb * ( 1. - .45 * g_ * ( 1. - far_ ) ), gc, g_ * far_ * .9 ); } a3dTn = N; a3dOrm = O; }`
          : `diffuseColor.rgb *= vColor * 2. * vTone;${d.tex ? " a3dOrm = texture2D( tOrm, vMapUv ).rgb;" : ""}`)
        .replace("#include <normal_fragment_begin>", leafy ? `#include <normal_fragment_begin>\nnormal *= faceDirection; nonPerturbedNormal = normal;\n#ifdef USE_NORMALMAP_TANGENTSPACE\n tbn[ 2 ] = normal;\n#endif` : "#include <normal_fragment_begin>")   // normal da copa vale nos dois lados do cartão
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * a3dOrm.g;")
        .replace("#include <normal_fragment_maps>", d.terrain ? `{ vec3 g = normalize( vGn ), t = normalize( vec3( 1., 0., 0. ) - g * g.x ), b = normalize( cross( g, t ) ); if ( dot( b, vec3( 0., 0., -1. ) ) < 0. ) b = -b; vec3 q = normalize( a3dTn + vec3( 0., 0., 1e-4 ) ); normal = normalize( mat3( viewMatrix ) * ( t * q.x + b * q.y + g * q.z ) ); }` : "#include <normal_fragment_maps>")
        .replace("#include <lights_fragment_begin>", NOSHADOW)
        .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
  { vec3 g = normalize( mat3( viewMatrix ) * normalize( vGn ) ); vec3 en = getIBLIrradiance( geometryNormal ), eg = getIBLIrradiance( g ); const vec3 L = vec3( .2126, .7152, .0722 ); float ln = dot( en, L ), lg = max( dot( eg, L ), 1e-3 ); irradiance = vec3( 0. ); iblIrradiance = vGi.rgb * clamp( ln / lg, .45, 1.7 ) * a3dOrm.r; float oc = clamp( dot( vGi.rgb, L ) / lg, 0., 1.4 ); radiance *= mix( oc, 1., .08 ) * a3dOrm.r${leafy ? " * .3" : ""}; }`)
        .replace("#include <aomap_fragment>", leafy ? `#include <aomap_fragment>\n#if NUM_DIR_LIGHTS > 0\n { float b = saturate( - dot( normal, directionalLights[ 0 ].direction ) ); reflectedLight.directDiffuse += b * a3dSun * directionalLights[ 0 ].color * uLeaf * diffuseColor.rgb * RECIPROCAL_PI; }\n#endif` : "#include <aomap_fragment>")
        .replace("#include <opaque_fragment>", `{ float dd = length( vViewPosition ), hz = 1. - exp( - dd / uDist ); vec3 vd = normalize( vWp - cameraPosition ); outgoingLight = mix( outgoingLight, uHaze * ( 1. + .55 * pow( saturate( dot( vd, uHazeSun ) ), 6. ) * vec3( 1., .82, .6 ) ), hz ); }\n#include <opaque_fragment>`);
      s.fragmentShader = f;
    };
    this.bind(m, d); this.cache.set(key, m); return m;
  }
  depth(name, instanced, opt = {}) {
    const key = `${name}|d${instanced ? 1 : 0}|${opt.wind || 0}`; if (this.cache.has(key)) return this.cache.get(key); const d = this.w.materials[name], cut = name.startsWith("leaf"), m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking }); if (cut) m.alphaTest = .42; const u = { ...this.u, uWind: { value: opt.wind || 0 }, uFade: { value: new THREE.Vector2(1e6, 2e6) } }; m.customProgramCacheKey = () => "depth" + (instanced ? 1 : 0) + cut;
    if (instanced) m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + INST_PARS).replace("#include <project_vertex>", INST_POS + "\n#include <project_vertex>"); };
    if (cut) this.bind(m, d); this.cache.set(key, m); return m;
  }
  dispose() { for (const m of this.cache.values()) m.dispose(); this.cache.clear(); }
}
