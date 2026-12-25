/**
 * Motor das lâminas (WebGL2, sem biblioteca). Um único contexto, fora da tela, desenha todas as cenas da página e copia o resultado
 * para o <canvas> 2D de cada uma. Só desenha quando algo muda: parado, não gasta nada.
 *
 * Uma lâmina é uma placa de vidro com espessura de verdade: o raio da câmera é cortado nas duas faces, então a borda, a lateral e o
 * reflexo saem da geometria. Acesa, a luz corre por dentro e escapa pelas bordas.
 */
export type V3 = [number, number, number];
export interface Lamina {
  /** centro, em unidades de cena */
  p: V3;
  w: number;
  h: number;
  esp: number;
  raio: number;
  /** giro em torno do eixo vertical e tombamento, em radianos */
  ry: number;
  rx: number;
  cor: V3;
  /** 0 = apagada, 1 = acesa */
  luz: number;
  /** 0..1: branco vivo (a próxima, a escolhida) */
  viva: number;
  opaca: number;
  /** orelha de pasta no alto, à esquerda */
  aba?: number;
  /** 1 = frente da pasta: vidro fosco que mostra, borrado, o que está atrás */
  bolso?: number;
}
export interface Camera { de: V3; para: V3; fov: number }
export interface Quadro {
  laminas: Lamina[];
  cam: Camera;
  /** altura do piso espelhado; ausente = sem piso */
  piso?: number;
  /** direção do reflexo de estúdio: muda com o ponteiro */
  brilho?: number;
}

const VERT = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uP, uE, uDim; uniform vec2 uG; uniform float uPiso; uniform float uEsp; out vec3 vL; out vec3 vCam; out float vY;
mat3 R(){ float a=uG.x, b=uG.y; return mat3(cos(a),0.,-sin(a), 0.,1.,0., sin(a),0.,cos(a))*mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b)); }
void main(){
  vec2 q = vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4 ? 1. : -1., gl_VertexID==2||gl_VertexID>3 ? 1. : -1.);
  vec3 l = vec3(q*(uDim.xy*.5 + uDim.z*3. + .05), 0.); if (q.y > 0.) l.y += .16*uDim.x*step(.5, uEsp);
  mat3 r = R(); vec3 w = r*l + uP; vec3 e = uE; vY = w.y;
  if (uPiso > -90.) { w.y = 2.*uPiso - w.y; e.y = 2.*uPiso - e.y; }
  vL = l; vCam = transpose(r)*(e - uP); gl_Position = uVP*vec4(w, 1.);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vL; in vec3 vCam; in float vY; out vec4 o;
