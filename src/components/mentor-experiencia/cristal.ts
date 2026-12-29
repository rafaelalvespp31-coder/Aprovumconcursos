import { LOGO_A, LOGO_ASPECT, LOGO_CHECK } from "@/components/hero/logo-3d-shapes";
import { ShapeUtils } from "./triangular";

/**
 * O corpo da esfera do Mentor: um globo de cristal fumê com uma rede nervosa viva dentro e a marca oficial no meio dela. Aqui ficam a luz,
 * a geometria da marca e os shaders; a rede é gerada em neuronios.ts e quem anima é esfera-gl.ts.
 */
export const DIST = 6.4; // distância da câmera em raios (perspectiva suave, como uma lente longa)

/** Luz de estúdio analítica: o que o vidro reflete. Caixa grande no alto à esquerda, tira à direita, contraluz e o rebote vermelho da base. */
const ESTUDIO = `
float cx(vec3 d, vec3 k, vec3 x, vec2 t, float s){ float z = dot(d, k); if (z <= .02) return 0.; vec3 y = cross(k, x); vec2 p = vec2(dot(d, x), dot(d, y))/z; vec2 q = smoothstep(t + s, t - s, abs(p)), m = p/t; return q.x*q.y*(.42 + .85*exp(-dot(m, m)*1.3)); }
vec3 estudio(vec3 d, float r){
  float s = .025 + r*1.3; vec3 c = mix(vec3(.07, .07, .08), vec3(.50, .50, .53), smoothstep(-.35, .95, d.y)); c = mix(c, vec3(.34, .34, .36), smoothstep(-.1, -.9, d.y)*.8);
  c *= mix(1., .07, smoothstep(-.1, .8, d.z)); // bandeira preta atrás da câmera: é ela que deixa o vidro preto
  c += vec3(17., 16.9, 16.6)*cx(d, normalize(vec3(-.62, .66, .48)), normalize(vec3(.62, .5, .1)), vec2(.42, .30), s);
  c += vec3(12., 12.1, 12.6)*cx(d, normalize(vec3(.92, .12, .26)), normalize(vec3(-.27, 0., .96)), vec2(.055, 1.15), s*.7);
  c += vec3(8., 8., 8.3)*cx(d, normalize(vec3(.12, .82, -.52)), vec3(1., 0., 0.), vec2(1.1, .10), s);
  c += vec3(2.1, 2.1, 2.2)*cx(d, normalize(vec3(-.95, -.18, .12)), normalize(vec3(.12, 0., .99)), vec2(.10, .75), s);
  c += vec3(.62, .018, .009)*smoothstep(.45, 1., dot(d, normalize(vec3(.05, -1., .25))));
  return c; }
vec3 filme(vec3 x){ x *= .92; return pow(clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.), vec3(1./2.2)); }`;
const CAMERA = `uniform mat3 uGiro; uniform vec2 uTela; uniform vec3 uE; const float D = ${DIST.toFixed(2)};
vec4 projeta(vec3 w){ float k = D/(D - w.z)*.985; vec2 px = uE.xy + vec2(w.x, -w.y)*k*uE.z; return vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), -w.z*.28, 1.); }`;

