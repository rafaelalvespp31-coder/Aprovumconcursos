import { DIST } from "../cristal";
import { PRATO } from "./malha";

/**
 * A base da esfera é um objeto de quatro dimensões. Na superfície de uma esfera 4D cabem famílias de curvas fechadas que nunca se tocam,
 * cada uma enlaçada em todas as outras (fibrações de Hopf e de Seifert). Aqui elas viram lâminas de metal em duas camadas: por fora,
 * prata; por dentro, no vão entre elas, cromo negro; no meio, uma brasa. O movimento é um giro em dois planos ao mesmo tempo, coisa que só existe em 4D:
 * projetado para o nosso espaço, o anel rola para dentro de si mesmo sem parar e nenhuma lâmina se rompe.
 */
export const FIOS = 14, VOLTAS = 3;
/** Inclinação da câmera, altura do centro do anel, altura do prato, raio do anel e do tubo (em raios da esfera). */
export const INCLINA = 0.25, ANEL_Y = -1.30, PRATO_Y = -1.505, ANEL_R = 0.835, ANEL_T = 0.170;
const ETA = Math.asin(ANEL_T / ANEL_R), n = (x: number) => x.toFixed(5);

const ESPACO = `uniform vec2 uTela, uFluxo; uniform vec3 uE; uniform float uDimension, uLado; const float ETA = ${n(ETA)}, S = ${n(ANEL_R * Math.cos(ETA))}, FIOS = ${FIOS}., PY = ${n(PRATO_Y)};
/* ponto da esfera 4D (dois ângulos e a profundidade) → gira no plano do quarto eixo → projeção estereográfica para 3D */
vec3 hopf(float al, float be, float et){ vec4 p = vec4(cos(et)*cos(al), sin(et)*sin(be), cos(et)*sin(al), sin(et)*cos(be)); float c = cos(uDimension), s = sin(uDimension); p.xw = vec2(c*p.x - s*p.w, s*p.x + c*p.w); return p.xyz*S/(1. - p.w) + vec3(-S*s/c, ${n(ANEL_Y)}, 0.); } // o último termo mantém o anel no centro do prato enquanto ele se transforma
const mat3 CAM = mat3(1., 0., 0., 0., ${n(Math.cos(INCLINA))}, ${n(Math.sin(INCLINA))}, 0., ${n(-Math.sin(INCLINA))}, ${n(Math.cos(INCLINA))});
vec4 tela(vec3 v){ float k = ${n(DIST)}/(${n(DIST)} - v.z); vec2 t = uE.xy + vec2(v.x, -v.y)*k*uE.z; return vec4(t/uTela*vec2(2., -2.) + vec2(-1., 1.), -v.z*.2, 1.); }`;
/* uLado = -1 desenha a cena espelhada no prato */
const ESPELHO = `vec3 vira(vec3 p){ return uLado < 0. ? vec3(p.x, 2.*PY - p.y, p.z) : p; }`;

export const FITA_V = `#version 300 es
precision highp float; layout(location=0) in vec3 g; uniform float uExpansion, uFio; ${ESPACO} ${ESPELHO} out vec3 vP, vN, vS; out vec4 vK;
void main(){
  float mao = mod(float(gl_InstanceID), 2.), id = floor(float(gl_InstanceID)*.5), fi = g.x*6.2831853, s0 = (id + mao*.5)*6.2831853/(FIOS*${VOLTAS}.);
  float al = fi + s0, be = fi*${VOLTAS}.; // prata por fora; a negra corre por dentro, bem no vão entre duas pratas
  al += uFluxo.x; be += uFluxo.y; float et = ETA*mix(1., .80, mao);
  vec3 p = hopf(al, be, et), q = hopf(al + .010, be + .010*${VOLTAS}., et), o = hopf(al, be, et + .010); vec3 T = normalize(q - p), N = (o - p)/.010; float esc = length(N)/S; N = normalize(N - T*dot(N, T)); vec3 B = cross(T, N);
  // ao se tecer, cada fita avança da sua ponta; o fim afina
  float ate = uExpansion*1.20 - .12*fract(id*.618), corte = smoothstep(0., .035, ate - g.x); vec2 a = mix(vec2(.0235, .0090), vec2(.0095, .0080), mao)*esc*uFio*corte;
  vec3 w = p + B*g.y*a.x + N*g.z*a.y; vN = CAM*(vira(normalize(B*g.y/1.9 + N*g.z)*vec3(1.)) - (uLado < 0. ? vec3(0., 2.*PY, 0.) : vec3(0.))); vS = CAM*(uLado < 0. ? N*vec3(1., -1., 1.) : N); vP = CAM*vira(w); vK = vec4(0., mao, step(mod(id + 4., 14.), .5)*(1. - mao), g.x); gl_Position = tela(vP); }`;

