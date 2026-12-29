import { DIST } from "../cristal";

/**
 * O campo embaixo da esfera é a projeção de um objeto de quatro dimensões. Cada ponto da folha é um número complexo z e a superfície é o
 * gráfico de uma função dele, w = f(z): dois eixos para z, dois para w. Isso só cabe em 4D. A cada quadro a folha gira nos planos que
 * envolvem o quarto eixo (xw, zw e yw) e é projetada em perspectiva para 3D: por isso ela se dobra, atravessa a si mesma e volta ao
 * lugar sem nunca se rasgar, em vez de só girar.
 */
/** Quanto a câmera olha de cima para o campo, e a altura dele embaixo da esfera (em raios). */
export const INCLINA = 0.36, ALTURA = -1.34;

const RUIDO = `
vec4 perm(vec4 x){ return mod(((x*34.) + 1.)*x, 289.); } float perm(float x){ return floor(mod(((x*34.) + 1.)*x, 289.)); }
vec4 inv(vec4 r){ return 1.79284291400159 - .85373472095314*r; } float inv(float r){ return 1.79284291400159 - .85373472095314*r; }
vec4 grad4(float j, vec4 ip){ vec4 p, s; p.xyz = floor(fract(vec3(j)*ip.xyz)*7.)*ip.z - 1.; p.w = 1.5 - dot(abs(p.xyz), vec3(1.)); s = vec4(lessThan(p, vec4(0.))); p.xyz += (s.xyz*2. - 1.)*s.www; return p; }
/* ruído simplex de quatro dimensões: o tempo é um eixo a mais, então a forma muda sem deslizar */
float simplex(vec4 v){ const vec2 C = vec2(.138196601125010504, .309016994374947451); vec4 i = floor(v + dot(v, C.yyyy)), x0 = v - i + dot(i, C.xxxx), i0; vec3 isX = step(x0.yzw, x0.xxx), isYZ = step(x0.zww, x0.yyz);
  i0.x = isX.x + isX.y + isX.z; i0.yzw = 1. - isX; i0.y += isYZ.x + isYZ.y; i0.zw += 1. - isYZ.xy; i0.z += isYZ.z; i0.w += 1. - isYZ.z; vec4 i3 = clamp(i0, 0., 1.), i2 = clamp(i0 - 1., 0., 1.), i1 = clamp(i0 - 2., 0., 1.);
  vec4 x1 = x0 - i1 + C.xxxx, x2 = x0 - i2 + 2.*C.xxxx, x3 = x0 - i3 + 3.*C.xxxx, x4 = x0 - 1. + 4.*C.xxxx; i = mod(i, 289.); float j0 = perm(perm(perm(perm(i.w) + i.z) + i.y) + i.x);
  vec4 j1 = perm(perm(perm(perm(i.w + vec4(i1.w, i2.w, i3.w, 1.)) + i.z + vec4(i1.z, i2.z, i3.z, 1.)) + i.y + vec4(i1.y, i2.y, i3.y, 1.)) + i.x + vec4(i1.x, i2.x, i3.x, 1.)), ip = vec4(1./294., 1./49., 1./7., 0.);
  vec4 p0 = grad4(j0, ip), p1 = grad4(j1.x, ip), p2 = grad4(j1.y, ip), p3 = grad4(j1.z, ip), p4 = grad4(j1.w, ip), norm = inv(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3))); p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w; p4 *= inv(dot(p4, p4));
  vec3 m0 = max(.6 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.); vec2 m1 = max(.6 - vec2(dot(x3, x3), dot(x4, x4)), 0.); m0 *= m0; m1 *= m1; return 49.*(dot(m0*m0, vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2))) + dot(m1*m1, vec2(dot(p3, x3), dot(p4, x4)))); }`;