export const DISCO_V = `#version 300 es
precision highp float; ${CAMERA} out vec2 p;
void main(){ vec2 a = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.; p = a*1.06; vec2 px = uE.xy + vec2(p.x, -p.y)*uE.z; gl_Position = vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
/** A pele do cristal: contorno que vibra com a voz e ondas que nascem no toque. Devolve o ponto na esfera em repouso e a normal. */
const PELE = `uniform float uT, uNv; uniform vec4 uOnda[3];
vec2 pele(vec2 p){ float a = atan(p.y, p.x); return p/(1. + .0035*(sin(2.*a - uT*.8 + 1.) + .7*sin(3.*a + uT*1.1)) + uNv*.012*(sin(6.*a + uT*7.)*.5 + sin(4.*a - uT*5.2)*.6 + .5)); }
vec3 ondas(vec3 n0, out float crista){ vec3 n = n0; crista = 0.; for (int i = 0; i < 3; i++) { vec4 w = uOnda[i]; if (w.w < .002) continue; vec3 c = vec3(w.xy, sqrt(max(0., 1. - dot(w.xy, w.xy)))); float cs = clamp(dot(n0, c), -1., 1.), d = acos(cs), f = d - w.z*2.6; vec3 g = n0*cs - c; g /= max(length(g), .02);
  float h = w.w*cos(f*15.)*exp(-f*f*16.)*exp(-w.z*1.3)*smoothstep(0., .12, d); n += g*h*.22; crista += h; } return normalize(n); }`;
/** O fundo do globo: o vidro fumê visto por dentro. Na borda ele dobra a parede clara do estúdio, e é isso que mostra a espessura. */
export const FUNDO_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uBri; ${PELE} ${ESTUDIO}
void main(){ vec2 q = pele(p); float r = length(q); if (r > 1.) discard; float z = sqrt(1. - r*r); vec3 n = vec3(q, z), rf = refract(vec3(0., 0., -1.), n, 1./1.5); float cam = 2.*dot(-rf, n); vec3 s2 = n + rf*cam, sai = refract(rf, -s2, 1.5); if (dot(sai, sai) < .1) sai = reflect(rf, -s2);
  // Beer-Lambert: quanto mais vidro no caminho, mais escuro. No meio some; na borda, onde é fino, a luz atravessa
  vec3 c = estudio(normalize(sai), .10)*vec3(1., .97, .965)*exp(-cam*vec3(6.4, 6.9, 6.9))*1.25; vec2 k = q - vec2(.04, -.10); c += vec3(.016, .0007, .0006)*(1. + uBri*1.5 + uNv*3.)*exp(-dot(k, k)*2.4) + vec3(.0010, .0003, .0004);
  float al = smoothstep(1., 1. - fwidth(r)*1.6, r); o = vec4(filme(c)*al, al); }`;
/** A frente do globo: reflexo do estúdio, a reflexão invertida da parede de trás e o brilho da borda. */
export const VIDRO_F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uBri; ${PELE} ${ESTUDIO}
void main(){ vec2 q = pele(p); float r = length(q); if (r > 1.) discard; float z = sqrt(1. - r*r), cr; vec3 n0 = vec3(q, z), n = ondas(n0, cr); float f = .04 + .96*pow(1. - max(n.z, 0.), 5.); vec3 V = vec3(0., 0., 1.);
  vec3 c = estudio(reflect(-V, n), .012)*f*.95; vec3 b = normalize(vec3(-n.xy*.82, .42 + n.z*.5)); c += estudio(b, .09)*vec3(.030, .024, .025)*(1. - f)*smoothstep(1., .55, r);
  c += vec3(1., .05, .02)*uBri*.045*pow(1. - z, 4.) + vec3(1., .97, .95)*max(cr, 0.)*.10*(.3 + .7*z);
  float al = smoothstep(1., 1. - fwidth(r)*1.6, r), esc = max(-cr, 0.)*.35 + smoothstep(.93, .985, r)*smoothstep(1., .985, r)*.30; vec3 g = filme(c); o = vec4(g*al, clamp(max(g.r, max(g.g, g.b))*.8 + esc, 0., 1.)*al); }`;

export const REDE_V = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec4 k; ${CAMERA} uniform float uT, uEsc; uniform mat3 uRede; out vec3 vN, vP, vL; out vec4 vK;
void main(){ vec3 q = a + .006*sin(a.yzx*7. + uT*vec3(.7, .9, .6)); vL = a; vec3 w = uRede*q*uEsc; float l = dot(w.xy, w.xy); w.xy *= 1.16 - .17*l; // o vidro amplia o centro
  vN = uRede*n; vP = w; vK = k; gl_Position = projeta(w); }`;