export const NUCLEO_V = `#version 300 es
precision highp float; layout(location=0) in vec2 g; ${ESPACO} ${ESPELHO} out vec3 vP, vN; out vec2 vA;
void main(){ float e = ETA*.52; vec3 p = hopf(g.x, g.y, e), o = hopf(g.x, g.y, e + .01); vec3 N = normalize(o - p); vP = CAM*vira(p); vN = CAM*(uLado < 0. ? N*vec3(1., -1., 1.) : N); vA = g - uFluxo*vec2(1., -1.); gl_Position = tela(vP); }`;

export const PRATO_V = `#version 300 es
precision highp float; layout(location=0) in vec3 g; layout(location=1) in vec2 m; uniform float uExpansion; ${ESPACO} out vec3 vP, vN, vG;
void main(){ float c = cos(g.z), s = sin(g.z), e = mix(.82, 1., uExpansion); vec3 w = vec3(g.x*c*e, PY + g.y, g.x*s*e); vP = CAM*w; vN = CAM*vec3(m.x*c, m.y, m.x*s); vG = vec3(g.x, g.y, g.z); gl_Position = tela(vP); }`;

const LUZ_COMUM = (luz: string, pbr: string, filme: string) => `uniform float uLightIntensity, uEscuro, uInteraction; uniform vec3 uSpherePosition; uniform sampler2D uI; ${luz} ${pbr} ${filme}
/* a esfera, achada por interseção de raio: aparece refletida em cada fita e no prato */
vec4 esfera(vec3 P, vec3 R){ vec3 d = P - uSpherePosition; float b = dot(d, R), k = b*b - dot(d, d) + 1.; if (k < 0. || b > 0.) return vec4(0.); vec3 h = d + R*(-b - sqrt(k)); float f = .05 + .95*pow(1. - max(dot(-R, h), 0.), 5.); return vec4(textureLod(uI, h.xy*.4528 + .5, 1.2).rgb*1.25 + sala(reflect(R, h), .2)*f*.6 + caixas(reflect(R, h), .1)*.03, smoothstep(0., .05, k)); }
vec3 mundo(vec3 P, vec3 R, float r){ vec3 c = sala(R, r); c *= mix(.30, 1., smoothstep(.12, .75, c.g/max(uAmb, .01)))*mix(.86, 1., uEscuro); c += caixas(R, r*.7)*.62; vec4 e = esfera(P, R); return mix(c, e.rgb, e.a); }
const vec3 VM = vec3(.95, .030, .012); vec3 cam(vec3 P){ return normalize(vec3(0., 0., ${n(DIST)}) - P); }`;