export const FOLHA_V = `#version 300 es
precision highp float; layout(location=0) in vec2 g; uniform float uTime, uActivation, uExpansion, uDistortion; uniform vec3 uDimension; uniform vec2 uTela; uniform vec3 uE; out vec3 vP, vN; out vec3 vF; invariant gl_Position; ${RUIDO}
vec2 gira(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
/* o ponto em 4D: (x, z) é o plano da folha; (y, w) é o valor da função */
vec4 folha(vec2 z){ float corte = float(gl_InstanceID), fz = corte*1.25; 
  float r = length(z), solta = smoothstep(.10, 1.05, r); vec2 z2 = vec2(z.x*z.x - z.y*z.y, 2.*z.x*z.y), z3 = vec2(z2.x*z.x - z2.y*z.y, z2.x*z.y + z2.y*z.x);
  vec2 f = gira((z2*.40 - z3*.17)*solta, fz)*(1. + corte*.12); f += uDistortion*solta*vec2(simplex(vec4(z*.95, uTime*.055, 2. + corte*.55)), simplex(vec4(z*.95 + 5., uTime*.055, 9. + corte*.55)))*.34;
  float onda = r - uActivation*2.9; f += vec2(.24, .15)*exp(-onda*onda*9.)*exp(-uActivation*1.6)*step(.001, uActivation)*solta;
  return vec4(z.x, f.x - corte*.17, z.y, f.y + corte*.10); }
vec3 projeta4(vec2 z, out float q){ vec4 p = folha(z*uExpansion); p.xw = gira(p.xw, uDimension.x); p.zw = gira(p.zw, uDimension.y); p.yw = gira(p.yw, uDimension.z); q = p.w; float k = 5./(5. - p.w); vec3 o = p.xyz*k; o *= vec3(1.04, .58, .80); return o; }
void main(){
  float a = g.y, bor = 1.46*(1. - .13*float(gl_InstanceID)) + .20*sin(a*2. + .6 + float(gl_InstanceID)*2.1) + .09*sin(a*3. - 1.1), q, q1, q2; vec2 z = g.x*bor*vec2(cos(a), sin(a)); const float e = .012;
  vec3 p = projeta4(z, q), px = projeta4(z + vec2(e, 0.), q1), pz = projeta4(z + vec2(0., e), q2), n = normalize(cross(pz - p, px - p));
  const float c = ${Math.cos(INCLINA).toFixed(5)}, s = ${Math.sin(INCLINA).toFixed(5)}; mat3 M = mat3(1., 0., 0., 0., c, s, 0., -s, c); vP = M*p + vec3(0., ${ALTURA.toFixed(2)}, 0.); vN = M*n; vF = vec3(q, g.x, length(z));
  float k = ${DIST.toFixed(1)}/(${DIST.toFixed(1)} - vP.z); vec2 t = uE.xy + vec2(vP.x, -vP.y)*k*uE.z; gl_Position = vec4(t/uTela*vec2(2., -2.) + vec2(-1., 1.), -vP.z*.18, 1.); }`;

/** Só profundidade: descobre a camada da frente. */
export const FOLHA_Z = `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(0.); }`;