/** Tecido vivo: claro por fora, translúcido e vermelho onde é fino, úmido; os impulsos são pontos de luz que correm pelo fio. */
export const REDE_F = `#version 300 es
precision highp float; in vec3 vN, vP, vL; in vec4 vK; out vec4 o; uniform float uBri, uVar, uNv, uT, uPulso; uniform vec3 uDedo; ${ESTUDIO}
float h(vec3 q){ return sin(q.x)*sin(q.y)*sin(q.z); }
void main(){
  vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(2)}) - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n; float corpo = vK.z; vec3 q = vL*95.; n = normalize(n + .22*vec3(h(q), h(q.yzx + 2.), h(q.zxy + 4.)) + .12*vec3(h(q*2.7), h(q.yzx*2.7), h(q.zxy*2.7)));
  float nv_ = max(dot(n, V), 0.), borda = pow(1. - nv_, 2.2), dif = max(dot(n, normalize(vec3(-.6, .65, .5)))*.6 + .4, 0.), fundo = smoothstep(-.82, .55, vP.z), fino = smoothstep(.012, .002, vK.w);
  vec3 tec = mix(vec3(.60, .20, .16), vec3(.34, .030, .018), fino), c = tec*(dif*.62 + .06) + vec3(.95, .10, .045)*borda*(.42 + .5*fino) + estudio(reflect(-V, n), .22)*.035;
  c += corpo*vec3(1., .20, .07)*(.10 + uBri*.55)*pow(nv_, 1.6); // o núcleo da célula, visto através dela
  // impulsos: cada neurônio dispara na sua fase; a voz e o pensamento disparam todos com mais frequência
  float s = vK.x, f = fract(uPulso*(.55 + .5*vK.y) + vK.y*7.), x = s - f*1.05, onda = exp(-x*x*900.) + .35*exp(-max(-x, 0.)*16.)*step(x, 0.), x2 = s - fract(f + .5)*1.05, o2 = exp(-x2*x2*900.)*clamp(uVar + uNv*1.4, 0., 1.);
  float disp = corpo*(exp(-f*7.) + .6*uNv); c += vec3(2.6, 1.05, .62)*(onda*(1. - corpo) + o2)*(.75 + uBri*.8 + uNv) + vec3(2.2, .55, .22)*disp*(.35 + .65*nv_);
  // perto do dedo, a rede acende
  float perto = exp(-dot(vP - uDedo*.8, vP - uDedo*.8)*7.)*step(.1, length(uDedo)); c += vec3(1.5, .42, .17)*perto*(.35 + .65*nv_);
  c += vec3(.55, .03, .012)*uBri*.30;
  c = mix(vec3(.010, .0012, .0012), c, mix(.05, 1., pow(fundo, 1.35))); 
  // na frente da marca, os fios ficam quase transparentes: ela sempre se lê
  float al = 1. - .88*smoothstep(-.05, .25, vP.z)*smoothstep(.62, .34, length(vP.xy*vec2(1., 1.35))); o = vec4(filme(c)*al, al); }`;

export const MARCA_V = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec3 n; ${CAMERA} uniform float uMarca, uAlto; out vec3 vN, vP; flat out float vT;
void main(){ vec3 w = uGiro*vec3(a.xy*uMarca, uAlto + a.z*uMarca); vN = uGiro*n; vP = w; vT = a.w; gl_Position = projeta(w); }`;
export const MARCA_F = `#version 300 es
precision highp float; in vec3 vN, vP; flat in float vT; out vec4 o; uniform float uBri; ${ESTUDIO}
void main(){ vec3 V = normalize(vec3(0., 0., ${DIST.toFixed(2)}) - vP), n = normalize(vN), R = reflect(-V, n); float f = pow(1. - max(dot(n, V), 0.), 5.); vec3 e = estudio(normalize(R + vec3(vP.x*.55 - .10, vP.y*.9 + .20, 0.)), .10), c;
  if (vT < .5) { float h = vP.y*2.1 + vP.x*.55 + R.x*.35; c = (mix(vec3(.10), vec3(.72, .73, .76), smoothstep(-.42, .50, h)) + vec3(.6)*exp(-pow((h - .10)*9., 2.)) + e*.20)*vec3(.97, .975, 1.) + vec3(.5, .012, .006)*uBri*max(-n.y, 0.); } else c = vec3(.86, .016, .008)*(.62 + e*.10) + e*(.04 + .9*f)*.22 + vec3(.55, .006, .003)*uBri;
  o = vec4(filme(c), 1.); }`;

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
