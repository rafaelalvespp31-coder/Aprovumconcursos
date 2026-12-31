import { LOGO_A, LOGO_ASPECT, LOGO_CHECK } from "@/components/hero/logo-3d-shapes";
import { PAREDE } from "./neuronios";
import { ShapeUtils } from "./triangular";

/**
 * O corpo da esfera do Mentor: um globo de cristal fumê com uma rede nervosa viva dentro e a marca oficial no meio dela. Aqui ficam a luz,
 * a geometria da marca e os shaders; a rede é gerada em neuronios.ts e quem anima é esfera-gl.ts.
 */
/** O interior é desenhado em HDR numa textura quadrada que cobre este raio; a óptica do vidro acontece depois, na composição. */
export const QUADRO = 1.06;
/** Quantos corpos da rede iluminam os vizinhos. */
export const NFOCOS = 5;
export const DIST = 6.4; // distância da câmera em raios (perspectiva suave, como uma lente longa)

/**
 * O que o vidro reflete: a sala da página de verdade (panorama 360° renderizado do lugar onde a esfera está)
 * e, por cima, as caixas de luz do estúdio em HDR: tira longa à esquerda, fio à direita, contraluz e o rebote vermelho da base.
 */
export const SALA = "/mentor-esfera/estudio.webp";
/**
 * A casca: um globo oco de cristal com parede grossa e bolhas de ar, renderizado por traçado de luz físico (Cycles) num estúdio claro e num
 * escuro. Guarda só o que o vidro reflete e refrata, em HDR (raiz 2,2 de luz/4), cobrindo 1,02 raio; o interior vivo aparece dentro dele.
 */
export const CASCA = ["/mentor-esfera/casca-claro.webp", "/mentor-esfera/casca-escuro.webp"] as const;
/** Onde a face de dentro da parede aparece, em raios. */
const PAREDE_R = 0.889;
export const LUZ = `uniform sampler2D uSala; uniform float uAmb;
float cx(vec3 d, vec3 k, vec3 x, vec2 t, float s){ float z = dot(d, k); if (z <= .02) return 0.; vec3 y = cross(k, x); vec2 p = vec2(dot(d, x), dot(d, y))/z; vec2 q = smoothstep(t + s, t - s, abs(p)), m = p/t; return q.x*q.y*(.10 + 1.15*exp(-dot(m, m)*1.7)); }
vec3 sala(vec3 d, float r){ return textureLod(uSala, vec2(.5 + atan(d.x, -d.z)*.15915494, .5 - asin(clamp(d.y, -1., 1.))*.31830989), r*8.).rgb*uAmb; }
vec3 caixas(vec3 d, float r){ float s = .02 + r*1.3;
  vec3 c = vec3(25., 25., 25.4)*cx(d, normalize(vec3(-.80, .42, .42)), normalize(vec3(.46, 0., .88)), vec2(.085, .82), s);
  c += vec3(19., 19.1, 19.6)*cx(d, normalize(vec3(.92, .12, .26)), normalize(vec3(-.27, 0., .96)), vec2(.030, 1.05), s*.6);
  c += vec3(13., 13., 13.4)*cx(d, normalize(vec3(.12, .82, -.52)), vec3(1., 0., 0.), vec2(1.1, .10), s);
  return c + vec3(2.1, 2.1, 2.2)*cx(d, normalize(vec3(-.95, -.18, .12)), normalize(vec3(.12, 0., .99)), vec2(.10, .75), s); }
/* o chão está logo abaixo do globo: quem reflete perto dele enxerga o chão, não a parede */
vec3 perto(vec3 d, float y){ return normalize(d - vec3(0., .50*smoothstep(-.35, -1., y), 0.)); }
vec3 estudio(vec3 d, float r){ return sala(d, r)*mix(1.15, .10, smoothstep(-.15, .7, d.z)) + caixas(d, r) + vec3(.62, .018, .009)*smoothstep(.45, 1., dot(d, normalize(vec3(.05, -1., .25)))); }`;
export const FILME = `vec3 filme(vec3 x){ x *= .92; return pow(clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.), vec3(1./2.2)); }`;
/** Materiais físicos: distribuição GGX, visibilidade aproximada e Fresnel de Schlick. */
export const PBR = `float ggx(float nh, float a){ a *= a; float d = nh*nh*(a*a - 1.) + 1.; return a*a/(3.1416*d*d + 1e-5); }
vec3 brilho(vec3 n, vec3 V, vec3 L, float rug, vec3 f0){ vec3 H = normalize(L + V); float nl = max(dot(n, L), 0.), lh = clamp(dot(L, H), .1, 1.); return (f0 + (1. - f0)*pow(1. - lh, 5.))*ggx(clamp(dot(n, H), 0., 1.), rug)*nl*.25/(lh*lh*(rug + .5)); }
const vec3 L1 = vec3(-.605, .644, .468), L2 = vec3(.955, .125, .270), L3 = vec3(.122, .835, -.530);`;
/** Os corpos mais acesos da rede são lâmpadas de verdade: posição no globo e força. */
const FOCOS = `uniform vec4 uFoco[${NFOCOS}];`;
const CAMERA = `uniform mat3 uGiro; uniform vec2 uTela; uniform vec3 uE; const float D = ${DIST.toFixed(2)};
vec4 projeta(vec3 w){ float k = D/(D - w.z)*.985; vec2 px = uE.xy + vec2(w.x, -w.y)*k*uE.z; return vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), -w.z*.28, 1.); }`;

/**
 * De onde a rede está para o mundo: ela cresce, respira e se torce de leve (a camada de fora anda diferente da de dentro), com as raízes
 * presas ao cristal. Tudo o que vive nos fios (sinal, arcos, partículas) usa a mesma conta, por isso não se descola deles.
 */
