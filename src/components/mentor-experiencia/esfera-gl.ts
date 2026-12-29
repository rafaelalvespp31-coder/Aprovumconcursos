import { ALVOS, criarMaquina, type Alvo, type Estado, type Maquina } from "./estado";
import { DISCO_V, FUNDO_F, malhaMarca, MARCA_F, MARCA_V, REDE_F, REDE_V, VIDRO_F } from "./cristal";
import { redeNervosa } from "./neuronios";

/**
 * A esfera do Mentor viva: um globo de cristal em 3D (cristal.ts) com uma rede nervosa presa à parede dele (neuronios.ts). Ela se volta para quem olha,
 * os nervos perto do dedo esquentam, o toque corre pelo vidro e a voz move tudo. WebGL2 puro, um único contexto: a tela vai da página
 * inicial para a experiência e volta.
 */
/** Retrato da própria esfera, para aparelhos sem WebGL ou em modo leve. */
export const RETRATO = "/mentor-esfera/cristal.webp";
/** Área desenhada em volta da esfera, em raios. */
export const MARGEM = 1.3;

const VERT = `#version 300 es
uniform vec2 uTela; uniform vec3 uE; out vec2 p;
void main(){ vec2 px = (vec2(gl_VertexID & 1, gl_VertexID >> 1))*uTela; p = (px - uE.xy)/uE.z; gl_Position = vec4(px/uTela*vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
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
  /** empurrão a partir de um ponto (coordenadas de tela): a esfera balança e uma onda corre pelo vidro */
  onda: (x: number, y: number, forca?: number) => void;
  /** ponteiro sobre a esfera (coordenadas de tela) ou nulo quando sai; os neurônios perto do dedo acendem, mais ainda com `aperta` */
  ponteiro: (x: number, y: number, aperta?: boolean) => void;
  soltar: () => void;
  /** energia real do áudio, 0 a 1 */
  nivel: (f: (() => number) | null) => void;
  /** como ela está agora: a base gira e acende junto */
  vida: () => { gira: number; brilho: number; som: number };
  /** economia: com a esfera quieta na página, 30 quadros por segundo bastam */
  calma: (sim: boolean) => void;
  /** recalcula o tamanho depois de mudar de lugar ou de tamanho */
  medir: () => void;
  pausar: (sim: boolean) => void;
  destruir: () => void;
}

export function criarEsferaViva({ aoPronto, aoPerder, aoMudar }: { aoPronto: () => void; aoPerder: () => void; aoMudar?: (e: Estado) => void }): EsferaViva | null {
  const tela = document.createElement("canvas"); tela.setAttribute("aria-hidden", "true"); tela.className = "esfera-viva";
  const gl = tela.getContext("webgl2", { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return null;
  const compilar = (tipo: number, src: string) => { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const falhas: string[] = [], montar = (vert: string, frag: string) => {
    const p = gl.createProgram()!; for (const s of [compilar(gl.VERTEX_SHADER, vert), compilar(gl.FRAGMENT_SHADER, frag)]) { gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) falhas.push(gl.getShaderInfoLog(s) ?? "?"); gl.deleteShader(s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) falhas.push(gl.getProgramInfoLog(p) ?? "?");
    const l = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!l.has(n)) l.set(n, gl.getUniformLocation(p, n)); return l.get(n)!; } };
  };
  const pF = montar(DISCO_V, FUNDO_F), pM = montar(MARCA_V, MARCA_F), pR = montar(REDE_V, REDE_F), pV = montar(DISCO_V, VIDRO_F), pc = montar(VERT, FRAG_CASCA);
  if (falhas.length) { if (process.env.NODE_ENV !== "production") console.error(falhas.join("\n")); return null; }
  const movel = matchMedia("(pointer: coarse)").matches;
  const vazio = gl.createVertexArray()!, vM = gl.createVertexArray()!, vR = gl.createVertexArray()!, buffers = [0, 1, 2].map(() => gl.createBuffer()!), marca = malhaMarca(), rede = redeNervosa(11, 26, movel ? 4 : 5, !movel); // no celular o fio tem 4 faces e menos detalhe do que o olho alcança nele
  gl.bindVertexArray(vM); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]!); gl.bufferData(gl.ARRAY_BUFFER, marca, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
  gl.bindVertexArray(vR); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]!); gl.bufferData(gl.ARRAY_BUFFER, rede.vertices, gl.STATIC_DRAW); for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[2]!); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, rede.indices, gl.STATIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);

  const quadro: Quadro = { cx: 0, cy: 0, r: 1, px: 0, py: 0, pr: 0, pf: 0 }, maquina = criarMaquina(aoMudar);
  const at: Alvo = { ...ALVOS.repouso }, vel = { aperto: 0, rede: 0 }, ondas = [0, 1, 2].map(() => ({ x: 0, y: 0, t: 0, f: 0 })), choque = { x: 0, y: 0, v: 0, w: 0 }, alvoP = { x: 0, y: 0, z: 0 }, p = { x: 0, y: 0, z: 0 };
  let raf = 0, morto = false, parado = false, pronta = false, ant = 0, t = 0, liq = 0, volta = 0, nv = 0, calor = 0, dpr = 1, ler: (() => number) | null = null, economia = true, prox = 0;

  const medir = () => {
    const w = tela.clientWidth, h = tela.clientHeight; if (!w || !h) return;
    dpr = Math.min(window.devicePixelRatio || 1, w * h > 160_000 ? 1.75 : 2); const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; if (pronta) desenhar(0); }
  };
  const desenhar = (dt: number) => {
    maquina.passar(dt); const a = ALVOS[maquina.estado], k = 1 - Math.exp(-dt * 5);
    for (const c of ["gira", "fluxo", "brilho", "varre", "voz"] as const) at[c] += (a[c] - at[c]) * k;
    // tamanho da rede e compressão são molas: passam um pouco do ponto e assentam
    for (const [c, r, m] of [["rede", 90, 11], ["aperto", 260, 17]] as const) { vel[c] += ((a[c] - at[c]) * r - vel[c] * m) * dt; at[c] += vel[c] * dt; }
    for (const [c, v] of [["x", "v"], ["y", "w"]] as const) { choque[v] += (-choque[c] * 120 - choque[v] * 9) * dt; choque[c] += choque[v] * dt; }
    t += dt; liq += dt * at.fluxo * 1.6; volta += dt * at.gira; const v = ler ? Math.min(1, Math.max(0, ler())) : 0; nv += (v - nv) * (v > nv ? 0.5 : 0.14); calor += (nv * at.voz - calor) * (1 - Math.exp(-dt * 2.2)); // a luz segue a voz devagar: sobe e desce, sem piscar
    const kp = 1 - Math.exp(-dt * 6); p.x += (alvoP.x - p.x) * kp; p.y += (alvoP.y - p.y) * kp; p.z += (alvoP.z - p.z) * (1 - Math.exp(-dt * 12));
    const resp = Math.sin(t * 0.95), som = nv * at.voz, raio = quadro.r * dpr * (1 - at.aperto + som * 0.02);
    // olha para o ponteiro; sem ninguém, vagueia devagar
    const yaw = p.x * 0.42 + Math.sin(t * 0.37) * 0.07 + choque.x, tilt = p.y * 0.38 + Math.sin(t * 0.29 + 1) * 0.05 + choque.y, cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(tilt), sx = Math.sin(tilt);
    const giro = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
    // a rede gira em volta da marca, num eixo um pouco tombado, e acompanha o olhar
    const a1 = yaw * 1.3 + volta, a2 = tilt * 1.2 + 0.18, c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2), giroRede = [c1, s2 * s1, -c2 * s1, 0, c2, s2, s1, -s2 * c1, c2 * c1];
    gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    if (quadro.pf > 0.002) {
      const larg = Math.min(0.34, (26 + quadro.pr * 0.05) / Math.max(1, quadro.pr)); gl.bindVertexArray(vazio); gl.useProgram(pc.p); gl.uniform2f(pc.u("uTela"), tela.width, tela.height); gl.uniform3f(pc.u("uE"), quadro.px * dpr, quadro.py * dpr, quadro.pr * dpr);
      gl.uniform1f(pc.u("uT"), t); gl.uniform1f(pc.u("uLarg"), larg); gl.uniform1f(pc.u("uForca"), quadro.pf); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const brilho = at.brilho * (1 + resp * 0.025) + calor * 0.4, o: number[] = []; for (const w of ondas) { if (w.f) { w.t += dt; if (w.t > 2.4) w.f = 0; } o.push(w.x, w.y, w.t, w.f); }
    const comum = (g: typeof pR) => { gl.useProgram(g.p); gl.uniformMatrix3fv(g.u("uGiro"), false, giro); gl.uniform2f(g.u("uTela"), tela.width, tela.height); gl.uniform3f(g.u("uE"), quadro.cx * dpr, quadro.cy * dpr, raio); gl.uniform1f(g.u("uBri"), brilho); gl.uniform1f(g.u("uT"), t); gl.uniform1f(g.u("uVar"), at.varre); gl.uniform1f(g.u("uNv"), som); };
    const disco = (g: typeof pR) => { comum(g); gl.bindVertexArray(vazio); gl.uniform4fv(g.u("uOnda"), o); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    disco(pF); gl.enable(gl.DEPTH_TEST);
    comum(pM); gl.bindVertexArray(vM); gl.uniform1f(pM.u("uMarca"), 0.44); gl.uniform1f(pM.u("uAlto"), 0.02); gl.drawArrays(gl.TRIANGLES, 0, marca.length / 7);
    comum(pR); gl.bindVertexArray(vR); gl.uniformMatrix3fv(pR.u("uRede"), false, giroRede); gl.uniform1f(pR.u("uEsc"), at.rede + resp * 0.006 + som * 0.03); gl.uniform1f(pR.u("uPulso"), liq * 0.42); gl.uniform1f(pR.u("uNv"), calor);
    const d = Math.min(0.95, Math.hypot(p.x, p.y)); gl.uniform3f(pR.u("uDedo"), p.z > 0.05 ? p.x * p.z : 0, p.z > 0.05 ? -p.y * p.z : 0, p.z > 0.05 ? Math.sqrt(1 - d * d) * p.z : 0); gl.drawElements(gl.TRIANGLES, rede.indices.length, gl.UNSIGNED_INT, 0);
    gl.disable(gl.DEPTH_TEST); disco(pV);
  };
  const quieta = () => economia && maquina.estado === "repouso" && !ondas.some((w) => w.f) && Math.abs(vel.aperto) < 0.02 && Math.abs(alvoP.x - p.x) + Math.abs(alvoP.y - p.y) < 0.02;
  const laco = (agora: number) => {
    raf = 0; if (morto || parado || document.hidden) return; raf = requestAnimationFrame(laco);
    if (economia && agora < rolou) return; // a rolagem da página tem prioridade
    if (quieta() && agora < prox && prox - agora < 60) return; prox = agora + 30;
    const dt = Math.min(0.05, Math.max(0, ant ? (agora - ant) / 1000 : 0.016)); ant = agora; desenhar(dt);
  };
  const pedir = () => { if (!raf && !morto && !parado && pronta) { ant = 0; raf = requestAnimationFrame(laco); } };
  const local = (x: number, y: number) => { const b = tela.getBoundingClientRect(), ex = b.width / (tela.clientWidth || 1), X = (x - b.left) / ex - quadro.cx, Y = (y - b.top) / ex - quadro.cy, d = Math.hypot(X, Y) / quadro.r, k = 1 / (quadro.r * Math.max(1, d / 0.92)); return [X * k, Y * k] as const; };
  let rolou = 0; const rolar = () => { rolou = performance.now() + 120; }; window.addEventListener("scroll", rolar, { passive: true });
  const vis = () => { if (!document.hidden) pedir(); }; document.addEventListener("visibilitychange", vis);
  const perdeu = (e: Event) => { e.preventDefault(); if (!morto) { parado = true; aoPerder(); } }; tela.addEventListener("webglcontextlost", perdeu);
  let visto = true; const io = new IntersectionObserver((es) => { visto = es[es.length - 1]!.isIntersecting; if (!visto) { cancelAnimationFrame(raf); raf = 0; } else pedir(); }); io.observe(tela);
  const ro = new ResizeObserver(medir); ro.observe(tela);
  // tudo é calculado: a esfera está pronta assim que o tamanho é conhecido
  requestAnimationFrame(() => { if (morto) return; pronta = true; medir(); desenhar(0); aoPronto(); pedir(); });
  return {
    tela, quadro, maquina, medir,
    onda: (x, y, forca = 1) => { const [a, b] = local(x, y); choque.v += a * 3.4 * forca; choque.w += b * 3.4 * forca; vel.rede += 0.7 * forca; const w = ondas.reduce((m, c) => (c.f === 0 ? c : m.f === 0 || m.t > c.t ? m : c)); w.x = a; w.y = -b; w.t = 0; w.f = forca; pedir(); },
    ponteiro: (x, y, aperta = false) => { [alvoP.x, alvoP.y] = local(x, y); alvoP.z = aperta ? 1 : 0.6; pedir(); },
    soltar: () => { alvoP.x = 0; alvoP.y = 0; alvoP.z = 0; },
    nivel: (f) => { ler = f; },
    vida: () => ({ gira: at.gira, brilho: at.brilho, som: calor }),
    calma: (s) => { economia = s; },
    pausar: (s) => { parado = s; if (s) { cancelAnimationFrame(raf); raf = 0; } else pedir(); },
    destruir: () => { morto = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); window.removeEventListener("scroll", rolar); document.removeEventListener("visibilitychange", vis); tela.removeEventListener("webglcontextlost", perdeu); for (const g of [pF, pM, pR, pV, pc]) gl.deleteProgram(g.p); for (const v of [vazio, vM, vR]) gl.deleteVertexArray(v); buffers.forEach((b) => gl.deleteBuffer(b)); gl.getExtension("WEBGL_lose_context")?.loseContext(); tela.remove(); },
  };
}
