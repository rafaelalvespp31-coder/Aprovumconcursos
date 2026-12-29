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
vec3 brilho(vec3 n, vec3 V, vec3 L, float rug, vec3 f0){ vec3 H = normalize(L + V); float nl = max(dot(n, L), 0.), lh = max(dot(L, H), .1); return (f0 + (1. - f0)*pow(1. - lh, 5.))*ggx(max(dot(n, H), 0.), rug)*nl*.25/(lh*lh*(rug + .5)); }
const vec3 L1 = vec3(-.605, .644, .468), L2 = vec3(.955, .125, .270), L3 = vec3(.122, .835, -.530);`;
/** Os corpos mais acesos da rede são lâmpadas de verdade: posição no globo e força. */
const FOCOS = `uniform vec4 uFoco[${NFOCOS}];`;
const CAMERA = `uniform mat3 uGiro; uniform vec2 uTela; uniform vec3 uE; const float D = ${DIST.toFixed(2)};
vec4 projeta(vec3 w){ float k = D/(D - w.z)*.985; vec2 px = uE.xy + vec2(w.x, -w.y)*k*uE.z; return vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), -w.z*.28, 1.); }`;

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
  float foco = abs(q.z - .10), tam = uE.z*(.0032 + .0055*f*f + .011*foco*foco), real = max(tam*2., 2.4); gl_Position = projeta(q); gl_PointSize = real;
  vec3 c = vec3(.50, .42, .40)*max(0., .35 + .65*dot(normalize(q), vec3(-.605, .644, .468))); for (int k = 0; k < ${NFOCOS}; k++) { vec3 d = q - uFoco[k].xyz; c += vec3(1.5, .26, .10)*uFoco[k].w/(1. + dot(d, d)*60.); }
  vC = vec4(c*pow(tam*2./real, 2.)*(.10 + .55*f*f)/(1. + foco*foco*9.)*smoothstep(-.9, .1, q.z), 1.); }`;