const MUNDO = `uniform float uT, uEsc, uSolto; uniform mat3 uRede;
vec3 mundo(vec3 a, vec3 q){ float l = length(a), preso = smoothstep(.56, ${PAREDE.toFixed(3)}, l), g = uSolto*(.17*sin(uT*.33) + .08*sin(uT*.19 + 2.))*(l - .50)*3.; q += uSolto*(1. - preso)*(.0170*sin(a.yzx*6. + uT*vec3(.75, .92, .66)) + .0085*sin(a.zxy*14. + uT*vec3(1.60, 1.35, 1.85))); // os fios ondulam como algas numa corrente lenta
  q = vec3(q.x*cos(g) + q.z*sin(g), q.y, q.z*cos(g) - q.x*sin(g)); vec3 w = uRede*q*mix(uEsc, 1.2, preso); w.xy *= 1.16 - .17*dot(w.xy, w.xy); return w; }
/* na frente da marca não passa nada */
float foraDaMarca(vec3 w){ return 1. - smoothstep(-.16, .02, w.z)*smoothstep(.66, .46, length(w.xy*vec2(1., 1.35))); }`;
/** Quantas ondas de sinal correm ao mesmo tempo e quantos arcos elétricos cabem. */
export const NONDAS = 4;
export const NARCOS = 3;

/** O quadrado do interior. */
export const DISCO_V = `#version 300 es
precision highp float; ${CAMERA} out vec2 p;
void main(){ vec2 a = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.; p = a*${QUADRO}; vec2 px = uE.xy + vec2(p.x, -p.y)*uE.z; gl_Position = vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
/** A pele do cristal: contorno que vibra com a voz e ondas que nascem no toque. Devolve o ponto na esfera em repouso e a normal. */
const PELE = `uniform float uT, uNv; uniform vec4 uOnda[3];
vec2 pele(vec2 p){ float a = atan(p.y, p.x); return p/(1. + .0035*(sin(2.*a - uT*.8 + 1.) + .7*sin(3.*a + uT*1.1)) + uNv*.012*(sin(6.*a + uT*7.)*.5 + sin(4.*a - uT*5.2)*.6 + .5)); }
vec3 ondas(vec3 n0, out float crista){ vec3 n = n0; crista = 0.; for (int i = 0; i < 3; i++) { vec4 w = uOnda[i]; if (w.w < .002) continue; vec3 c = vec3(w.xy, sqrt(max(0., 1. - dot(w.xy, w.xy)))); float cs = clamp(dot(n0, c), -1., 1.), d = acos(cs), f = d - w.z*2.6; vec3 g = n0*cs - c; g /= max(length(g), .02);
  float h = w.w*cos(f*9.)*exp(-f*f*14.)*exp(-w.z*1.3)*smoothstep(0., .12, d); n += g*h*.075*smoothstep(.30, .75, length(n0.xy)); crista += h; } return normalize(n); }`;
/** O fundo do globo: o vidro fumê visto por dentro. Na borda ele dobra a parede clara da sala, e é isso que mostra a espessura. */
export const FUNDO_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uBri, uNv; ${LUZ}
void main(){ vec2 q = p/max(1., length(p)/.997); float r = length(q), z = sqrt(1. - r*r); vec3 n = vec3(q, z), rf = refract(vec3(0., 0., -1.), n, 1./1.5); float cam = 2.*dot(-rf, n); vec3 s2 = n + rf*cam, sai = refract(rf, -s2, 1.5); if (dot(sai, sai) < .1) sai = reflect(rf, -s2);
  // Beer-Lambert: quanto mais vidro no caminho, mais escuro. No meio some; na borda, onde é fino, a luz atravessa
  vec3 c = estudio(perto(sai, q.y), .42)*vec3(1., .97, .965)*exp(-cam*vec3(6.0, 6.6, 6.6))*1.1; vec2 k = q - vec2(.04, -.10); c += vec3(.013, .0006, .0005)*(1. + uBri*1.4 + uNv*3.)*exp(-dot(k, k)*2.6) + vec3(.0010, .0003, .0004);
  o = vec4(c, 1.); }`;

/** Poeira suspensa no cristal, toda calculada na placa de vídeo: deriva devagar, perde o foco longe do meio e nunca pisca. */
export const POEIRA_V = `#version 300 es
precision highp float; ${CAMERA} uniform float uT; uniform mat3 uRede; ${FOCOS} out vec4 vC;
float a1(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float i = float(gl_VertexID) + 1., z = a1(i)*2. - 1., a = a1(i + 91.7)*6.2832, R = .20 + .58*sqrt(a1(i + 37.1)), h = sqrt(1. - z*z), f = a1(i + 11.3);
  vec3 q = R*vec3(h*cos(a), z, h*sin(a)) + .035*sin(vec3(1.7, 2.3, 1.3)*f*9. + uT*vec3(.11, .15, .09)*(.6 + f)); q = mix(q, uRede*q, .55); q.xy *= 1.16 - .17*dot(q.xy, q.xy);
  float foco = abs(q.z - .10), tam = uE.z*(.0032 + .0055*f*f + .011*foco*foco), real = max(tam*2., 2.4); gl_Position = projeta(q); gl_PointSize = real; float livre = 1. - smoothstep(-.16, .02, q.z)*smoothstep(.66, .46, length(q.xy*vec2(1., 1.35)));
  vec3 c = vec3(.50, .42, .40)*max(0., .35 + .65*dot(normalize(q), vec3(-.605, .644, .468))); for (int k = 0; k < ${NFOCOS}; k++) { vec3 d = q - uFoco[k].xyz; c += vec3(1.5, .26, .10)*uFoco[k].w/(1. + dot(d, d)*60.); }
  vC = vec4(c*pow(tam*2./real, 2.)*(.10 + .55*f*f)/(1. + foco*foco*9.)*smoothstep(-.9, .1, q.z)*livre, 1.); }`;
