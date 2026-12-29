import { DIST } from "../cristal";
import { DENTES, MAT, Y } from "./malha";

/**
 * A base da esfera é um calibre de alta relojoaria: a quarta dimensão, aqui, é o tempo. Uma engrenagem planetária de verdade (sol de 40
 * dentes, cinco planetas de 20, anel de 80) gira nas relações exatas, sob uma ponte com rubis, dentro de uma chapa de seis lóbulos; de
 * cada lóbulo sobe uma garra de joalheria que prende o cristal. As peças vêm de malha.ts; aqui ficam a câmera, os metais e a luz.
 */
/** Inclinação da câmera sobre a base. */
export const INCLINA = 0.40;
const n = (x: number) => x.toFixed(5), CO = n(Math.cos(INCLINA)), SE = n(Math.sin(INCLINA));

const PECA = `layout(location=0) in vec3 p; uniform vec4 uPeca[${DENTES.planetas}]; uniform float uSobe; vec3 peca(vec3 q){ vec4 g = uPeca[gl_InstanceID]; return vec3(q.x*g.x - q.z*g.y, q.y, q.x*g.y + q.z*g.x); } vec3 lugar(){ vec4 g = uPeca[gl_InstanceID]; return peca(p) + vec3(g.z, -uSobe, g.w); }`;
export const PECA_V = `#version 300 es
precision highp float; ${PECA} layout(location=1) in vec3 no; layout(location=2) in vec3 ac; uniform vec2 uTela; uniform vec3 uE; uniform mat4 uSol, uCeu; out vec3 vP, vN, vW, vA, vNw; out vec3 vSol, vCeu; const mat3 CAM = mat3(1., 0., 0., 0., ${CO}, ${SE}, 0., -${SE}, ${CO});
void main(){ vec3 w = lugar(); vW = w; vNw = peca(no); vP = CAM*w; vN = CAM*vNw; vA = ac; vec3 b = w + normalize(vNw)*.008; vSol = (uSol*vec4(b, 1.)).xyz*.5 + .5; vCeu = (uCeu*vec4(b, 1.)).xyz*.5 + .5;
  float k = ${n(DIST)}/(${n(DIST)} - vP.z); vec2 t = uE.xy + vec2(vP.x, -vP.y)*k*uE.z; gl_Position = vec4(t/uTela*vec2(2., -2.) + vec2(-1., 1.), -vP.z*.2, 1.); }`;
/** Só a profundidade, vista da luz: é daqui que saem as sombras. */
export const SOMBRA_V = `#version 300 es
precision highp float; ${PECA} uniform mat4 uSol; void main(){ gl_Position = uSol*vec4(lugar(), 1.); }`;
export const SOMBRA_F = `#version 300 es
precision mediump float; void main(){}`;

