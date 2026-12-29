import { FILME, LUZ, PBR } from "@/components/mentor-experiencia/cristal";

/**
 * Os sólidos dos cards em 4D. Cada vértice nasce com quatro coordenadas, gira em planos que envolvem a quarta (w) e só então é projetado
 * em 3D com perspectiva em w: o que está longe na quarta dimensão encolhe para o centro. Nada é truque de escala.
 */
const BASE = `uniform mat4 uR; uniform mat3 uV; uniform float uD4, uEsc, uRaio, uGordo; uniform vec2 uAsp;
/* 4D para 3D; w devolve a ampliação daquele ponto */
vec4 cai(vec4 p){ float k = uD4/(uD4 - p.w); return vec4(p.xyz*k, k); }
vec4 lente(vec3 p){ const float Z = 6.2; return vec4((p.xy + vec2(0., .10))*uAsp*2.15, -p.z*.34*(Z - p.z)*.5 , Z - p.z); }`;
const SAIDA = `out vec3 vN, vP; out float vA, vK;`;

/** Arestas do hipercubo: um cilindro por aresta, com as pontas projetadas uma a uma. */
export const ARESTA_V = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; ${BASE} ${SAIDA}
void main(){ vec4 p = uR*iA, q = uR*iB, P = cai(p), Q = cai(q); vec3 A = uV*P.xyz*uEsc, B = uV*Q.xyz*uEsc, t = normalize(B - A), n = normalize(cross(t, abs(t.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(t, n), d = n*a.x + b*a.y;
  float k = mix(P.w, Q.w, a.z); vP = mix(A, B, a.z) + d*uRaio*uGordo*k*uEsc; vN = d; vA = smoothstep(-.10, -.92, mix(p.w, q.w, a.z)); vK = k; gl_Position = lente(vP); }`;
/** Vértices: esferas polidas nas dezesseis quinas. */
export const NO_V = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec4 iA; ${BASE} ${SAIDA}
void main(){ vec4 p = uR*iA, P = cai(p); vP = uV*P.xyz*uEsc + a*uRaio*uGordo*P.w*uEsc; vN = a; vA = smoothstep(-.10, -.92, p.w); vK = P.w; gl_Position = lente(vP); }`;
/** Faces: 24 quadrados de vidro. */
export const FACE_V = `#version 300 es
precision highp float; layout(location=0) in vec2 a; layout(location=1) in vec4 iC; layout(location=2) in vec4 iU; layout(location=3) in vec4 iW; ${BASE} ${SAIDA} out vec2 vU;
vec3 em(vec2 s){ return uV*cai(uR*(iC + iU*s.x + iW*s.y)).xyz*uEsc; }
void main(){ vec2 s = a*.94; vP = em(s); vN = normalize(cross(em(s + vec2(.02, 0.)) - vP, em(s + vec2(0., .02)) - vP)); vec4 p = uR*(iC + iU*s.x + iW*s.y); vA = smoothstep(-.10, -.92, p.w); vK = 1.; vU = a; gl_Position = lente(vP); }`;
/** Fibras de Hopf: círculos da esfera de quatro dimensões, todos entrelaçados dois a dois. iA = (altura, giro, feixe, tom). */
export const FIBRA_V = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec4 iA; ${BASE} ${SAIDA} uniform float uIdx, uN;
vec4 fibra(float f){ float g = iA.y - uIdx*6.2831853/uN; return uR*vec4(cos(iA.x)*cos(f + g), cos(iA.x)*sin(f + g), sin(iA.x)*cos(f), sin(iA.x)*sin(f)); }
void main(){ float f = a.z; vec4 P = cai(fibra(f)), Q = cai(fibra(f + .012)); vec3 A = uV*P.xyz*uEsc, B = uV*Q.xyz*uEsc, t = normalize(B - A), n = normalize(cross(t, normalize(vec3(.31, .87, .38)))), b = cross(t, n), d = n*a.x + b*a.y;
  float dif = abs(mod(iA.z - uIdx + uN*.5, uN) - uN*.5); vA = smoothstep(.75, .05, dif); vP = A + d*uRaio*uGordo*P.w*uEsc*(1. + .35*vA); vN = d; vK = iA.w; gl_Position = lente(vP); }`;

const LUZES = `uniform float uBrasa; ${LUZ} ${PBR} ${FILME} const vec3 OLHO = vec3(0., 0., 6.2);`;
/** Metal: cromo escuro no que está fora, brasa no que está no centro da quarta dimensão. */
export const SOLIDO_F = `#version 300 es
precision highp float; in vec3 vN, vP; in float vA, vK; out vec4 o; uniform float uTipo; ${LUZES}
void main(){ vec3 V = normalize(OLHO - vP), n = normalize(vN), R = reflect(-V, n); float nv = max(dot(n, V), 0.), fundo = smoothstep(-1.5, .9, vP.z), escuro = uTipo > .5 ? step(.5, vK) : 0.;
  vec3 f0 = mix(vec3(.80, .80, .84), vec3(.045, .045, .050), escuro), F = f0 + (1. - f0)*pow(1. - nv, 5.); float rug = mix(mix(.34, .16, step(.5, uTipo)), .12, escuro); if (uTipo < -.5) rug = .07; vec3 s = sala(R, rug); s = s*s*s*1.15 + vec3(.008); // contraste de estúdio escuro: só o que é claro na sala aparece no metal
  vec3 c = F*(s + caixas(R, rug)*.17) + (brilho(n, V, L1, rug, f0)*3. + brilho(n, V, L2, rug, f0)*2.5)*mix(1., .8, escuro); c *= mix(.10, 1., fundo);
  // a brasa ilumina quem está perto do centro
  c += F*vec3(1.6, .10, .035)*uBrasa*.80/(1. + dot(vP, vP)*3.2)*(1. - vA)*max(dot(n, normalize(-vP + 1e-4)), 0.);
  vec3 br = mix(vec3(.62, .010, .003), vec3(1.75, .070, .020), pow(nv, 1.6))*(.65 + .55*uBrasa) + vec3(1.3, .42, .24)*pow(nv, 12.)*uBrasa*.6 + F*caixas(R, .12)*.05; c = mix(c, br, vA);
  o = vec4(filme(c), 1.); }`;
/** Vidro das faces: quase nada de frente, reflexo de rasante; no cubo de dentro, uma película acesa. */
export const FACE_F = `#version 300 es
precision highp float; in vec3 vN, vP; in float vA, vK; in vec2 vU; out vec4 o; ${LUZES}
void main(){ vec3 V = normalize(OLHO - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n; vec3 R = reflect(-V, n); float nv = max(dot(n, V), 0.), f = .05 + .95*pow(1. - nv, 4.), b = 1. - min(min(vU.x, 1. - vU.x), min(vU.y, 1. - vU.y))*2.;
  vec3 s = sala(R, .05); vec3 c = (s*s*s*.34 + caixas(R, .03)*.075)*f; float a = .02 + f*.10; c += vec3(.80, .012, .004)*vA*(.05 + .42*pow(b, 4.))*(.5 + .6*uBrasa); a = mix(a, .10, vA); c = c/(1. + c); o = vec4(sqrt(c)*vec3(.62)*smoothstep(0., .06, max(c.r, max(c.g, c.b))), a); }`;
/** O halo: a mesma malha, mais gorda, somada por cima só onde há brasa. */
export const HALO_F = `#version 300 es
precision mediump float; in vec3 vN, vP; in float vA, vK; out vec4 o; uniform float uBrasa;
void main(){ float nv = max(dot(normalize(vN), normalize(vec3(0., 0., 6.2) - vP)), 0.); o = vec4(vec3(1., .040, .012)*pow(nv, 3.)*vA*vA*.10*(.6 + .6*uBrasa), 0.); }`;