export const POEIRA_F = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main(){ vec2 d = gl_PointCoord*2. - 1.; float k = max(0., 1. - dot(d, d)); o = vec4(vC.rgb*k*k, 0.); }`;

/** Portadores: partículas que andam pelos fios. A posição na rota vem da CPU (x, y, z, força); aqui elas seguem a mesma deformação da rede. */
export const PORTA_V = `#version 300 es
precision highp float; layout(location=0) in vec4 a; ${CAMERA} ${MUNDO} out vec4 vC;
void main(){ vec3 w = mundo(a.xyz, a.xyz*1.006); float foco = abs(w.z - .30), f = a.w, tam = uE.z*(.0050 + .0042*f + .008*foco*foco), real = max(tam*2., 2.2); gl_Position = projeta(w); gl_Position.z -= .004; gl_PointSize = real*1.9;
  vC = vec4(mix(vec3(1.3, .06, .03), vec3(3.4, 2.2, 1.9), smoothstep(.35, 1., f))*f*pow(tam*2./real, 2.)*smoothstep(-.95, .25, w.z)*foraDaMarca(w)/(1. + foco*foco*5.), 1.); }`;
export const PORTA_F = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main(){ vec2 d = gl_PointCoord*2. - 1.; float r = dot(d, d), k = max(0., 1. - r); o = vec4(vC.rgb*(exp(-r*22.)*1.5 + k*k*k*.20*vec3(1., .22, .16)), 0.); }`;

/**
 * Arcos elétricos: uma descarga fina entre dois nós vizinhos, com dois ramos que morrem no ar. O traço se contorce em três escalas, nasce de
 * uma ponta à outra e apaga em curva. Fica sempre dentro do cristal e contorna a marca.
 */
export const ARCO_N = 34;
export const ARCO_V = `#version 300 es
precision highp float; ${CAMERA} ${MUNDO} uniform vec4 uDe[${NARCOS}], uAte[${NARCOS}]; uniform vec2 uVida[${NARCOS}]; out float vS, vI, vR;
float a1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float r1(float x){ float i = floor(x), f = x - i; return mix(a1(i), a1(i + 1.), f*f*(3. - 2.*f))*2. - 1.; }
vec3 caminho(float u, vec3 A, vec3 B, float sm, float am){ float l = length(B - A), e = sin(3.14159*u), T = uT; vec3 p = mix(A, B, u); vec3 z = vec3(0.);
  for (int k = 0; k < 3; k++) { float fq = k == 0 ? 4. : k == 1 ? 11. : 27., ga = k == 0 ? .16 : k == 1 ? .075 : .030, ve = k == 0 ? 2.2 : k == 1 ? 5.5 : 9., s = sm + float(k)*31.; z += ga*vec3(r1(u*fq + s + T*ve), r1(u*fq + s + 57. - T*ve), r1(u*fq + s + 113. + T*ve*.7)); }
  p += z*l*e*am; float L = length(p), R = mix(length(A), length(B), u); return p/max(L, .01)*clamp(mix(L, R + .05*e, .75), .42, .745); }
void main(){ int i = gl_InstanceID/3, b = gl_InstanceID - i*3; float u = float(gl_VertexID >> 1)/${ARCO_N}., lado = float(gl_VertexID & 1)*2. - 1., sm = uAte[i].w, vida = uVida[i].x, fo = uVida[i].y; vec3 A = uDe[i].xyz, B = uAte[i].xyz; float du = .02, am = 1.;
  if (b > 0) { float u0 = b == 1 ? .30 + .15*a1(sm) : .58 + .16*a1(sm + 3.); vec3 P = caminho(u0, A, B, sm, 1.), dr = normalize(vec3(a1(sm + float(b)), a1(sm + 7.*float(b)), a1(sm + 13.*float(b)))*2. - 1. + normalize(B - A)*.6); B = P + dr*length(B - A)*(.28 + .22*a1(sm + 21.*float(b))); A = P; sm += 200.*float(b); am = 1.3; }
  vec3 p = caminho(u, A, B, sm, am), q = caminho(u + du, A, B, sm, am), w = mundo(p, p), v = mundo(q, q); vec2 t = normalize((v - w).xy + 1e-5); float larg = (b == 0 ? .021 : .014)*(1. - .55*u*float(b > 0 ? 1 : 0)); w.xy += vec2(-t.y, t.x)*lado*max(larg, 3./uE.z); gl_Position = projeta(w); gl_Position.z -= .003;
  float cresce = smoothstep(0., .12, vida - u*.10 - (b > 0 ? .05 : 0.)), re = (vida - .24)*14., some = exp(-vida*5.2)*(1. + .55*exp(-re*re)); vS = lado; vR = b == 0 ? 1. : .55*(1. - u); vI = fo*cresce*some*foraDaMarca(w)*smoothstep(-.95, .20, w.z)*(b == 0 ? .75 + .25*r1(u*9. + sm - uT*7.) : 1.); }`;
export const ARCO_F = `#version 300 es
precision highp float; in float vS, vI, vR; out vec4 o; void main(){ float s = vS*vS; o = vec4((vec3(4.2, 3.0, 2.7)*exp(-s*70.) + vec3(1.7, .10, .05)*exp(-s*9.)*(1. - s)*.62)*clamp(vI*vR, 0., 4.), 0.); }`;