export const POEIRA_F = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main(){ vec2 d = gl_PointCoord*2. - 1.; float k = max(0., 1. - dot(d, d)); o = vec4(vC.rgb*k*k, 0.); }`;

/**
 * Micropontos gravados a laser na parede do cristal, numa espiral de Fibonacci: quase somem no meio e aparecem para a borda. Uma faixa de luz
 * larga passa por eles bem devagar; o dedo e as ondas do toque acendem os que estão perto.
 */
export const MALHA_V = `#version 300 es
precision highp float; ${CAMERA} uniform float uT, uN, uNv; uniform mat3 uRede; uniform vec3 uDedo; uniform vec4 uOnda[3]; out vec4 vC;
void main(){ float i = float(gl_VertexID) + .5, y = 1. - 2.*i/uN, a = i*2.39996323, h = sqrt(1. - y*y); vec3 q = uRede*vec3(h*cos(a), y, h*sin(a)); float r2 = dot(q.xy, q.xy), frente = smoothstep(-.25, .25, q.z);
  float faixa = pow(.5 + .5*sin(dot(q, vec3(.5, 1.7, .3)) - uT*.32), 6.), dedo = length(uDedo)*exp(-dot(q - uDedo, q - uDedo)*9.)*step(.1, length(uDedo)), on = 0.;
  for (int k = 0; k < 3; k++) { vec4 w = uOnda[k]; if (w.w < .002) continue; vec3 c = vec3(w.xy, sqrt(max(0., 1. - dot(w.xy, w.xy)))); float f = acos(clamp(dot(q, c), -1., 1.)) - w.z*2.2; on += w.w*exp(-f*f*40.)*exp(-w.z*1.1); }
  float meio = smoothstep(.10, .85, r2), luz = (.055 + .34*meio*meio + .22*faixa)*mix(.30, 1., frente) + dedo*1.5 + on*1.5 + uNv*.35*faixa, tam = uE.z*(.0052 + .0030*faixa + .0050*min(1., dedo + on)), real = max(tam*2., 2.2);
  gl_Position = projeta(q*.952); gl_PointSize = real; vC = vec4(mix(vec3(.86, .84, .86), vec3(1.6, .46, .26), clamp(dedo + on + faixa*.35, 0., 1.))*luz*pow(tam*2./real, 2.)*smoothstep(1., .93, r2), 1.); }`;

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
precision highp float; in vec2 p; out vec4 o; uniform float uBri, uNivel; uniform vec3 uE; uniform sampler2D uI, uVol, uGlow; ${PELE} ${LUZ} ${FILME}
vec2 uv(vec2 q){ return q*${(0.5 / QUADRO).toFixed(5)} + .5; }
vec3 dentro(vec2 q, float l){ return textureLod(uI, uv(q*min(1., .985/max(length(q), .01))), l).rgb; }
float gr(vec2 x){ return fract(52.9829189*fract(dot(x, vec2(.06711056, .00583715)))); }
void main(){ vec2 q = pele(p); float r = length(q), px = 1./uE.z, al = smoothstep(1. + px*.6, 1. - px*.9, r); vec4 s = vec4(0.);
  if (al < 1.) {
    // o que transborda do globo para fora
    vec3 h = texture(uGlow, clamp(uv(q), .0, 1.)).rgb*smoothstep(1.05, 1., r); s += vec4(min(h*.5, .25), 0.)*(1. - s.a); }
  if (al > 0.) {
    vec2 b = q*min(1., .9995/max(r, .01)); float z = sqrt(1. - dot(b, b)), cr; vec3 n0 = vec3(b, z), n = ondas(n0, cr), V = vec3(0., 0., 1.); float f = .04 + .96*pow(1. - max(n.z, 0.), 5.), k = smoothstep(.45, 1., r); k *= k;
    vec2 t = b - (n.xy - n0.xy)*.55; vec3 c = vec3(dentro(t*(1. - .030*k), uNivel*.8).r, dentro(t*(1. - .037*k), uNivel*.8).g, dentro(t*(1. - .045*k), uNivel*.8).b);
    c += dentro(-b*.78, uNivel + 1.5)*(.03 + .42*pow(1. - z, 1.6))*smoothstep(1., .86, r); // a segunda imagem
    c += texture(uVol, uv(b)).rgb + texture(uGlow, uv(b)).rgb*.30;
    // a casca tem espessura: por dentro, outra superfície devolve a luz um pouco menor e mais fraca
    vec3 i = normalize(vec3(b*.90, sqrt(max(0., 1. - dot(b, b)*.81)))); c += caixas(reflect(-V, i), .035)*vec3(.0060, .0050, .0048)*smoothstep(1., .9, r);
    vec3 v2 = normalize(vec3(-n.xy*.82, .42 + n.z*.5)); c += caixas(v2, .06)*vec3(.016, .012, .0125)*(1. - f)*smoothstep(1., .55, r);
    float aro = smoothstep(.905, .955, r)*smoothstep(1., .965, r); c *= 1. - .35*aro; c += sala(vec3(-b.x, b.y*.6, -.7), .35)*aro*.055;
    // filme fino sobre o cristal: a cor muda com o ângulo, só perto da borda
    float fx = .5 + .5*cos(6.2832*(1.7*z + .16*b.y + .12*b.x) + .6); vec3 filmeF = mix(mix(vec3(.50, .54, .86), vec3(.92, .86, .90), smoothstep(0., .55, fx)), vec3(1., .56, .42), smoothstep(.55, 1., fx)); float beira = smoothstep(.80, .975, r)*smoothstep(1., .985, r), claro = .35 + .65*max(dot(normalize(b + 1e-4), vec2(-.62, .78)), 0.); c += filmeF*beira*claro*.105*(.45 + uAmb);
    // a parede tem uma face de dentro: um fio de luz fino e nítido marca onde ela começa
    float fio = exp(-pow((r - .925)*uE.z/max(1.1, uE.z*.0034), 2.)), la = dot(normalize(b + 1e-4), vec2(-.55, .83)), lb = dot(normalize(b + 1e-4), vec2(.80, -.60)); c += fio*(vec3(.62, .60, .62)*pow(max(la, 0.), 5.) + vec3(.55, .13, .08)*pow(max(lb, 0.), 6.))*(.35 + .65*uAmb);
    vec3 R = reflect(-V, n); c = c*(1. - f) + (sala(perto(R, b.y), .10 + .45*smoothstep(-.3, -.9, b.y))*mix(1.15, .10, smoothstep(-.15, .7, R.z)) + caixas(R, .006))*f; c += vec3(1., .05, .02)*uBri*.03*pow(1. - z, 4.) + vec3(1., .97, .95)*max(cr, 0.)*.055*(.3 + .7*z); c *= 1. - .10*max(-cr, 0.);
    s = mix(s, vec4(filme(c), 1.), al); }
  o = s + (gr(gl_FragCoord.xy) - .5)/255.*s.a; }`;