/** Recebe de cristal.ts a sala, as caixas de luz e a curva de filme. */
export const folhaF = (luz: string, filme: string) => `#version 300 es
precision highp float; in vec3 vP, vN, vF; out vec4 o; uniform float uLightIntensity, uActivation, uMenuState, uFrente, uEscuro; uniform vec3 uSpherePosition; uniform sampler2D uI; ${luz} ${filme}
void main(){
  vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(1)}) - vP), n = normalize(vN); float lado = 1.; if (dot(n, V) < 0.) { n = -n; lado = -1.; } float nv = max(dot(n, V), 0.), F = .15 + .85*pow(1. - nv, 4.); vec3 R = reflect(-V, n);
  // o cristal: quanto mais de lado, mais vidro a luz atravessa e mais grafite ele fica
  float caminho = 1./max(nv, .12), a = 1. - exp(-mix(.34, .26, uEscuro)*caminho); vec3 corpo = mix(vec3(.27, .28, .32), vec3(.010, .011, .014), smoothstep(.27, .70, a));
  corpo = mix(corpo, vec3(.020, .021, .026), uEscuro*.65); a = clamp(a*1.12 + .05, 0., .93);
  // reflexo: a sala, as caixas de luz e a própria esfera, achada por interseção de raio
  vec3 refl = sala(R, .16)*mix(1., .75, uEscuro); if (uFrente > .9) refl += caixas(R, .05)*.55; vec3 d = vP - uSpherePosition; float b = dot(d, R), disc = b*b - dot(d, d) + 1.;
  if (uFrente > .9 && disc > 0. && b < 0.) { vec3 h = d + R*(-b - sqrt(disc)); vec3 e = textureLod(uI, h.xy*vec2(.96)*.47170 + .5, 1.5).rgb*1.5 + vec3(.02, .003, .002); refl = mix(refl, e, smoothstep(0., .10, disc)); F = max(F, .34); }
  vec3 c = corpo*a*(.55 + .45*max(dot(n, vec3(-.53, .75, .40)), 0.)); c += refl*F*1.15; a = max(a, min(F*1.3, 1.));
  // luz que a esfera derrama e que corre por dentro da folha
  float perto = exp(-dot(d, d)*.42); vec3 vm = vec3(.86, .020, .010); c += vm*perto*(.10 + .30*uLightIntensity)*pow(1. - nv, 1.6)*mix(.8, 1.5, uEscuro);
  // a quarta coordenada, à vista: linhas finas de mesmo w; a vermelha é onde o objeto corta o nosso espaço (w = 0)
  float w = vF.x, fw = max(fwidth(w), 1e-4), some = smoothstep(.040, .010, fw), t = abs(fract(w*9. + .5) - .5)/(fw*9.), fio = (1. - smoothstep(.35, 1.25, t))*some, zero = (1. - smoothstep(.7, 1.9, abs(w)/fw))*smoothstep(.10, .03, fw);
  float brando = smoothstep(1., .72, vF.y); c = mix(c, mix(vec3(.16, .165, .18), vec3(.55, .56, .62), uEscuro), fio*.55*brando); a = max(a, fio*.50*brando);
  float corre = .55 + .45*sin(vF.z*3.1 + atan(vP.z, vP.x)*2. - uLightIntensity*2.); c = mix(c, vec3(.92, .030, .012)*(.9 + uLightIntensity*.8*corre), zero*.95); a = max(a, zero*.95); c += vm*exp(-w*w*420.)*(.05 + .12*uLightIntensity)*corre*mix(.7, 1.6, uEscuro);
  // a onda do toque leva luz
  float on = vF.z - uActivation*2.9; c += (vec3(.9) + vm)*exp(-on*on*22.)*exp(-uActivation*1.7)*step(.001, uActivation)*.55;
  // sombra de contato e a borda polida
  c *= 1. - .55*exp(-dot(d.xz, d.xz)*2.2)*step(vP.y, -.9); float bd = smoothstep(.965, .992, vF.y); c += mix(vec3(.75), vec3(.55), uEscuro)*bd*.6; a = max(a, bd*.7);
  float corta = mix(1., .42, uMenuState)*smoothstep(1.002, .985, vF.y); a *= corta; c *= corta; a = min(a, 1.); o = vec4(filme(c/max(a, .02))*a, a)*uFrente; }`;

/** Põe o campo na tela, com a sombra macia dele no chão (a própria silhueta, muito desfocada). */
export const CAMPO_V = `#version 300 es
precision highp float; uniform vec4 uCaixa; out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(mix(uCaixa.xy, uCaixa.zw, v), 0., 1.); }`;
export const CAMPO_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uSurge, uEscuro;
void main(){ vec4 c = texture(uTex, v); vec2 b = smoothstep(vec2(0.), vec2(.05, .20), v)*smoothstep(vec2(1.), vec2(.95), v); float s = (textureLod(uTex, v + vec2(-.005, .045), 4.6).a*.6 + textureLod(uTex, v + vec2(-.01, .09), 5.6).a*.4)*mix(.30, .55, uEscuro); o = (c + vec4(0., 0., 0., s)*(1. - c.a))*b.x*b.y*uSurge; }`;