/**
 * Micropontos gravados a laser na parede do cristal, numa espiral de Fibonacci: quase somem no meio e aparecem para a borda. Uma faixa de luz
 * larga passa por eles bem devagar; o dedo e as ondas do toque acendem os que estão perto.
 */
export const MALHA_V = `#version 300 es
precision highp float; ${CAMERA} uniform float uT, uN, uNv; uniform mat3 uRede; uniform vec3 uDedo; uniform vec4 uOnda[3]; out vec4 vC;
void main(){ float i = float(gl_VertexID) + .5, y = 1. - 2.*i/uN, a = i*2.39996323, h = sqrt(1. - y*y); vec3 q = uRede*vec3(h*cos(a), y, h*sin(a)); float r2 = dot(q.xy, q.xy), frente = smoothstep(-.25, .25, q.z);
  float faixa = pow(.5 + .5*sin(dot(q, vec3(.5, 1.7, .3)) - uT*.32), 6.), dedo = length(uDedo)*exp(-dot(q - uDedo, q - uDedo)*9.)*step(.1, length(uDedo)), on = 0.;
  for (int k = 0; k < 3; k++) { vec4 w = uOnda[k]; if (w.w < .002) continue; vec3 c = vec3(w.xy, sqrt(max(0., 1. - dot(w.xy, w.xy)))); float f = acos(clamp(dot(q, c), -1., 1.)) - w.z*2.2; on += w.w*exp(-f*f*40.)*exp(-w.z*1.1); }
  float meio = smoothstep(.10, .85, r2), luz = (.05*meio + .10*faixa*meio)*mix(.30, 1., frente) + (dedo*.55 + on*.40 + uNv*.25*faixa)*smoothstep(.30, .62, length(q.xy*vec2(1., 1.35))), tam = uE.z*(.0052 + .0030*faixa + .0050*min(1., dedo + on)), real = max(tam*2., 2.2);
  gl_Position = projeta(q*.952); gl_PointSize = real; vC = vec4(mix(vec3(.86, .84, .86), vec3(1.6, .20, .13), clamp(dedo + on + faixa*.35, 0., 1.))*luz*pow(tam*2./real, 2.)*smoothstep(1., .93, r2), 1.); }`;