/** O chão: nenhum objeto, só a sombra macia da esfera e, dentro dela, a luz que o cristal junta (cáustica). */
export const CHAO_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uForca, uEscuro, uAltura, uBri, uT;
float gr(vec2 x){ return fract(52.9829189*fract(dot(x, vec2(.06711056, .00583715)))); }
void main(){ vec2 q = vec2(p.x, (-p.y - 1.20)/.215); float l = length(q*vec2(1./.92, 1.)), perto = exp(-l*l*(3.4 - uAltura*9.)), longe = exp(-l*l*.62); float som = perto*.50 + longe*.20;
  // a luz vem do alto à esquerda: o foco cai um pouco para a direita
  vec2 c = q - vec2(.13 + .01*sin(uT*.3), .06); float rc = length(c*vec2(1.05, 1.25)), miolo = exp(-rc*rc*15.), halo = exp(-rc*rc*3.6), risco = exp(-pow((c.y - .10 - c.x*c.x*.9)*7., 2.))*exp(-c.x*c.x*9.);
  float ca = clamp(miolo*.60 + halo*.30 + risco*.28, 0., 1.)*(.80 + .25*uBri); vec3 cor = mix(vec3(.80, .07, .03), vec3(1., .74, .62), clamp(miolo*.85 + risco*.5, 0., 1.));
  float a = som*mix(.95, 1.5, uEscuro), k = ca*mix(.66, .50, uEscuro); o = vec4(cor*k, clamp(a*(1. - k) + k*mix(1., .55, uEscuro), 0., 1.))*uForca; o += (gr(gl_FragCoord.xy) - .5)/255.*o.a; }`;

export const REDE_V = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec4 k; ${CAMERA} uniform float uT, uEsc; uniform mat3 uRede; ${FOCOS} out vec3 vN, vP, vL; out vec4 vK; out vec2 vF, vCal;
void main(){
  // fio mais fino que um pixel é desenhado com um pixel e fica proporcionalmente mais transparente: sem isso ele cintila quando gira
  float r = k.w, px = uE.z*uEsc, rr = max(r, .56/px); vec3 q = a + n*(rr - r); vF = vec2(r/rr, smoothstep(70., 210., uE.z));
  // a rede cresce e respira, mas as raízes continuam presas ao cristal
  float preso = smoothstep(.56, ${PAREDE.toFixed(3)}, length(a)); q += .006*(1. - preso)*sin(a.yzx*7. + uT*vec3(.35, .45, .3)); vL = a; vec3 w = uRede*q*mix(uEsc, 1.2, preso); float l = dot(w.xy, w.xy); w.xy *= 1.16 - .17*l; // o vidro amplia o centro
  vN = uRede*n; vP = w; vK = k; gl_Position = projeta(w);
  // os corpos mais acesos iluminam os fios em volta (por vértice: a malha é fina e isso alivia o celular)
  vec2 cal = vec2(0.); for (int i = 0; i < ${NFOCOS}; i++) { vec3 d = uFoco[i].xyz - w; float q2 = dot(d, d); cal += uFoco[i].w*vec2(max(0., dot(vN, d*inversesqrt(q2 + 1e-5))*.55 + .45)/(1. + q2*70.), step(q2, .0052)); } vCal = cal; }`;