export const fitaF = (luz: string, pbr: string, filme: string) => `#version 300 es
precision highp float; in vec3 vP, vN, vS; in vec4 vK; out vec4 o; uniform float uLado, uExpansion; ${LUZ_COMUM(luz, pbr, filme)}
const mat3 INV = mat3(1., 0., 0., 0., ${n(Math.cos(INCLINA))}, ${n(-Math.sin(INCLINA))}, 0., ${n(Math.sin(INCLINA))}, ${n(Math.cos(INCLINA))});
void main(){
  if (uExpansion*1.12 - vK.w < 0.) discard;
  if (uLado < 0.) { vec3 a = INV*vP, c = INV*vec3(0., 0., ${n(DIST)}); vec3 x = c + (a - c)*((${n(PRATO_Y)} - c.y)/(a.y - c.y)); if (length(x.xz) > ${n(PRATO.espelho)}) discard; }
  vec3 V = cam(vP), n = normalize(vN), S0 = normalize(vS); if (dot(n, V) < 0.) n = -n; float nv = max(dot(n, V), 0.), fora = dot(n, S0), dentro = step(dot(S0, V), 0.); vec3 R = reflect(-V, n);
  // três acabamentos, os mesmos da marca: prata polida, cromo negro e esmalte vermelho
  vec3 f0 = mix(vec3(.88, .885, .91), vec3(.105, .107, .118), vK.y); f0 = mix(f0, vec3(.050), vK.z); float rug = mix(.13, .20, vK.y); vec3 F = f0 + (1. - f0)*pow(1. - nv, 5.);
  vec3 c = mundo(vP, R, rug)*F; c *= mix(.45, 1., smoothstep(-.35, .55, dot(n, vec3(-.35, .86, .36)))); c += (brilho(n, V, L1, rug, f0)*9. + brilho(n, V, L2, rug, f0)*7. + brilho(n, V, L3, rug, f0)*4.)*F; c += vK.z*vec3(.74, .010, .005)*(.42 + .75*max(dot(n, L1), 0.));
  // sombra de contato: escurece onde a fita passa por baixo da outra, no lado de dentro e embaixo do anel
  float ao = mix(1., .62, vK.y); ao *= mix(1., .42, dentro)*mix(.45, 1., smoothstep(-1., .5, S0.y)); c *= ao;
  // a luz do núcleo acende as fitas por dentro e vaza pelas beiras
  float nuc = (dentro*.85 + pow(max(0., -fora), 1.)*.5)*mix(.55, 1., vK.y); c += VM*nuc*(.35 + uLightIntensity*1.1)*mix(1., .7, vK.y)*(uLado < 0. ? .8 : 1.);
  float corre = vK.w - uInteraction*1.3; c += (vec3(1.) + VM)*exp(-corre*corre*220.)*step(.001, uInteraction)*.9*(1. - .5*vK.y); // o toque manda um brilho por cada fita
  o = vec4(filme(c), 1.); }`;

export const nucleoF = (luz: string, pbr: string, filme: string) => `#version 300 es
precision highp float; in vec3 vP, vN; in vec2 vA; out vec4 o; uniform float uLado, uExpansion; ${LUZ_COMUM(luz, pbr, filme)}
const mat3 INV = mat3(1., 0., 0., 0., ${n(Math.cos(INCLINA))}, ${n(-Math.sin(INCLINA))}, 0., ${n(Math.sin(INCLINA))}, ${n(Math.cos(INCLINA))});
void main(){
  if (uLado < 0.) { vec3 a = INV*vP, c = INV*vec3(0., 0., ${n(DIST)}); vec3 x = c + (a - c)*((${n(PRATO_Y)} - c.y)/(a.y - c.y)); if (length(x.xz) > ${n(PRATO.espelho)}) discard; }
  vec3 V = cam(vP), n = normalize(vN); float nv = max(dot(n, V), 0.), F = .04 + .96*pow(1. - nv, 5.); vec3 c = sala(reflect(-V, n), .1)*F*.35 + vec3(.004, .002, .002);
  // brasa contínua, que respira devagar em volta do anel
  c += VM*(.40 + uLightIntensity*1.05)*(.80 + .20*sin(vA.x*2. + vA.y*3.))*smoothstep(.1, .8, uExpansion)*(.30 + .70*nv) + vec3(1., .32, .12)*pow(nv, 3.)*uLightIntensity*.35;
  o = vec4(filme(c), 1.); }`;