/** Luz volumétrica: percorre o interior do globo somando o que a névoa espalha, do feixe da caixa de luz e de cada corpo aceso. */
export const VOLUME_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uT, uBri, uNv; ${FOCOS}
float nev(vec3 q){ return .55 + .45*sin(q.x*4.1 + 1.3*sin(q.y*3.3 + uT*.13) + uT*.07)*sin(q.y*3.7 - uT*.09 + 1.1*sin(q.z*4.)); }
void main(){ vec2 q = p/max(1., length(p)/.99); float z = sqrt(1. - dot(q, q)), passo = 2.*z/12., j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); const vec3 l = vec3(-.605, .644, .468), u = vec3(.729, .684, 0.); vec3 c = vec3(0.);
  for (int i = 0; i < 12; i++) { vec3 s = vec3(q, z - (float(i) + j)*passo)*.94; float d = nev(s), eixo = dot(s, l); vec3 lado = s - l*eixo; float feixe = smoothstep(.60, .05, length(lado))*exp((eixo - .9)*1.15)*(.62 + .38*sin(dot(lado, u)*21. + uT*.05)); c += vec3(.66, .62, .62)*feixe*d;
    for (int k = 0; k < ${NFOCOS}; k++) { vec3 e = s - uFoco[k].xyz; c += vec3(1.15, .12, .035)*uFoco[k].w*d*(1. + uNv)/(1. + dot(e, e)*85.); } }
  o = vec4(c*passo*vec3(.050)*(.75 + uBri*.4), 1.); }`;

/** Bloom em HDR: só o que passa do branco transborda, em vários tamanhos somados. A média ponderada impede que um ponto fino cintile. */
export const TELA_V = `#version 300 es
out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(v*2. - 1., 0., 1.); }`;
export const DESCE_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uI; uniform vec2 uPx; uniform float uCorte;
vec4 le(vec2 d){ vec3 c = texture(uI, v + d*uPx).rgb; float m = max(c.r, max(c.g, c.b)); if (uCorte > 0.) { c *= smoothstep(uCorte*.55, uCorte*1.5, m); return vec4(c, 1.)/(1. + m); } return vec4(c, 1.); }
void main(){ vec4 c = le(vec2(0.))*4. + le(vec2(1., 1.)) + le(vec2(-1., 1.)) + le(vec2(1., -1.)) + le(vec2(-1., -1.)); o = vec4(c.rgb/c.a, 1.); }`;
export const SOBE_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uI; uniform vec2 uPx;
void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1)*2. - 1.; c += texture(uI, v + d*uPx).rgb*2. + texture(uI, v + vec2(d.x + d.y, d.x - d.y)*uPx).rgb; } o = vec4(c/12.*.85, 1.); }`;

/**
 * A óptica do cristal: refração com dispersão na borda, a segunda imagem invertida que a parede de trás devolve, reflexos da sala e das
 * caixas de luz, volume e bloom. Só aqui a cena vira cor de tela.
 */
export const VIDRO_V = `#version 300 es
precision highp float; uniform vec2 uTela; uniform vec3 uE; out vec2 p;
void main(){ vec2 v = vec2(gl_VertexID & 1, gl_VertexID >> 1); p = (v*uTela - uE.xy)/uE.z*vec2(1., -1.); gl_Position = vec4(v*vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
export const VIDRO_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uBri, uNivel, uTema; uniform vec3 uE; uniform sampler2D uI, uVol, uGlow, uC0, uC1; ${PELE} ${FILME}
vec2 uv(vec2 q){ return q*${(0.5 / QUADRO).toFixed(5)} + .5; }
vec3 dentro(vec2 q, float l){ return textureLod(uI, uv(q*min(1., .985/max(length(q), .01))), l).rgb; }
vec3 casca(vec2 q){ q *= min(1., .990/max(length(q), .01)); vec2 k = vec2(.5 + q.x/2.04, .5 - q.y/2.04); float l = max(0., log2(502./uE.z)); return pow(mix(textureLod(uC0, k, l).rgb, textureLod(uC1, k, l).rgb, uTema), vec3(2.2))*4.; }
float gr(vec2 x){ return fract(52.9829189*fract(dot(x, vec2(.06711056, .00583715)))); }
void main(){ vec2 q = pele(p); float r = length(q), px = 1./uE.z, al = 1. - smoothstep(1. - px*.9, 1. + px*.6, r); vec4 s = vec4(0.);
  if (al > 0.) {
    vec2 b = q*min(1., .9995/max(r, .01)); float z = sqrt(1. - dot(b, b)), cr; vec3 n0 = vec3(b, z), n = ondas(n0, cr); vec2 dn = n.xy - n0.xy;
    // o interior, visto pela parede: a lente aperta a imagem perto da face de dentro e separa as cores ali
    float w = r/${PAREDE_R}, w2 = w*w, k = smoothstep(.55, 1., w); vec2 t = b*(1.045 + .058*w2*w2) - dn*.55; float l = uNivel + k*k*.9;
    vec3 c = vec3(dentro(t*(1. + .005*k*k), l).r, dentro(t, l).g, dentro(t*(1. - .006*k*k), l).b); vec2 a = uv(t*min(1., .985/max(length(t), .01)));
    c += texture(uVol, a).rgb + texture(uGlow, a).rgb*.34;
    float mi = 1. - smoothstep(${PAREDE_R} - px*1.1, ${PAREDE_R} + px*1.1, r); c *= mi*(.93 - .34*pow(min(w, 1.), 9.));
    // a luz dos nervos escapa para dentro da parede e corre por ela
    vec3 vaza = texture(uGlow, uv(normalize(b + 1e-4)*.80)).rgb + texture(uGlow, uv(-normalize(b + 1e-4)*.74)).rgb*.5; float dw = (r - ${PAREDE_R})/(1. - ${PAREDE_R}); c += vaza*vec3(1., .7, .7)*(1. - mi)*mix(.24, .05, uTema)*exp(-dw*3.4);
    // a face de dentro é um espelho côncavo fraco: devolve, invertida e perto da borda, a luz do circuito que está do outro lado
    vec2 es = -b*(.80 - .10*w2); c += mi*(dentro(es, uNivel + 4.6)*1.0 + dentro(es*.8 + .12*b.yx, uNivel + 5.4)*.7)*vec3(1., .34, .32)*pow(min(w, 1.), 4.)*.28;
    // a casca traçada: reflexos e refração da parede, que ondulam com o toque
    vec3 cs = casca(b + dn*.9); c += cs;
    c += vec3(1., .97, .95)*max(cr, 0.)*.05*(.3 + .7*z); c *= 1. - .10*max(-cr, 0.);
    // na parede o vidro é transparente: a página aparece através dele, mais escura onde ele dobra uma sombra e mais clara onde dobra uma luz
    float E = mix(.58, .024, uTema), lum = dot(cs, vec3(.3, .6, .1)); vec3 luz = filme(max(c - E*1.02, 0.)*vec3(1.)); float forte = max(luz.r, max(luz.g, luz.b)), sombra = (1. - pow(clamp(lum/E, 0., 1.), .5))*mix(.84, .30, uTema) + (1. - uTema)*(.20*smoothstep(.94, 1., r) + .02);
    // contra o escuro quem desenha o contorno é a luz que escorre pela beira
    float ba = (r - .982)*uE.z/max(1.2, uE.z*.011), beira = exp(-ba*ba)*(.30 + .70*pow(max(dot(b, vec2(-.35, .94)), 0.), 1.5) + .35*pow(max(dot(b, vec2(.8, -.6)), 0.), 4.)); luz += vec3(.62, .60, .62)*beira*mix(.16, .50, uTema); forte = max(forte, max(luz.r, max(luz.g, luz.b)));
    vec4 parede = vec4(luz*.94, clamp(forte*.94 + sombra*(1. - forte), 0., 1.)); s = mix(parede, vec4(filme(c), 1.), mi)*al; }
  o = s + (gr(gl_FragCoord.xy) - .5)/255.*s.a; }`;

/** O chão: nenhum objeto, só a sombra macia da esfera e, dentro dela, a luz que o cristal junta (cáustica). */
export const CHAO_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uForca, uEscuro, uAltura, uBri, uT;
float gr(vec2 x){ return fract(52.9829189*fract(dot(x, vec2(.06711056, .00583715)))); }
void main(){ vec2 q = vec2(p.x, (-p.y - 1.20)/.215); float l = length(q*vec2(1./.92, 1.)), perto = exp(-l*l*(3.4 - uAltura*9.)), longe = exp(-l*l*.62); float som = perto*.50 + longe*.20;
  // o vidro grosso junta a luz num anel fino e numa lâmina curva; o miolo escuro faz a sombra. O calor dos nervos só tinge
  vec2 c = q - vec2(.10, .05); float rc = length(c*vec2(1., 1.12)), an = (rc - .60)*7.5, lm = (c.y - .16 - c.x*c.x*.75)*8.5, anel = exp(-an*an)*(.35 + .65*smoothstep(-.5, .6, c.x + c.y)), lamina = exp(-lm*lm)*exp(-c.x*c.x*7.), halo = exp(-rc*rc*4.2);
  float ca = clamp(anel*.07 + lamina*.30 + halo*(.16 + .10*uBri), 0., 1.)*(.86 + .16*uBri); vec3 cor = mix(vec3(.78, .10, .06), vec3(1., .90, .85), clamp(lamina*.9 + anel*.8, 0., 1.));
  float a = som*mix(.95, 1.5, uEscuro), k = ca*mix(.66, .50, uEscuro); o = vec4(cor*k, clamp(a*(1. - k) + k*mix(1., .55, uEscuro), 0., 1.))*uForca; o += (gr(gl_FragCoord.xy) - .5)/255.*o.a; }`;

export const REDE_V = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec4 k; ${CAMERA} ${MUNDO} ${FOCOS} uniform vec4 uOrig[${NONDAS}]; uniform vec2 uFrente[${NONDAS}]; out vec3 vN, vP, vL; out vec4 vK; out vec2 vF, vCal, vEl; out float vD;
void main(){
  // fio mais fino que um pixel é desenhado com um pixel e fica proporcionalmente mais transparente: sem isso ele cintila quando gira
  float r = k.w, px = uE.z*uEsc, zc = (uRede*a).z, coc = smoothstep(.10, 1.15, abs(zc - .30)), rr = max(r, .56/px) + coc*coc*.0135; vF = vec2(r/rr, smoothstep(70., 210., uE.z)*(1. - coc)); vD = coc;
  vL = a; vec3 w = mundo(a, a + n*(rr - r)); vN = uRede*n; vP = w; vK = k; gl_Position = projeta(w);
  // disparo: uma frente de sinal sai de um nó e se espalha pelos fios; cada fio decide se deixa passar
  vec2 el = vec2(0.); for (int i = 0; i < ${NONDAS}; i++) { vec2 fr = uFrente[i]; if (fr.y < .01) continue; float f = length(a - uOrig[i].xyz) - fr.x, passa = smoothstep(.30, .45, fract(sin(k.y*91.7 + uOrig[i].w)*437.58)); el += fr.y*passa*vec2(exp(-f*f*620.), f < 0. ? exp(f*7.5) : exp(-f*f*620.)); } vEl = el;
  // os corpos mais acesos iluminam os fios em volta (por vértice: a malha é fina e isso alivia o celular)
  vec2 cal = vec2(0.); for (int i = 0; i < ${NFOCOS}; i++) { vec3 d = uFoco[i].xyz - w; float q2 = dot(d, d); cal += uFoco[i].w*vec2(max(0., dot(vN, d*inversesqrt(q2 + 1e-5))*.55 + .45)/(1. + q2*70.), step(q2, .0052)); } vCal = cal; }`;
/**
 * Tecido vivo: úmido, claro onde é grosso, translúcido e vermelho onde é fino. Cada fio leva os seus próprios pacotes de
 * sinal, em ritmo e tamanho diferentes, e os disparos passam por cima deles. Tudo sobe e desce em curva: nada pisca.
 */
export const REDE_F = `#version 300 es
precision highp float; in vec3 vN, vP, vL; in vec4 vK; in vec2 vF, vCal, vEl; in float vD; out vec4 o; uniform float uBri, uVar, uNv, uT, uPulso; uniform vec3 uDedo; ${LUZ} ${PBR}
float h(vec3 q){ return sin(q.x)*sin(q.y)*sin(q.z); }
float a1(float n){ return fract(sin(n*12.9898)*43758.5453); }
/* sobe e desce sem período, diferente para cada semente */
float vagar(float x){ float i = floor(x), f = x - i; return mix(a1(i), a1(i + 1.), f*f*(3. - 2.*f)); }
/* pacotes de sinal num fio: cabeça curta e cauda longa; x = cauda, y = cabeça */
vec2 pacote(float s, float id, float L){ float n = floor(s/L), f = s/L - n, k = a1(n*7.31 + id*311.7), on = smoothstep(.40, .55, k)*(.35 + .9*a1(n + id*53.)); return on*vec2(f*f*f*(1. - smoothstep(.985, 1., f)), smoothstep(.84, .95, f)*(1. - smoothstep(.985, 1., f))); }
void main(){
  vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(2)}) - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n; float corpo = vK.z*step(vK.z, 1.), trilho = step(2.5, vK.z), peca = step(3.5, vK.z)*step(vK.z, 4.5), no = step(4.5, vK.z), raiz = step(1.5, vK.z)*(1. - trilho);
  // relevo da membrana: dobras largas e um grão fino, que somem quando a esfera fica pequena
  float fino = smoothstep(.0052, .0007, vK.w), mancha = 0.;
  if (fino < .75 && vF.y > .02) { vec3 q = vL*88. + 1.4*vec3(h(vL.yzx*41.), h(vL.zxy*37.), h(vL*43.)); n += vF.y*(1. - .82*fino)*.20*vec3(h(q), h(q.yzx + 2.), h(q.zxy + 4.));
    if (corpo > .5) { n += vF.y*.16*vec3(h(q*2.9), h(q.yzx*2.9 + 1.), h(q.zxy*2.9 + 3.)); mancha = smoothstep(.25, .75, h(vL*61. + 1.3)*2.2); } n = normalize(n); }
  float nv_ = clamp(dot(n, V), 0., 1.), borda = pow(1. - nv_, 2.4), luz = dot(n, normalize(vec3(-.6, .65, .5))), dif = pow(max(luz*.60 + .40, 0.), 1.7), fundo = smoothstep(-.95, .70, vP.z), tom = fract(vK.y*7.31);
  // cada nervo tem o seu tom, do marfim rosado ao vinho; vasinhos escuros marcam os corpos
  vec3 tec = mix(mix(vec3(.60, .20, .165), vec3(.36, .020, .018), smoothstep(.05, .60, tom)), vec3(.24, .008, .007), fino*.85); tec = mix(tec, vec3(.30, .035, .028), raiz*.6); tec *= 1. - .38*vF.y*mancha;
  vec3 c = tec*(pow(dif, 1.25)*1.9 + .012); c += vec3(.62, .055, .026)*borda*(.26 + .40*fino); // luz que atravessa a beira
  // PBR: película úmida sobre o tecido, com as caixas de luz e a sala refletidas
  float rug = mix(.30, .52, fino); vec3 f0 = vec3(.034); c += (brilho(n, V, L1, rug, f0)*30. + brilho(n, V, L2, rug, f0)*11. + brilho(n, V, L3, rug, f0)*10.)*(1. - .65*fino); c += sala(reflect(-V, n), rug)*(.034 + .30*pow(1. - nv_, 5.))*(1. - .5*fino);
  c += vec3(.85, .13, .05)*pow(max(-luz, 0.), 1.5)*.16; // rebote do interior
  // dentro do corpo: citoplasma quente e o núcleo, um disco mais denso com o nucléolo no meio
  float nuc = smoothstep(.86, .93, nv_), nucl = smoothstep(.985, .993, nv_); c += corpo*(vec3(1.15, .20, .065)*(.22 + uBri*.62)*pow(nv_, 1.9) - vec3(.30, .16, .10)*nuc*.40 + vec3(1.6, .86, .55)*nucl*.75);
  // condutor: metal polido, prata ou cobre rosado, com o sinal andando por dentro em trechos curtos e lentos
  if (trilho > .5) { vec3 m0 = mix(vec3(.62, .17, .125), vec3(.48, .42, .43), step(.74, tom)); float claro = .5 + .5*luz; c = m0*(.030 + .20*claro*claro + .22*pow(claro, 9.)); // fio fino demais para espelhar a sala: a luz corre por ele inteiro
    c += vec3(.55, .026, .012)*(.10 + .20*uBri)*(.40 + .60*nv_)*(1. - peca); }
  // microcomponente: cerâmica escura com terminais de metal e, em alguns, um ponto de luz que respira
  if (peca > .5) { float met = smoothstep(.56, .62, abs(vK.x)); vec3 f1 = mix(vec3(.045), vec3(.78, .70, .62), met); c = mix(vec3(.016, .013, .015), vec3(.10, .085, .075), met)*(.4 + dif); c += (brilho(n, V, L1, .30, f1)*9. + brilho(n, V, L2, .30, f1)*5.); c += step(.5, tom)*(1. - met)*vec3(1.9, .10, .05)*(1. - smoothstep(.10, .34, abs(vK.x)))*nv_*vagar(uT*.45 + vK.y*60.); }
  // ilha: o ponto de conexão acende e apaga no tempo dele; no auge fica branco
  if (no > .5) { float z = smoothstep(.52, .90, vagar(uT*(.28 + .30*tom) + vK.y*97.)) + vEl.x*1.2; c += mix(vec3(1.5, .07, .035), vec3(3.4, 2.5, 2.2), smoothstep(.55, 1.1, z)*pow(nv_, 2.))*z*(.35 + .65*nv_)*(.55 + uBri + uNv); }
  // luz emissiva: os corpos mais acesos brilham por dentro e iluminam os fios em volta deles
  c += tec*vec3(4.2, 1.1, .75)*vCal.x + corpo*vCal.y*(vec3(1.5, .30, .10)*nv_*nv_ + vec3(2.6, .95, .42)*pow(nv_, 9.));
  // a luz interna: constante, com uma variação larga e lenta que desliza pelo fio
  float onda = .5 + .5*sin(vK.x*7.5 - uPulso*2.2 + vK.y*6.2832), vivo = .80 + mix(.12, .26, uVar)*(onda - .5) + uVar*.22 + uNv*.45; c += vec3(.95, .11, .035)*uBri*vivo*(.040 + .062*fino*(1. - raiz*.4))*(.45 + .55*nv_);
  // sinal: cada fio leva pacotes próprios, uns fracos e outros fortes, em velocidades diferentes; a ponta é quase branca
  if (corpo < .5 && peca < .5 && no < .5) { float id = fract(vK.y*13.7 + .31*trilho), L = .42 + .46*a1(id*17.); vec2 pk = pacote(vK.x - uPulso*(.42 + 1.15*a1(id*29.)) + id*9., id, L); float fo = .72 + .80*uBri + .8*uNv + .5*uVar;
    c += (vec3(1.50, .070, .030)*pk.x*1.25 + vec3(3.3, 1.9, 1.55)*pk.y*pk.y*(.40 + .60*trilho))*fo*pow(nv_, 1.3); }
  // o disparo que passa: a frente clareia o fio, o rastro fica em brasa e esfria
  c += (vec3(3.6, 1.55, 1.15)*vEl.x*vEl.x*(.55 + .45*trilho) + vec3(1.45, .060, .026)*(vEl.x*.9 + vEl.y*.55))*(1. - peca)*(.35 + .65*nv_)*(corpo > .5 ? .55 : 1.);
  // perto do dedo, a rede esquenta
  float perto = exp(-dot(vP - uDedo*.8, vP - uDedo*.8)*6.)*step(.1, length(uDedo)); c += vec3(1.15, .33, .14)*perto*length(uDedo)*(.30 + .55*nv_);
  // onde a raiz encosta, o vidro da borda devolve um pouco de luz clara
  c += raiz*vec3(.55, .30, .27)*smoothstep(.80, .98, length(vP.xy))*.30;
  float janela = smoothstep(-.80, .75, dot(vP, L1)); c *= mix(vec3(.30, .20, .24), vec3(1.42, 1.30, 1.22), janela); c = mix(vec3(.0085, .0011, .0011), c, mix(.03, 1.08, pow(fundo, 1.9)));
  // na frente da marca, os fios ficam quase transparentes: ela sempre se lê
  float al = (1. - .95*smoothstep(-.05, .25, vP.z)*smoothstep(.62, .34, length(vP.xy*vec2(1., 1.35))))*mix(vF.x, 1., mix(.12, .20, vD))*mix(1., pow(nv_, 1.6)*1.5, vD)*(1. - raiz*.18*step(.4, vP.z)); al = clamp(al, 0., 1.); c = min(max(c, 0.), 40.);
  // um único ponto inválido contaminaria a imagem inteira ao reduzi-la: a comparação só passa com número de verdade
  if (!(c.r + c.g + c.b < 200.)) c = vec3(0.); o = vec4(c*al, al); }`;

export const MARCA_V = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec3 n; ${CAMERA} uniform float uMarca, uAlto; out vec3 vN, vP, vL; flat out float vT;
void main(){ vec3 w = uGiro*vec3(a.xy*uMarca, uAlto + a.z*uMarca); vN = uGiro*n; vP = w; vL = a.xyz; vT = a.w; gl_Position = projeta(w); }`;
/** Metal escovado e esmalte vermelho: refletem a sala, as caixas de luz e o calor dos nervos em volta. */
export const MARCA_F = `#version 300 es
precision highp float; in vec3 vN, vP, vL; flat in float vT; out vec4 o; uniform float uBri; ${LUZ} ${PBR} ${FOCOS}
void main(){ vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(2)}) - vP), n = normalize(vN), Rv; float risco = fract(sin(floor(vL.y*620.)*12.9898)*43758.5453) - .5; Rv = reflect(-V, normalize(n + vec3(vP.x*.20, vP.y*.34 + risco*.05*step(vT, .5), 0.))); float nv = clamp(dot(n, V), 0., 1.), metal = step(vT, .5), h = vP.y*2.1 + vP.x*.55 + Rv.x*.35;
  vec3 cor = mix(vec3(.80, .010, .005), vec3(.80, .81, .84), metal), f0 = mix(vec3(.045), cor, metal), F = f0 + (1. - f0)*pow(1. - nv, 5.); float rug = mix(.20, .26, metal);
  vec3 c = metal*F*(mix(vec3(.035, .034, .036), vec3(.92, .93, .96), smoothstep(-.55, .62, h + risco*.10)) + vec3(.55)*exp(-(h - .06 - risco*.05)*(h - .06 - risco*.05)*64.)) + (1. - metal)*(cor*(.34 + .62*smoothstep(-.7, .8, h)) + vec3(.30, .05, .04)*exp(-(h - .30)*(h - .30)*25.));
  c += F*(sala(Rv, rug)*.35 + caixas(normalize(Rv + vec3(-.10, .20, 0.)), .10)*.045) + brilho(n, V, L1, rug, f0)*2. + brilho(n, V, L2, rug, f0)*3.; c += vec3(.5, .012, .006)*uBri*max(-n.y, 0.)*metal;
  for (int i = 0; i < ${NFOCOS}; i++) { vec3 d = uFoco[i].xyz - vP; c += cor*vec3(1.5, .34, .15)*uFoco[i].w*max(0., dot(n, normalize(d))*.6 + .4)/(1. + dot(d, d)*42.); }
  o = vec4(c, 1.); }`;