uniform vec3 uDim, uCor; uniform vec2 uG; uniform float uRaio, uLuz, uViva, uOpaca, uAba, uBolso, uPiso, uBrilho; uniform sampler2D uTex; uniform vec2 uTela;
float cx(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sd(vec2 p){
  float d = cx(p, uDim.xy*.5, uRaio);
  if (uAba > .5) { // orelha: sobe à esquerda e desce numa rampa macia
    float al = min(uDim.x*.085, .105), x0 = -uDim.x*.5, x1 = -uDim.x*.10; vec2 q = p - vec2((x0 + x1)*.5, uDim.y*.5 - .04);
    float ramp = clamp((p.y - uDim.y*.5)/al, 0., 1.); q.x += ramp*ramp*(3. - 2.*ramp)*al*.5*step(0., q.x);
    float t = cx(q, vec2((x1 - x0)*.5, al + .04), uRaio*.8);
    float k = .035, h = clamp(.5 + .5*(t - d)/k, 0., 1.); d = mix(t, d, h) - k*h*(1. - h);
  }
  return d;
}
void main(){
  vec3 rd = normalize(vL - vCam); float e = uDim.z*.5; float lado = sign(vCam.z);
  float zf = e*lado; vec2 a = (vCam + rd*((zf - vCam.z)/rd.z)).xy, b = (vCam + rd*((-zf - vCam.z)/rd.z)).xy;
  float d0 = sd(a), d1 = sd(b), px = max(fwidth(d0), 1e-5), px1 = max(fwidth(d1), 1e-5);
  float f0 = smoothstep(px, -px, d0)*1., f1 = smoothstep(px1, -px1, d1); // face da frente, face de trás
  float lat = max(f1 - f0, 0.), dentro = max(f0 - f1, 0.); // lateral à vista, parede oposta vista por dentro
  float tudo = max(f0, f1); if (tudo < .004) discard;
  vec2 E = vec2(.004, 0.); vec2 g = normalize(vec2(sd(a + E.xy) - sd(a - E.xy), sd(a + E.yx) - sd(a - E.yx)) + 1e-6);
  vec2 L = normalize(vec2(-.55, .84));
  float y = a.y/uDim.y + .5, x = a.x/uDim.x + .5, k = -d0;
  // reflexo de estúdio: duas janelas de luz que deslizam conforme o ângulo da placa
  float s = a.x*.9 - a.y*.55 + uG.x*1.9 + uG.y*2.4 + uBrilho; float faixa = smoothstep(.0, .16, abs(fract(s*.62) - .5) - .30);
  float fres = pow(1. - abs(rd.z), 3.);
  vec3 c; float al;
  vec3 cl = mix(uCor, vec3(1.), .10);
  if (uBolso > .5) {
    // bolso: refrata e desfoca o que está atrás; o anel da borda dobra a luz
    vec2 uv = gl_FragCoord.xy/uTela; float t = clamp(k/.11, 0., 1.), an = pow(1. - t, 2.4);
    float lv = mix(1.2, 4.6, smoothstep(.0, .7, t)); vec2 of = -g*an*.075*vec2(uTela.y/uTela.x, 1.);
    vec3 v = vec3(0.); float av = 0.; for (int i = 0; i < 6; i++) { float w = float(i)*1.0472; vec2 j = vec2(cos(w), sin(w))*exp2(lv)*.75/uTela; v += vec3(textureLod(uTex, uv + of*1.12 + j, lv).r, textureLod(uTex, uv + of + j, lv).g, textureLod(uTex, uv + of*.88 + j, lv).b); av += textureLod(uTex, uv + of + j, lv).a; } v /= 6.; v += (1. - av/6.)*(vec3(.075,.077,.09) + uCor*.10*uLuz);
    c = v*mix(1.5, 1.05, smoothstep(.0, .5, t)); c = c/(1. + c*.55);
    c = mix(c, vec3(.030,.031,.037), mix(.18, .60, smoothstep(1.02, .28, y)));
    c += vec3(.060,.062,.072)*smoothstep(.2, 1., y) + .035*faixa*(.4 + .6*y);
    c += uCor*uLuz*.10*exp(-pow((y - 1.)/.32, 2.));
    al = .985;
  } else {
    vec3 fumo = mix(vec3(.050,.052,.062), vec3(.115,.118,.135), y);
    vec3 fogo = cl*(.20 + .34*pow(1. - y, 1.5) + .75*exp(-k/.055) + .30*exp(-k/.2));
    c = mix(fumo, fogo, uLuz); al = mix(.50, .60, uLuz) + .22*exp(-k/.03);
    c = mix(c, vec3(.93,.935,.95)*(.80 + .20*y), uViva*.96); al = mix(al, .97, uViva);
    c += faixa*mix(.055, .13, uLuz)*(1. - uViva*.6) + fres*.10;
    if (uAba > .5) { c = mix(vec3(.050,.051,.060), vec3(.150,.153,.172), y) + uCor*.05 + .03*faixa; al = 1.; }
  }
  // fio de luz na aresta: mais forte virado para a luz
  float fio = exp(-pow((k - px*1.1)/(px*1.15 + .0022), 2.)), lz = dot(g, L);
  vec3 borda = mix(vec3(.62,.64,.70), mix(cl*1.5, vec3(1.), .42), uLuz*(1. - uBolso)); borda = mix(borda, vec3(1.), uViva);
  c += borda*fio*(.16 + .95*pow(max(lz, 0.), 1.5) + .34*pow(max(-lz, 0.), 2.) + uLuz*(1. - uBolso)*.35);
  al = max(al, fio*.8);
  // parede oposta, vista por dentro do vidro
  c += borda*dentro*mix(.10, .55, uLuz);
  // lateral
  vec3 cl2 = mix(vec3(.20,.205,.23)*(.5 + y), cl*1.35 + vec3(.22,.13,.12)*uLuz, uLuz); cl2 = mix(cl2, vec3(1.), uViva);
  if (uBolso > .5 || uAba > .5) cl2 = vec3(.20,.205,.23)*(.4 + y);
  c = mix(c, cl2, lat/max(tudo, 1e-4)); al = mix(al, .96, lat/max(tudo, 1e-4));
  float at = tudo*al*uOpaca;
  if (uPiso > -90.) at *= .50*exp(-(vY - uPiso)*3.4);
  o = vec4(c*at, at);
}`;

export const TELA = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
const COPIA = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uTela; out vec4 o; void main(){ o = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0); }`;

/**
 * O fundo da página: folhas gigantes abertas em leque, como um livro visto de muito perto. Rolar abre o leque; entre duas folhas passa
 * uma fresta de luz vermelha. Claro: porcelana. Escuro: grafite.
 */
const FUNDO = `#version 300 es
precision highp float; uniform vec2 uTela; uniform float uS, uRola, uEscuro; out vec4 o;
float gr(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS, T = uTela/uS; float m = max(T.x*.8, T.y);
  vec2 q = (px - vec2(-T.x*.16 - 40., T.y*1.10))/m; float r = length(q), a = atan(-q.y, q.x);
  // cada folha se curva: perto da lombada é reta, longe ela cede
  a += .30*r*r*sin(1.9 + uRola*.5) - .10*r*sin(r*3.1 + uRola*.8);
  float f = a*(6.2 - 1.1*sin(uRola*.35)) + uRola*1.15, i = floor(f), t = f - i; float lg = r*m/6.2; // t: 0 na borda da folha de cima
  float d = (1. - t)*lg; // distância, em px, até a folha que cobre esta
  float som = exp(-d/(26. + 60.*r))*.62 + exp(-d/7.)*.38, cur = smoothstep(0., .55, t);
  vec3 alto = mix(vec3(.992,.992,.996), vec3(.088,.089,.104), uEscuro), baixo = mix(vec3(.918,.920,.934), vec3(.050,.050,.059), uEscuro);
  vec3 c = mix(alto, mix(alto, baixo, .8), cur*.8); c = mix(c, baixo*mix(.915, .42, uEscuro), som);
  float bd = t*lg; c += mix(.05, .17, uEscuro)*exp(-pow((bd - 1.)/.95, 2.))*(.5 + .5*sin(i*1.7 + r*2.)); // corte da folha
  // a fresta: uma folha em cada quatro deixa a luz escapar
  float qual = step(.5, 1. - abs(mod(i, 4.) - 1.)), vai = .45 + .55*sin(r*3.4 - uRola*1.7 + i);
  float luz = qual*max(vai, 0.); vec3 V = vec3(.90,.018,.006);
  c = mix(c, V, luz*(exp(-d/1.5)*.95 + exp(-d/16.)*mix(.30, .42, uEscuro) + exp(-d/80.)*mix(.10, .16, uEscuro)));
  c += (gr(gl_FragCoord.xy) - .5)/170.;
  o = vec4(c, 1.);
}`;

/**
 * O fundo da página inicial: um diafragma de porcelana em volta da esfera do Mentor. As lâminas giram e abrem conforme a página desce,
 * e a luz vermelha escapa pelas frestas perto da esfera (mais forte quando há voz).
 */
export const IRIS_GLSL = `
uniform vec2 uC; uniform float uR, uRola, uEscuro, uVoz;
float gr(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
vec3 iris(vec2 px){
  vec2 q = px - uC; float r = max(length(q), 1.), k = r/uR;
  const float N = 9.; float pas = .92 - .30*uRola/(1. + uRola), a = atan(q.y, q.x) - pas*log(k + .35)*1.55 + uRola*.55 + .5;
  float f = a*N/6.2831853, i = floor(f), t = f - i; float lg = 6.2831853*r/N*.62; // lg: largura da lâmina, em px
  float d = (1. - t)*lg, b = t*lg;
  float som = exp(-d/(12. + 34.*k))*.60 + exp(-d/6.)*.40, cur = smoothstep(0., .7, t);
  vec3 alto = mix(vec3(.995,.995,.998), vec3(.094,.095,.111), uEscuro), baixo = mix(vec3(.905,.907,.922), vec3(.046,.046,.055), uEscuro);
  float id = mod(i + 90., N); vec3 c = mix(alto, baixo, cur*.62 + .10*sin(id*2.4)); c = mix(c, baixo*mix(.86, .40, uEscuro), som);
  c += mix(.05, .16, uEscuro)*exp(-pow((b - 1.)/.95, 2.));
  // poço da esfera: as lâminas mergulham na sombra
  c = mix(c, mix(vec3(.60,.60,.625), vec3(.012), uEscuro), .62*exp(-pow(max(k - .55, 0.)/.62, 2.)));
  // luz nas frestas: nasce na esfera e se perde com a distância; volta, fraca, em poucas lâminas lá embaixo
  float perto = exp(-max(k - .8, 0.)*(1.25 - .5*uVoz)), longe = step(6.5, id)*smoothstep(2.6, 4.6, k)*.42;
  float luz = clamp(perto*(1. + .6*uVoz) + longe, 0., 1.);
  c = mix(c, vec3(.90,.018,.006), luz*(exp(-d/1.6)*.95 + exp(-d/(9. + 10.*uVoz))*.46 + exp(-d/44.)*.17));
  c += vec3(1.,.30,.18)*luz*exp(-d/.9)*.35*(perto + uVoz);
  return c + (gr(px) - .5)/170.;
}`;
const IRIS = `#version 300 es
precision highp float; uniform vec2 uTela; uniform float uS; out vec4 o;${IRIS_GLSL}
void main(){ o = vec4(iris(vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS), 1.); }`;

const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const esc = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** visão × projeção, em coluna */
export function matriz(c: Camera, asp: number): Float32Array {
  const z = norm([c.de[0] - c.para[0], c.de[1] - c.para[1], c.de[2] - c.para[2]]), x = norm(cruz([0, 1, 0], z)), y = cruz(z, x);
  const f = 1 / Math.tan(c.fov / 2), n = 0.05, l = 40, A = (l + n) / (n - l), B = (2 * l * n) / (n - l);
  const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -esc(x, c.de), -esc(y, c.de), -esc(z, c.de), 1];
  const m = new Float32Array(16);
  for (let i = 0; i < 4; i++) { m[i * 4] = (f / asp) * v[i * 4]!; m[i * 4 + 1] = f * v[i * 4 + 1]!; m[i * 4 + 2] = A * v[i * 4 + 2]! + B * v[i * 4 + 3]!; m[i * 4 + 3] = -v[i * 4 + 2]!; }
  return m;
}
/** posição de um ponto da cena na tela, em fração (0..1) da largura e da altura */
export function projetar(p: V3, c: Camera, asp: number): [number, number] {
  const m = matriz(c, asp), w = m[3]! * p[0] + m[7]! * p[1] + m[11]! * p[2] + m[15]!;
  return [((m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!) / w) * 0.5 + 0.5, 0.5 - ((m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!) / w) * 0.5];
}

