import { ALVOS, criarMaquina, type Alvo, type Estado, type Maquina } from "./estado";

/**
 * A esfera do Mentor viva. A arte aprovada (public/mentor-esfera) é a textura; o que muda é o vidro em volta dela: volume que gira com o
 * ponteiro, líquido que corre por dentro, ondas que nascem no toque, borda com leve dispersão. O símbolo do centro nunca é deformado.
 * WebGL2 puro (sem biblioteca), um único contexto: a tela vai da página inicial para a experiência e volta, sem recriar nada.
 */
const ARTE = { w: 1214, h: 1295, cx: 580, cy: 563, r: 413 } as const;
export const CAMADAS = { base: "/mentor-esfera/esfera-recortada.webp", neon: "/mentor-esfera/neon-vermelho.webp", luz: "/mentor-esfera/reflexos-brancos.webp" } as const;
/** Área desenhada em volta da esfera, em raios. */
export const MARGEM = 1.3;

const VERT = `#version 300 es
uniform vec2 uTela; uniform vec3 uE; uniform float uTudo; out vec2 p;
void main(){ vec2 a = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.; vec2 px = mix(uE.xy + a*uE.z*${MARGEM.toFixed(2)}, (a*.5 + .5)*uTela, uTudo); p = (px - uE.xy)/uE.z; gl_Position = vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform float uT, uLiq, uCor, uPele, uBri, uVar, uVoz, uLevel, uPx; uniform vec2 uGiro, uLuz; uniform vec4 uOnda[4]; uniform vec3 uToque; uniform sampler2D uBase, uNeon, uRefl;
const vec2 T = vec2(${ARTE.w}., ${ARTE.h}.);
vec2 uv(vec2 s){ return (vec2(${ARTE.cx}., ${ARTE.cy}.) + s*${ARTE.r}.)/T; }
void main(){
  float a = atan(p.y, p.x), r0 = length(p);
  // pele: ondulação lenta do contorno; com a voz, a superfície vibra em harmônicos mais altos
  float v = uLevel*uVoz, def = uPele*.0062*(sin(2.*a - uT*.8 + 1.) + .7*sin(3.*a + uT*1.1) + .35*sin(5.*a - uT*1.7)) + v*.016*(sin(6.*a + uT*7.) *.5 + sin(4.*a - uT*5.2)*.6 + .55);
  vec2 q = p/(1. + def);
  // toque: o vidro cede em volta do dedo
  vec2 dt = q - uToque.xy; q += dt*uToque.z*exp(-dot(dt, dt)*5.);
  float r = length(q); if (r > 1.03) discard;
  float z = sqrt(max(0., 1. - r*r)), selo = .3 + .7*smoothstep(.9, 1.5, length((q - vec2(.085, -.03))/vec2(.46, .32))); vec3 n0 = vec3(q, z), n = n0; float glint = 0.;
  // ondas: anéis que correm pela superfície a partir do ponto tocado (distância medida sobre a esfera)
  for (int i = 0; i < 4; i++) { vec4 w = uOnda[i]; if (w.w <= .001) continue; vec3 c = vec3(w.xy, sqrt(max(0., 1. - dot(w.xy, w.xy)))); float cs = clamp(dot(n0, c), -1., 1.), d = acos(cs), f = d - w.z*2.7; vec3 g = n0*cs - c; g /= max(length(g), .02);
    float h = w.w*cos(f*15.)*exp(-f*f*16.)*exp(-w.z*1.25)*smoothstep(.0, .12, d); n += g*h*.26*selo; glint += h; }
  n = normalize(n);
  // volume: a arte está presa à esfera e gira com ela; perto da borda ela fica parada, como a luz na quina do vidro
  float cy = cos(uGiro.x), sy = sin(uGiro.x), cx = cos(uGiro.y), sx = sin(uGiro.y);
  vec3 m = vec3(cy*n.x - sy*n.z, n.y, sy*n.x + cy*n.z); m = vec3(m.x, cx*m.y - sx*m.z, sx*m.y + cx*m.z);
  float pr = 1. - pow(r, 5.); vec2 s = mix(q + (n.xy - n0.xy), m.xy, pr);
  // líquido: só fora do símbolo
  float livre = smoothstep(.95, 1.75, length((s - vec2(.085, -.03))/vec2(.46, .32))), k = uCor*.05*livre*(1. - pow(min(r, 1.), 4.));
  vec2 fl = vec2(sin(s.y*3.3 + uLiq*.9) + .6*sin(s.y*5.7 - uLiq*1.3 + s.x*2.), sin(s.x*2.9 - uLiq*.75 + 1.7) + .6*sin(s.x*5.1 + uLiq*1.1 - s.y*2.3)); s += fl*k;
  s /= max(1., length(s)/.997);
  float disp = .0035*pow(min(r, 1.), 5.) + abs(glint)*.004; vec4 c1 = texture(uBase, uv(s)); vec3 c = vec3(texture(uBase, uv(s*(1. - disp))).r, c1.g, texture(uBase, uv(s*(1. + disp))).b);
  // filamentos: estão mais fundo no vidro, por isso andam um pouco menos que a superfície
  vec2 sn = s - uGiro.xy*vec2(1., -1.)*.03 + fl*k*.5; vec3 ne = texture(uNeon, uv(sn)).rgb*texture(uNeon, uv(sn)).a;
  float passa = mix(1., pow(.5 + .5*sin(a - uT*2.6 + r*2.2), 4.)*3.2, uVar); c += ne*(uBri + v*.75)*passa;
  // luz de estúdio: acompanha o ponteiro e acende a crista das ondas
  vec3 L = normalize(vec3(uLuz, 1.15)); float es = pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 70.);
  vec4 rf = texture(uRefl, uv(s)); c += rf.rgb*rf.a*(max(glint, 0.)*.5 + v*.12) + vec3(1., .985, .98)*(es*.13 + max(glint, 0.)*.34*(.35 + .65*z)) + vec3(.9, .92, 1.)*pow(1. - z, 4.)*.07;
  c *= 1. - max(-glint, 0.)*.32;
  float al = c1.a*smoothstep(1. + uPx*1.2, 1. - uPx*.6, r); o = vec4(c*al, al);
}`;
/** A pele de vidro que se solta da esfera e cresce levando o ambiente: só a borda é desenhada, o ambiente é HTML recortado no mesmo raio. */
const FRAG_CASCA = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uT, uLarg, uForca;
void main(){ float a = atan(p.y, p.x), rr = 1. + .0035*(sin(3.*a + uT*4.) + .6*sin(5.*a - uT*5.)), x = (length(p) - rr)/uLarg;
  if (abs(x) > 1.) discard;
  float luz = .62 + .38*cos(a + 2.2), dentro = smoothstep(-1., -.02, x)*step(x, 0.), fio = exp(-pow((x + .05)*16., 2.)), fio2 = exp(-pow((x + .42)*11., 2.))*.35, fora = exp(-x*5.)*step(0., x)*(1. - x);
  float br = clamp((dentro*dentro*.5 + fio*.95 + fio2)*luz, 0., 1.), sm = fora*.22; vec3 c = mix(vec3(1.), vec3(1., .93, .92), smoothstep(-.5, -.2, x)*.5);
  o = vec4(c*br, br + sm*(1. - br))*uForca; }`;

export interface Quadro { /** centro e raio da esfera em px CSS dentro da tela */ cx: number; cy: number; r: number; /** a pele que se expande: centro, raio e força (0 = não existe) */ px: number; py: number; pr: number; pf: number }
export interface EsferaViva {
  tela: HTMLCanvasElement;
  quadro: Quadro;
  maquina: Maquina;
  /** onda a partir de um ponto (coordenadas de tela) */
  onda: (x: number, y: number, forca?: number) => void;
  /** ponteiro sobre a esfera (coordenadas de tela) ou nulo quando sai; `aperta` afunda o vidro ali */
  ponteiro: (x: number, y: number, aperta?: boolean) => void;
  soltar: () => void;
  /** energia real do áudio, 0 a 1 */
  nivel: (f: (() => number) | null) => void;
  /** economia: com a esfera quieta na página, 30 quadros por segundo bastam */
  calma: (sim: boolean) => void;
  /** recalcula o tamanho depois de mudar de lugar ou de tamanho */
  medir: () => void;
  pausar: (sim: boolean) => void;
  destruir: () => void;
}

export function criarEsferaViva({ aoPronto, aoPerder, aoMudar }: { aoPronto: () => void; aoPerder: () => void; aoMudar?: (e: Estado) => void }): EsferaViva | null {
  const tela = document.createElement("canvas"); tela.setAttribute("aria-hidden", "true"); tela.className = "esfera-viva";
  const gl = tela.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return null;
  const compilar = (tipo: number, src: string) => { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const montar = (frag: string) => { const p = gl.createProgram()!; for (const s of [compilar(gl.VERTEX_SHADER, VERT), compilar(gl.FRAGMENT_SHADER, frag)]) { gl.attachShader(p, s); gl.deleteShader(s); } gl.linkProgram(p); return p; };
  const pe = montar(FRAG), pc = montar(FRAG_CASCA);
  if (!gl.getProgramParameter(pe, gl.LINK_STATUS) || !gl.getProgramParameter(pc, gl.LINK_STATUS)) { if (process.env.NODE_ENV !== "production") console.error(gl.getProgramInfoLog(pe), gl.getProgramInfoLog(pc)); return null; }
  const locais = new Map<string, WebGLUniformLocation | null>(), u = (p: WebGLProgram, n: string) => { const k = (p === pe ? "e" : "c") + n; if (!locais.has(k)) locais.set(k, gl.getUniformLocation(p, n)); return locais.get(k)!; };
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const quadro: Quadro = { cx: 0, cy: 0, r: 1, px: 0, py: 0, pr: 0, pf: 0 }, maquina = criarMaquina(aoMudar);
  const at: Alvo = { ...ALVOS.repouso }, vel = { aperto: 0 }, ondas = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, t: 0, f: 0 })), alvoP = { x: 0, y: 0, z: 0 }, p = { x: 0, y: 0, z: 0 }, luz = { x: -0.55, y: -0.75 };
  let raf = 0, morto = false, parado = false, prontas = 0, ant = 0, t = 0, liq = 0, nv = 0, dpr = 1, ler: (() => number) | null = null, economia = true, prox = 0;

  const texturas = [CAMADAS.base, CAMADAS.neon, CAMADAS.luz].map((src, i) => {
    const tx = gl.createTexture()!, im = new Image(); im.decoding = "async";
    im.onload = () => {
      if (morto) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (++prontas === 3) { desenhar(0); aoPronto(); pedir(); }
    };
    im.onerror = () => { if (!morto) aoPerder(); };
    im.src = src; return tx;
  });

  const medir = () => {
    const w = tela.clientWidth, h = tela.clientHeight; if (!w || !h) return;
    dpr = Math.min(window.devicePixelRatio || 1, w * h > 160_000 ? 1.75 : 2); const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; if (prontas === 3) desenhar(0); }
  };
  const desenhar = (dt: number) => {
    maquina.passar(dt); const a = ALVOS[maquina.estado], k = 1 - Math.exp(-dt * 6);
    for (const c of ["fluxo", "corrente", "pele", "brilho", "varre", "voz"] as const) at[c] += (a[c] - at[c]) * k;
    // compressão: mola, com retorno elástico curto
    vel.aperto += ((a.aperto - at.aperto) * 260 - vel.aperto * 17) * dt; at.aperto += vel.aperto * dt;
    t += dt; liq += dt * at.fluxo * 1.5; const v = ler ? Math.min(1, Math.max(0, ler())) : 0; nv += (v - nv) * (v > nv ? 0.45 : 0.1);
    const kp = 1 - Math.exp(-dt * 7); p.x += (alvoP.x - p.x) * kp; p.y += (alvoP.y - p.y) * kp; p.z += (alvoP.z - p.z) * (1 - Math.exp(-dt * 16));
    const resp = Math.sin(t * 1.05), r = quadro.r * dpr * (1 - at.aperto + resp * 0.006 + nv * at.voz * 0.045);
    gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (quadro.pf > 0.002) {
      const larg = Math.min(0.34, (26 + quadro.pr * 0.05) / Math.max(1, quadro.pr)); gl.useProgram(pc); gl.uniform2f(u(pc, "uTela"), tela.width, tela.height); gl.uniform3f(u(pc, "uE"), quadro.px * dpr, quadro.py * dpr, quadro.pr * dpr); gl.uniform1f(u(pc, "uTudo"), 1);
      gl.uniform1f(u(pc, "uT"), t); gl.uniform1f(u(pc, "uLarg"), larg); gl.uniform1f(u(pc, "uForca"), quadro.pf); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(pe); gl.uniform1i(u(pe, "uBase"), 0); gl.uniform1i(u(pe, "uNeon"), 1); gl.uniform1i(u(pe, "uRefl"), 2); gl.uniform1f(u(pe, "uTudo"), 0); gl.uniform2f(u(pe, "uTela"), tela.width, tela.height); gl.uniform3f(u(pe, "uE"), quadro.cx * dpr, quadro.cy * dpr, r);
    gl.uniform1f(u(pe, "uT"), t); gl.uniform1f(u(pe, "uLiq"), liq); gl.uniform1f(u(pe, "uCor"), at.corrente); gl.uniform1f(u(pe, "uPele"), at.pele); gl.uniform1f(u(pe, "uBri"), at.brilho + resp * 0.035); gl.uniform1f(u(pe, "uVar"), at.varre); gl.uniform1f(u(pe, "uVoz"), at.voz); gl.uniform1f(u(pe, "uLevel"), nv); gl.uniform1f(u(pe, "uPx"), 1 / r);
    gl.uniform2f(u(pe, "uGiro"), p.x * 0.3 + Math.sin(t * 0.42) * 0.05, -p.y * 0.26 + Math.sin(t * 0.33 + 1) * 0.04); gl.uniform2f(u(pe, "uLuz"), luz.x + p.x * 0.7, luz.y + p.y * 0.7); gl.uniform3f(u(pe, "uToque"), p.x, p.y, p.z);
    const o: number[] = []; for (const w of ondas) { if (w.f) { w.t += dt; if (w.t > 2.4) w.f = 0; } o.push(w.x, w.y, w.t, w.f); } gl.uniform4fv(u(pe, "uOnda"), o);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const quieta = () => economia && maquina.estado === "repouso" && !ondas.some((w) => w.f) && Math.abs(vel.aperto) < 0.02 && Math.abs(alvoP.x - p.x) + Math.abs(alvoP.y - p.y) < 0.02;
  const laco = (agora: number) => {
    raf = 0; if (morto || parado || document.hidden) return; raf = requestAnimationFrame(laco);
    if (quieta() && agora < prox && prox - agora < 60) return; prox = agora + 30;
    const dt = Math.min(0.05, Math.max(0, ant ? (agora - ant) / 1000 : 0.016)); ant = agora; desenhar(dt);
  };
  const pedir = () => { if (!raf && !morto && !parado && prontas === 3) { ant = 0; raf = requestAnimationFrame(laco); } };
  const local = (x: number, y: number) => { const b = tela.getBoundingClientRect(), ex = b.width / (tela.clientWidth || 1), X = (x - b.left) / ex - quadro.cx, Y = (y - b.top) / ex - quadro.cy, d = Math.hypot(X, Y) / quadro.r, k = 1 / (quadro.r * Math.max(1, d / 0.92)); return [X * k, Y * k] as const; };
  const vis = () => { if (!document.hidden) pedir(); }; document.addEventListener("visibilitychange", vis);
  const perdeu = (e: Event) => { e.preventDefault(); if (!morto) { parado = true; aoPerder(); } }; tela.addEventListener("webglcontextlost", perdeu);
  let visto = true; const io = new IntersectionObserver((es) => { visto = es[es.length - 1]!.isIntersecting; if (!visto) { cancelAnimationFrame(raf); raf = 0; } else pedir(); }); io.observe(tela);
  const ro = new ResizeObserver(medir); ro.observe(tela);
  return {
    tela, quadro, maquina, medir,
    onda: (x, y, forca = 1) => { const [a, b] = local(x, y), w = ondas.reduce((m, c) => (c.f === 0 ? c : m.f === 0 || m.t > c.t ? m : c)); w.x = a; w.y = b; w.t = 0; w.f = forca; pedir(); },
    ponteiro: (x, y, aperta = false) => { [alvoP.x, alvoP.y] = local(x, y); alvoP.z = aperta ? 0.34 : 0; pedir(); },
    soltar: () => { alvoP.x = 0; alvoP.y = 0; alvoP.z = 0; },
    nivel: (f) => { ler = f; },
    calma: (s) => { economia = s; },
    pausar: (s) => { parado = s; if (s) { cancelAnimationFrame(raf); raf = 0; } else pedir(); },
    destruir: () => { morto = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", vis); tela.removeEventListener("webglcontextlost", perdeu); texturas.forEach((x) => gl.deleteTexture(x)); gl.deleteProgram(pe); gl.deleteProgram(pc); gl.deleteVertexArray(vao); gl.getExtension("WEBGL_lose_context")?.loseContext(); tela.remove(); },
  };
}