/**
 * Tecido vivo: úmido, claro onde é grosso, translúcido e vermelho onde é fino. A luz vem de dentro e é contínua: só desliza, bem devagar,
 * ao longo dos fios. Nada pisca.
 */
export const REDE_F = `#version 300 es
precision highp float; in vec3 vN, vP, vL; in vec4 vK; in vec2 vF, vCal; out vec4 o; uniform float uBri, uVar, uNv, uT, uPulso; uniform vec3 uDedo; ${LUZ} ${PBR}
float h(vec3 q){ return sin(q.x)*sin(q.y)*sin(q.z); }
void main(){
  vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(2)}) - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n; float corpo = vK.z*step(vK.z, 1.), trilho = step(2.5, vK.z), raiz = step(1.5, vK.z)*(1. - trilho);
  // relevo da membrana: dobras largas e um grão fino, que somem quando a esfera fica pequena
  float fino = smoothstep(.0052, .0007, vK.w), mancha = 0.;
  if (fino < .75 && vF.y > .02) { vec3 q = vL*88. + 1.4*vec3(h(vL.yzx*41.), h(vL.zxy*37.), h(vL*43.)); n += vF.y*(1. - .82*fino)*.20*vec3(h(q), h(q.yzx + 2.), h(q.zxy + 4.));
    if (corpo > .5) { n += vF.y*.16*vec3(h(q*2.9), h(q.yzx*2.9 + 1.), h(q.zxy*2.9 + 3.)); mancha = smoothstep(.25, .75, h(vL*61. + 1.3)*2.2); } n = normalize(n); }
  float nv_ = max(dot(n, V), 0.), borda = pow(1. - nv_, 2.4), luz = dot(n, normalize(vec3(-.6, .65, .5))), dif = pow(max(luz*.60 + .40, 0.), 1.7), fundo = smoothstep(-.95, .70, vP.z), tom = fract(vK.y*7.31);
  // cada nervo tem o seu tom, do marfim rosado ao vinho; vasinhos escuros marcam os corpos
  vec3 tec = mix(mix(vec3(.60, .30, .25), vec3(.33, .026, .022), smoothstep(.05, .60, tom)), vec3(.24, .008, .007), fino*.85); tec = mix(tec, vec3(.30, .035, .028), raiz*.6); tec *= 1. - .38*vF.y*mancha;
  vec3 c = tec*(pow(dif, 1.25)*1.0 + .012); c += vec3(.62, .055, .026)*borda*(.26 + .40*fino); // luz que atravessa a beira
  // PBR: película úmida sobre o tecido, com as caixas de luz e a sala refletidas
  float rug = mix(.30, .52, fino); vec3 f0 = vec3(.034); c += (brilho(n, V, L1, rug, f0)*17. + brilho(n, V, L2, rug, f0)*8. + brilho(n, V, L3, rug, f0)*7.)*(1. - .65*fino); c += sala(reflect(-V, n), rug)*(.034 + .30*pow(1. - nv_, 5.))*(1. - .5*fino);
  c += vec3(.85, .13, .05)*pow(max(-luz, 0.), 1.5)*.16; // rebote do interior
  // dentro do corpo: citoplasma quente e o núcleo, um disco mais denso com o nucléolo no meio
  float nuc = smoothstep(.86, .93, nv_), nucl = smoothstep(.985, .993, nv_); c += corpo*(vec3(1.15, .20, .065)*(.22 + uBri*.62)*pow(nv_, 1.9) - vec3(.30, .16, .10)*nuc*.40 + vec3(1.6, .86, .55)*nucl*.75);
  // condutor: metal polido, prata ou cobre rosado, com o sinal andando por dentro em trechos curtos e lentos
  if (trilho > .5) { vec3 m0 = mix(vec3(.62, .30, .21), vec3(.46, .45, .48), step(.62, tom)); float claro = .5 + .5*luz; c = m0*(.030 + .20*claro*claro + .22*pow(claro, 9.)); // fio fino demais para espelhar a sala: a luz corre por ele inteiro
    float anda = fract(vK.x*1.35 - uPulso*.55 + vK.y), sinal = smoothstep(0., .20, anda)*smoothstep(.30, .20, anda); c += (mix(vec3(1.05, .070, .020), vec3(2.0, .72, .38), sinal*sinal*sinal)*sinal*(.55 + 1.1*uBri + uNv) + vec3(.55, .040, .014)*(.10 + .22*uBri))*(.40 + .60*nv_); }
  // luz emissiva: os corpos mais acesos brilham por dentro e iluminam os fios em volta deles
  c += tec*vec3(3.6, .95, .42)*vCal.x + corpo*vCal.y*(vec3(1.5, .30, .10)*nv_*nv_ + vec3(2.6, .95, .42)*pow(nv_, 9.));
  // a luz interna: constante, com uma variação larga e lenta que desliza pelo fio
  float onda = .5 + .5*sin(vK.x*7.5 - uPulso*2.2 + vK.y*6.2832), vivo = .80 + mix(.12, .26, uVar)*(onda - .5) + uVar*.22 + uNv*.45; c += vec3(.95, .15, .055)*uBri*vivo*(.085 + .13*fino*(1. - raiz*.4))*(.45 + .55*nv_);
  // fibra óptica: um trecho de luz mais forte viaja devagar por dentro de cada fio, sem apagar o resto
  float via = pow(.5 + .5*sin(vK.x*4.2 - uPulso*1.5 + tom*6.2832), 7.); c += mix(vec3(1.25, .20, .075), vec3(1.35, .62, .40), via)*via*(1. - corpo)*(1. - trilho)*pow(nv_, 1.6)*(.34 + .62*uBri + .7*uNv);
  // perto do dedo, a rede esquenta
  float perto = exp(-dot(vP - uDedo*.8, vP - uDedo*.8)*6.)*step(.1, length(uDedo)); c += vec3(1.15, .33, .14)*perto*length(uDedo)*(.30 + .55*nv_);
  // onde a raiz encosta, o vidro da borda devolve um pouco de luz clara
  c += raiz*vec3(.55, .30, .27)*smoothstep(.80, .98, length(vP.xy))*.30;
  c = mix(vec3(.0085, .0011, .0011), c, mix(.03, 1.08, pow(fundo, 1.9)));
  // na frente da marca, os fios ficam quase transparentes: ela sempre se lê
  float al = (1. - .90*smoothstep(-.05, .25, vP.z)*smoothstep(.62, .34, length(vP.xy*vec2(1., 1.35))))*mix(vF.x, 1., .12)*(1. - raiz*.18*step(.4, vP.z)); o = vec4(c*al, al); }`;