export const pecaF = (luz: string, pbr: string, filme: string) => `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vP, vN, vW, vA, vNw, vSol, vCeu; out vec4 o; uniform float uLightIntensity, uEscuro, uInteraction, uFrente, uPx, uSobe; uniform vec3 uSpherePosition; uniform sampler2D uI; uniform sampler2DShadow uMapaSol, uMapaCeu; ${luz} ${pbr} ${filme}
const vec3 VM = vec3(.95, .030, .012); const mat3 CAM = mat3(1., 0., 0., 0., ${CO}, ${SE}, 0., -${SE}, ${CO});
float h2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7)))*43758.5453); } float ru(float x){ float i = floor(x), f = fract(x); return mix(h2(vec2(i, 3.)), h2(vec2(i + 1., 3.)), f*f*(3. - 2.*f)); }
/* a esfera, achada por interseção de raio: aparece refletida em tudo o que é polido */
vec4 esfera(vec3 P, vec3 R){ vec3 d = P - uSpherePosition; float b = dot(d, R), k = b*b - dot(d, d) + 1.; if (k < 0. || b > 0.) return vec4(0.); vec3 h = d + R*(-b - sqrt(k)); float f = .05 + .95*pow(1. - max(dot(-R, h), 0.), 5.); return vec4(textureLod(uI, h.xy*.4528 + .5, 1.6).rgb*1.2 + sala(reflect(R, h), .2)*f*.6 + caixas(reflect(R, h), .1)*.03, smoothstep(0., .08, k)); }
vec3 mundo(vec3 P, vec3 R, float r){ vec3 c = sala(R, r); c *= mix(.22, 1., smoothstep(.12, .75, c.g/max(uAmb, .01)))*mix(.92, 1., uEscuro); c += caixas(R, r*.7)*.62; vec4 e = esfera(P, R); return mix(c, e.rgb, e.a*(1. - r)); }
float sombra(sampler2DShadow m, vec3 q, float raio){ if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 1.; float s = 0., g = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))*6.2831853; for (int i = 0; i < 6; i++) { float a = g + float(i)*2.39996, r = raio*sqrt((float(i) + .5)/6.); s += texture(m, vec3(q.xy + r*vec2(cos(a), sin(a)), q.z - .004)); } return s/6.; }
void main(){
  if (uFrente > .5 && vW.z < -.08) discard;
  if (uSobe > .001 && vW.y < ${n(Y.chapa - 0.004)}) discard; // montando: a peça brota de dentro da chapa
  vec3 V = normalize(vec3(0., 0., ${n(DIST)}) - vP), n = normalize(vN), nw = normalize(vNw); if (dot(n, V) < 0.) { n = -n; nw = -nw; }
  int m = int(vA.z + .5); float r = vA.x, a = vA.y, fina = smoothstep(.016, .004, uPx); // fina: acabamentos miúdos somem quando a peça fica pequena, em vez de cintilar
  vec3 rad = vec3(cos(a), 0., sin(a)), f0 = vec3(.86, .865, .89), base = vec3(0.), luzP = vec3(0.); float rug = .14, ao = 1.;
  if (m == ${MAT.escovado}) { f0 = vec3(.46, .465, .49); rug = .25; float e = ru(r*460.) - .5 + (ru(r*1300. + 7.) - .5)*.6; n = normalize(n + CAM*(rad*e*.15*fina*step(.5, nw.y))); }
  else if (m == ${MAT.negro}) { f0 = vec3(.050, .051, .058); rug = .12; if (nw.y > .8) { rug = .24; f0 = vec3(.036, .037, .043); float x = (vW.x*.86 + vW.z*.5)*13., q = fract(x) - .5; n = normalize(n + CAM*vec3(.86, 0., .5)*q*.10); f0 *= 1. + .5*smoothstep(.5, .3, abs(q)); } base = vec3(.004); } // listras de Genebra
  else if (m == ${MAT.perlado}) { f0 = vec3(.034, .035, .041); rug = .27; if (nw.y > .8) { vec2 q = vW.xz*17.; float l = 1e3; vec2 d = vec2(0.); for (int j = 0; j < 7; j++) { vec2 c = floor(q) + vec2(j % 3 - 1, j/3 - 1) + .5; c.x += .5*mod(floor(c.y), 2.); vec2 e = q - c; float z = length(e); if (z < .72 && -c.x - c.y*7. < l) { l = -c.x - c.y*7.; d = e; } } float z = length(d); n = normalize(n + CAM*vec3(d.x, 0., d.y)/max(z, .05)*(.045*z + .020*sin(z*34.)*fina)); } } // perlado: círculos sobrepostos, como nas platinas
  else if (m == ${MAT.rubi}) { f0 = vec3(.075); rug = .06; }
  else if (m == ${MAT.esmalte}) { f0 = vec3(.05); rug = .16; base = vec3(.62, .008, .004); luzP = VM*(.10 + uLightIntensity*.22); }
  else if (m == ${MAT.parafuso}) { rug = .10; if (nw.y > .8) { float x = r*cos(a), z = r*sin(a), fe = smoothstep(.20, .14, abs(x)); f0 *= mix(1., .06, fe); float e = ru(r*22.) - .5; n = normalize(n + CAM*(rad*e*.10*fina)); ao = mix(1., .4, fe); } }
  float nv = max(dot(n, V), 0.); vec3 R = reflect(-V, n), F = f0 + (max(vec3(1. - rug), f0) - f0)*pow(1. - nv, 5.);
  // sombras: a da caixa de luz, a do céu do estúdio (bem larga, faz o contato) e a da própria esfera, que deixa passar um pouco de vermelho
  float s = sombra(uMapaSol, vSol, .011), ceu = sombra(uMapaCeu, vCeu, .030)*.62 + sombra(uMapaCeu, vCeu, .070)*.38; vec3 d = uSpherePosition - vP; float dd = dot(d, d), oc = clamp(1. - max(dot(n, d/sqrt(dd)), 0.)*.92/dd, 0., 1.); vec3 e = vP - uSpherePosition; float be = dot(e, L1), ke = be*be - dot(e, e) + 1., tapa = be < 0. ? smoothstep(-.12, .25, ke) : 0.; s *= 1. - tapa*.80;
  float amb = mix(.07, 1., ceu*ceu)*mix(.34, 1., oc)*ao; amb = mix(amb, max(amb, .55), step(nw.y, .3)*.5);
  vec3 c = mundo(vP, R, rug)*F*amb*mix(.55, 1., s); c += brilho(n, V, L1, rug, f0)*5.5*s + brilho(n, V, L2, rug, f0)*3.*mix(.3, 1., ceu) + brilho(n, V, L3, rug, f0)*2.*ceu; c += base*(.30*amb + 1.1*s*max(dot(n, L1), 0.)) + luzP;
  // brasa: nasce embaixo do sol e escapa pelos vãos dos raios; quem olha para baixo ou para dentro a recebe
  vec3 b = vec3(vW.x, vW.y - ${n(Y.chapa)}, vW.z); float rb = length(b.xz), perto = exp(-rb*rb*3.4)*exp(-max(b.y, 0.)*5.); c += VM*(f0 + .04)*perto*(.45 - .45*nw.y + .35*(1. - ceu))*(.5 + uLightIntensity*1.5);
  c += VM*F*oc*(1. - oc)*(.3 + uLightIntensity)*.6; // o vermelho que a esfera derrama em volta
  if (m == ${MAT.brasa}) c = VM*(.20 + uLightIntensity*.9)*(.12 + .88*exp(-r*r*22.)) + vec3(1., .16, .05)*exp(-r*r*70.)*(.2 + uLightIntensity*.8);
  if (m == ${MAT.rubi}) { float dentro = pow(nv, 1.4); c += vec3(.62, .004, .010)*(.05 + .34*dentro*mix(.35, 1., s) + .55*pow(1. - nv, 2.)*max(dot(n, -L1) + .4, 0.)) + vec3(1., .10, .06)*pow(max(dot(refract(-V, n, .57), -L1), 0.), 9.)*1.1; c += VM*uInteraction*.8; }
  float corre = rb - uInteraction*1.6; c += (vec3(.9) + VM)*f0*exp(-corre*corre*30.)*step(.001, uInteraction)*1.2; // o toque: um anel de luz abre pelo metal
  o = vec4(filme(c), 1.); }`;

/** Põe a base na tela, com a sombra macia dela no chão (a própria silhueta, muito desfocada). */
export const CAMPO_V = `#version 300 es
precision highp float; uniform vec4 uCaixa; out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(mix(uCaixa.xy, uCaixa.zw, v), 0., 1.); }`;
export const CAMPO_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uSurge, uEscuro, uChao;
void main(){ vec4 c = texture(uTex, v); if (uChao < .5) { o = c*uSurge; return; } vec2 b = smoothstep(vec2(0.), vec2(.05, .10), v)*smoothstep(vec2(1.), vec2(.95), v); float s = (textureLod(uTex, v + vec2(-.004, .050), 3.4).a*.45 + textureLod(uTex, v + vec2(-.010, .095), 5.2).a*.55)*mix(.50, .75, uEscuro)*smoothstep(1., .72, v.y); o = (c + vec4(0., 0., 0., s)*(1. - c.a))*uSurge*mix(b.x*b.y, 1., c.a); }`;