export const pratoF = (luz: string, pbr: string, filme: string) => `#version 300 es
precision highp float; in vec3 vP, vN, vG; out vec4 o; uniform float uExpansion; ${LUZ_COMUM(luz, pbr, filme)}
float risco(float x, float larg, float fw){ return 1. - smoothstep(larg, larg + fw*1.4, abs(x)); }
void main(){
  vec3 V = cam(vP), n = normalize(vN); float r = vG.x, a = vG.z, y = vG.y; vec3 giro = normalize(vec3(-sin(a), 0., cos(a))); float al = 1.; vec3 c;
  // luz do anel derramada no prato
  float anel = exp(-pow((r - ${n(ANEL_R)})/.17, 2.)); vec3 fogo = VM*(anel*.55 + exp(-pow((r - ${n(ANEL_R)})/.40, 2.))*.16)*(.06 + uLightIntensity*.20)*uExpansion;
  float topo = step(.98, vN.y/${n(Math.cos(INCLINA))} );
  if (r < ${n(PRATO.espelho)} && y > -.001 && y < .001) {
    // espelho de laca: o anel refletido já está desenhado por baixo; aqui entram a laca, a esfera e o contato
    float nv = max(dot(n, V), 0.), F = .055 + .945*pow(1. - nv, 5.); vec3 R = reflect(-V, n); vec4 e = esfera(vP, R); c = mix(sala(R, .05), e.rgb*1.15, e.a)*F*mix(1.6, 2.3, e.a) + vec3(.0035, .0032, .004) + fogo*.55; al = .70; c *= mix(1., .55, exp(-pow((r - ${n(ANEL_R)})/.07, 2.)));
    float aro = risco(r - .955, .0014, fwidth(r)); c = mix(c, vec3(.34, .35, .38), aro*.8); al = max(al, aro);
  } else {
    float fa = fwidth(a), fr = fwidth(r); vec3 f0 = vec3(.62, .625, .65); float rug = .16, sombra = 1.;
    if (r > ${n(PRATO.friso + 0.002)} && r < ${n(PRATO.escala)}) {
      // escala gravada: 180 riscos finos, os de quinze em quinze maiores
      f0 = vec3(.050, .051, .058); rug = .30; n = normalize(n + giro*.05*sin(r*900.)); float k = a*180./6.2831853, i = floor(k + .5), d = (k - i)/180.*6.2831853*r, maior = step(mod(i, 15.), .5), quarto = 0., ini = mix(1.106, 1.074, maior);
      float t = risco(d, mix(.0010, .0021, maior), fa*r)*smoothstep(ini - fr, ini + fr, r)*smoothstep(1.138 + fr, 1.138 - fr, r); vec3 cor = mix(mix(vec3(.20), vec3(.62), maior), VM*1.5*(.6 + uLightIntensity), quarto);
      c = (sala(reflect(-V, n), rug) + caixas(reflect(-V, n), .2)*.4)*f0 + brilho(n, V, L1, rug, f0)*6. + fogo*.10; c = mix(c, cor*(.55 + .45*max(dot(n, L1), 0.)), t);
    } else if (r > ${n(PRATO.escala)} && r < ${n(PRATO.filete)} && y < -.009) { c = VM*(.30 + uLightIntensity*.75)*(.75 + .25*sin(a*2. + 1.)); }
    else {
      if (y < -.066) { n = normalize(n + giro*.55*sin(a*260.)*smoothstep(.006, .0015, fa)); f0 = vec3(.30, .305, .32); rug = .22; } // serrilha na lateral
      if (y < -.045 && y > -.058) { f0 = vec3(.02); sombra = .35; }
      vec3 R = reflect(-V, n); vec3 F = f0 + (1. - f0)*pow(1. - max(dot(n, V), 0.), 5.); c = (sala(R, rug) + caixas(R, .1)*.6)*F + (brilho(n, V, L1, rug, f0)*7. + brilho(n, V, L2, rug, f0)*8.)*F; c *= sombra*mix(.62, 1., smoothstep(-.13, -.03, y)); if (r < ${n(PRATO.friso + 0.002)}) c += fogo*.35;
    }
  }
  o = vec4(filme(c), 1.)*al; }`;

/** Põe a base na tela, com a sombra macia dela no chão (a própria silhueta, muito desfocada). */
export const CAMPO_V = `#version 300 es
precision highp float; uniform vec4 uCaixa; out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(mix(uCaixa.xy, uCaixa.zw, v), 0., 1.); }`;
export const CAMPO_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uSurge, uEscuro;
void main(){ vec4 c = texture(uTex, v); vec2 b = smoothstep(vec2(0.), vec2(.05, .10), v)*smoothstep(vec2(1.), vec2(.95), v); float s = (textureLod(uTex, v + vec2(-.004, .050), 3.4).a*.45 + textureLod(uTex, v + vec2(-.010, .095), 5.2).a*.55)*mix(.50, .75, uEscuro)*smoothstep(1., .72, v.y); o = (c + vec4(0., 0., 0., s)*(1. - c.a))*uSurge*mix(b.x*b.y, 1., c.a); }`;