export const MARCA_V = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec3 n; ${CAMERA} uniform float uMarca, uAlto; out vec3 vN, vP; flat out float vT;
void main(){ vec3 w = uGiro*vec3(a.xy*uMarca, uAlto + a.z*uMarca); vN = uGiro*n; vP = w; vT = a.w; gl_Position = projeta(w); }`;
/** Metal escovado e esmalte vermelho: refletem a sala, as caixas de luz e o calor dos nervos em volta. */
export const MARCA_F = `#version 300 es
precision highp float; in vec3 vN, vP; flat in float vT; out vec4 o; uniform float uBri; ${LUZ} ${PBR} ${FOCOS}
void main(){ vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(2)}) - vP), n = normalize(vN), Rv = reflect(-V, normalize(n + vec3(vP.x*.20, vP.y*.34, 0.))); float nv = max(dot(n, V), 0.), metal = step(vT, .5), h = vP.y*2.1 + vP.x*.55 + Rv.x*.35;
  vec3 cor = mix(vec3(.80, .010, .005), vec3(.80, .81, .84), metal), f0 = mix(vec3(.045), cor, metal), F = f0 + (1. - f0)*pow(1. - nv, 5.); float rug = mix(.20, .26, metal);
  vec3 c = metal*F*(mix(vec3(.09), vec3(.62, .63, .66), smoothstep(-.42, .50, h)) + vec3(.40)*exp(-pow((h - .10)*9., 2.))) + (1. - metal)*cor*(.62 + .30*max(dot(n, L1), 0.));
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