export type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
export interface Motor { cv: HTMLCanvasElement; gl: WebGL2RenderingContext; placa: Prog; copia: Prog; fundo: Prog; iris?: Prog | null; tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }
let motor: Motor | null | undefined;

export function programa(gl: WebGL2RenderingContext, v: string, f: string): Prog | null {
  const p = gl.createProgram()!;
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (process.env.NODE_ENV !== "production" && !gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error("[laminas]", gl.getShaderInfoLog(h)); gl.deleteShader(h); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  const c = new Map<string, WebGLUniformLocation | null>();
  return { p, u: (n) => { if (!c.has(n)) c.set(n, gl.getUniformLocation(p, n)); return c.get(n)!; } };
}
export function ligar(): Motor | null {
  if (motor !== undefined) return motor;
  motor = null;
  try {
    const cv = document.createElement("canvas"), gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
    if (!gl) return null;
    const placa = programa(gl, VERT, FRAG), copia = programa(gl, TELA, COPIA), fundo = programa(gl, TELA, FUNDO);
    if (!placa || !copia || !fundo) return null;
    gl.bindVertexArray(gl.createVertexArray());
    const tex = gl.createTexture()!, fbo = gl.createFramebuffer()!;
    // contexto perdido (aba em segundo plano no celular): recomeça na próxima vez
    cv.addEventListener("webglcontextlost", () => { motor = undefined; });
    motor = { cv, gl, placa, copia, fundo, tex, fbo, w: 0, h: 0 };
  } catch { motor = null; }
  return motor;
}
export const temMotor = () => !!ligar();

/** Desenha um quadro no canvas de destino. Devolve false se o aparelho não tem WebGL2. */
export function desenhar(alvo: HTMLCanvasElement, q: Quadro): boolean {
  const m = ligar(), w = alvo.width, h = alvo.height, ctx = alvo.getContext("2d");
  if (!m || !ctx || !w || !h) return false;
  const { gl, placa } = m;
  if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
  const comBolso = q.laminas.some((l) => l.bolso);
  if (comBolso && (m.w !== w || m.h !== h)) {
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
    m.w = w; m.h = h;
  }
  const vp = matriz(q.cam, w / h), e = q.cam.de;
  const dist = (l: Lamina) => (l.p[0] - e[0]) ** 2 + (l.p[1] - e[1]) ** 2 + (l.p[2] - e[2]) ** 2;
  const fila = q.laminas.filter((l) => l.opaca > 0.004).map((l) => [l.bolso ? -1 : dist(l), l] as const).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0);
  gl.useProgram(placa.p); const u = placa.u;
  gl.uniformMatrix4fv(u("uVP"), false, vp); gl.uniform3f(u("uE"), ...e); gl.uniform2f(u("uTela"), w, h); gl.uniform1f(u("uBrilho"), q.brilho ?? 0); gl.uniform1i(u("uTex"), 0);
  const placaDe = (l: Lamina, piso: number) => {
    gl.uniform3f(u("uP"), ...l.p); gl.uniform3f(u("uDim"), l.w, l.h, l.esp); gl.uniform2f(u("uG"), l.ry, l.rx); gl.uniform3f(u("uCor"), ...l.cor);
    gl.uniform1f(u("uRaio"), l.raio); gl.uniform1f(u("uLuz"), l.luz); gl.uniform1f(u("uViva"), l.viva); gl.uniform1f(u("uOpaca"), l.opaca);
    gl.uniform1f(u("uAba"), l.aba ?? 0); gl.uniform1f(u("uEsp"), l.aba ?? 0); gl.uniform1f(u("uBolso"), l.bolso ?? 0); gl.uniform1f(u("uPiso"), piso);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  gl.bindFramebuffer(gl.FRAMEBUFFER, comBolso ? m.fbo : null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (q.piso !== undefined) for (const l of fila) placaDe(l, q.piso);
  for (const l of fila) if (!l.bolso) placaDe(l, -100);
  if (comBolso) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.useProgram(m.copia.p); gl.uniform1i(m.copia.u("uTex"), 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.useProgram(placa.p);
    for (const l of fila) if (l.bolso) placaDe(l, -100);
  }
  ctx.globalCompositeOperation = "copy";
  ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h);
  return true;
}

/** Fundo da página no canvas de destino. `escala` = px do canvas por px de tela; `rola` = quanto o leque já abriu. */
export function desenharFundo(alvo: HTMLCanvasElement, escala: number, rola: number, escuro: boolean): boolean {
  const m = ligar(), w = alvo.width, h = alvo.height, ctx = alvo.getContext("2d", { alpha: false });
  if (!m || !ctx || !w || !h) return false;
  const { gl, fundo } = m;
  if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(fundo.p);
  gl.uniform2f(fundo.u("uTela"), w, h); gl.uniform1f(fundo.u("uS"), escala); gl.uniform1f(fundo.u("uRola"), rola); gl.uniform1f(fundo.u("uEscuro"), escuro ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h);
  return true;
}

/** O diafragma da página inicial. `cx`, `cy` e `r` = centro e raio da esfera, em px de tela. */
export function desenharIris(alvo: HTMLCanvasElement, escala: number, v: { cx: number; cy: number; r: number; rola: number; voz: number; escuro: boolean }): boolean {
  const m = ligar(), w = alvo.width, h = alvo.height, ctx = alvo.getContext("2d", { alpha: false });
  if (!m || !ctx || !w || !h) return false;
  const { gl } = m, p = (m.iris ??= programa(gl, TELA, IRIS));
  if (!p) return false;
  if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(p.p);
  gl.uniform2f(p.u("uTela"), w, h); gl.uniform2f(p.u("uC"), v.cx, v.cy); gl.uniform1f(p.u("uS"), escala); gl.uniform1f(p.u("uR"), Math.max(1, v.r));
  gl.uniform1f(p.u("uRola"), v.rola); gl.uniform1f(p.u("uEscuro"), v.escuro ? 1 : 0); gl.uniform1f(p.u("uVoz"), v.voz);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h);
  return true;
}

export const corGL = (hex: string): V3 => { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
/** Resolução: nítido sem passar de 2× (aparelho modesto: 1,5×). */
export const densidade = () => { const f = (window as { __laminasDpr?: number }).__laminasDpr; return f ?? Math.min(window.devicePixelRatio || 1, document.documentElement.hasAttribute("data-leve") ? 1.5 : 2); };
export const semMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