/** A marca oficial (contornos vetorizados da arte) extrudada com chanfro. */
export function malhaMarca() {
  const v: number[] = [], P = 0.16, B = 0.022;
  const peca = (pol: number[][], tipo: number, z0: number) => {
    let q = pol.map(([x, y]) => [(x! - 0.5) * 2, ((0.5 - y!) * 2) / LOGO_ASPECT] as [number, number]); if (ShapeUtils.area(q) < 0) q = q.reverse();
    const m = q.length, lado = q.map((p, i) => { const a = q[(i + 1) % m]!, dx = a[0] - p[0], dy = a[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l] as const; });
    // recuo do chanfro pela bissetriz de cada canto
    const dentro = q.map((p, i) => { const a = lado[(i + m - 1) % m]!, b = lado[i]!, x = a[0] + b[0], y = a[1] + b[1], k = Math.min(2.2, 2 / Math.max(0.2, x * x + y * y)); return [p[0] - x * k * B * 0.5 * 2 * 0.5, p[1] - y * k * B * 0.5 * 2 * 0.5] as [number, number]; });
    const add = (x: number, y: number, z: number, n: readonly [number, number, number]) => v.push(x, y, z0 + z, tipo, ...n);
    for (const t of ShapeUtils.triangulos(dentro)) for (const i of t) add(dentro[i]![0], dentro[i]![1], P, [0, 0, 1]);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, [nx, ny] = lado[i]!, s = Math.SQRT1_2; const faixa = (a: number[], b: number[], c: number[], d: number[], n: readonly [number, number, number]) => { for (const x of [a, b, c, b, d, c]) add(x[0]!, x[1]!, x[2]!, n); };
      faixa([...q[i]!, 0], [...q[j]!, 0], [...q[i]!, P - B], [...q[j]!, P - B], [nx, ny, 0]); faixa([...q[i]!, P - B], [...q[j]!, P - B], [...dentro[i]!, P], [...dentro[j]!, P], [nx * s, ny * s, s]); }
  };
  LOGO_A.forEach((p) => peca(p, 0, 0)); LOGO_CHECK.forEach((p) => peca(p, 1, 0.07));
  return new Float32Array(v);
}
