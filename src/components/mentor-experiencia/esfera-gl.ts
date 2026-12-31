import { ALVOS, criarMaquina, type Alvo, type Estado, type Maquina } from "./estado";
import { ARCO_F, ARCO_N, ARCO_V, CASCA, CHAO_F, DESCE_F, DISCO_V, FUNDO_F, MALHA_V, malhaMarca, MARCA_F, MARCA_V, NARCOS, NFOCOS, NONDAS, POEIRA_F, POEIRA_V, PORTA_F, PORTA_V, QUADRO, REDE_F, REDE_V, SALA, SOBE_F, TELA_V, VIDRO_F, VIDRO_V, VOLUME_F } from "./cristal";
import { redeNervosa } from "./neuronios";

/**
 * A esfera do Mentor viva: um globo de cristal em 3D (cristal.ts) com uma rede nervosa presa à parede dele (neuronios.ts). Ela se volta para quem olha,
 * os nervos perto do dedo esquentam, o toque corre pelo vidro e a voz move tudo. O interior é desenhado em HDR fora da tela; volume, bloom e a óptica
 * do vidro são somados na composição. WebGL2 puro, um único contexto: a tela vai da página
 * inicial para a experiência e volta.
 */
export { RETRATO } from "./retrato";
/** Área desenhada em volta da esfera, em raios. */
export const MARGEM = 1.3;

export interface Quadro { /** centro e raio da esfera em px CSS dentro da tela */ cx: number; cy: number; r: number }
export interface EsferaViva {
  tela: HTMLCanvasElement;
  quadro: Quadro;
  maquina: Maquina;
  /** sombra e luz do cristal no chão: 1 na página inicial, 0 dentro da experiência */
  chao: (v: number, ja?: boolean) => void;
  /** empurrão a partir de um ponto (coordenadas de tela): a esfera balança e uma onda corre pelo vidro */
  onda: (x: number, y: number, forca?: number) => void;
  /** ponteiro sobre a esfera (coordenadas de tela) ou nulo quando sai; os neurônios perto do dedo acendem, mais ainda com `aperta` */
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
  const gl = tela.getContext("webgl2", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null; // sem HDR fica o retrato
  const compilar = (tipo: number, src: string) => { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const falhas: string[] = [], montar = (vert: string, frag: string) => {
    const p = gl.createProgram()!; for (const s of [compilar(gl.VERTEX_SHADER, vert), compilar(gl.FRAGMENT_SHADER, frag)]) { gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) falhas.push(gl.getShaderInfoLog(s) ?? "?"); gl.deleteShader(s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) falhas.push(gl.getProgramInfoLog(p) ?? "?");
    const l = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!l.has(n)) l.set(n, gl.getUniformLocation(p, n)); return l.get(n)!; } };
  };
  const pF = montar(DISCO_V, FUNDO_F), pM = montar(MARCA_V, MARCA_F), pR = montar(REDE_V, REDE_F), pP = montar(POEIRA_V, POEIRA_F), pL = montar(DISCO_V, VOLUME_F), pD = montar(TELA_V, DESCE_F), pS = montar(TELA_V, SOBE_F), pV = montar(VIDRO_V, VIDRO_F), pG = montar(MALHA_V, POEIRA_F), pC = montar(VIDRO_V, CHAO_F), pT = montar(PORTA_V, PORTA_F), pA = montar(ARCO_V, ARCO_F), progs = [pT, pA, pG, pC, pF, pM, pR, pP, pL, pD, pS, pV];
  const leve = document.documentElement.hasAttribute("data-leve"), movel = leve || matchMedia("(pointer: coarse)").matches;
  if (falhas.length) { if (process.env.NODE_ENV !== "production") console.error(falhas.join("\n")); return null; }
  const vazio = gl.createVertexArray()!, vM = gl.createVertexArray()!, vR = gl.createVertexArray()!, vT = gl.createVertexArray()!, buffers = [0, 1, 2, 3].map(() => gl.createBuffer()!), marca = malhaMarca(), rede = redeNervosa(11, movel ? 44 : 60, 5, !movel); // no celular o fio tem 4 faces e menos detalhe do que o olho alcança nele
  gl.bindVertexArray(vM); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]!); gl.bufferData(gl.ARRAY_BUFFER, marca, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
  gl.bindVertexArray(vR); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]!); gl.bufferData(gl.ARRAY_BUFFER, rede.vertices, gl.STATIC_DRAW); for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[2]!); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, rede.indices, gl.STATIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);

  let morto = false, pronta = false;
  // a sala que o vidro reflete chega depois; até lá, um cinza neutro
  const sala = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, sala); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 150, 156, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const foto = new Image(); foto.src = SALA; foto.decode().then(() => { if (morto) return; gl.bindTexture(gl.TEXTURE_2D, sala); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, foto); gl.generateMipmap(gl.TEXTURE_2D); if (pronta) desenhar(0); }, () => {});

  // a casca do globo (traçada fora daqui) nas duas luzes; sem ela não há vidro, então a esfera só entra quando chega
  const cascas = CASCA.map(() => gl.createTexture()!), chegou = Promise.all(CASCA.map(async (src, i) => {
    const f = new Image(); f.src = src; await f.decode(); if (morto) return; gl.bindTexture(gl.TEXTURE_2D, cascas[i]!); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }));

  // ---- telas internas em HDR: a cena (com antisserrilhado), o volume e os níveis do bloom
  interface Alvo2 { fb: WebGLFramebuffer; tx: WebGLTexture; n: number }
  let nitidez = 1, usada = 1, lento = 0, lado = 0, cena: { fb: WebGLFramebuffer; cor: WebGLRenderbuffer; prof: WebGLRenderbuffer } | null = null, limpa: Alvo2 | null = null, volume: Alvo2 | null = null, desce: Alvo2[] = [];
  const LMAX = leve ? 448 : movel ? 576 : 896, amostras = Math.min(leve ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES) as number);
  const alvo2 = (n: number, mips = false): Alvo2 => {
    const tx = gl.createTexture()!, fb = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(n)) + 1 : 1, gl.RGBA16F, n, n);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); return { fb, tx, n };
  };
  const soltarTelas = () => { for (const a of [limpa, volume, ...desce]) if (a) { gl.deleteFramebuffer(a.fb); gl.deleteTexture(a.tx); } if (cena) { gl.deleteFramebuffer(cena.fb); gl.deleteRenderbuffer(cena.cor); gl.deleteRenderbuffer(cena.prof); } cena = limpa = volume = null; desce = []; };
  /** Garante telas do tamanho certo para este raio. Só refaz quando falta resolução ou sobra muita. */
  const telas = (raio: number) => {
    const quer = Math.min(LMAX, Math.max(256, Math.ceil((raio * 2 * QUADRO * nitidez) / 64) * 64)); if (cena && quer <= lado && quer > lado * 0.3 && nitidez === usada) return; usada = nitidez; soltarTelas(); lado = quer;
    const fb = gl.createFramebuffer()!, cor = gl.createRenderbuffer()!, prof = gl.createRenderbuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER, cor); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, amostras, gl.RGBA16F, lado, lado); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cor);
    gl.bindRenderbuffer(gl.RENDERBUFFER, prof); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, amostras, gl.DEPTH_COMPONENT24, lado, lado); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, prof);
    cena = { fb, cor, prof }; limpa = alvo2(lado, true); volume = alvo2(lado >> 2); desce = [1, 2, 3, 4].map((i) => alvo2(lado >> i));
  };
  telas(200); gl.bindFramebuffer(gl.FRAMEBUFFER, cena!.fb); const inteira = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, limpa!.fb);
  if (!inteira || gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.getExtension("WEBGL_lose_context")?.loseContext(); return null; }
  // as lâmpadas da rede: três corpos bem separados ficam sempre acesos; as outras duas vão aonde há um disparo
  const lampadas = rede.corpos.slice(0, 1); while (lampadas.length < NFOCOS) lampadas.push(rede.corpos.reduce((m, c) => { const d = (o: typeof c) => Math.min(...lampadas.map((l) => Math.hypot(l[0] - o[0], l[1] - o[1], l[2] - o[2]))); return d(c) > d(m) ? c : m; }));
  // ---- atividade: nada aqui se repete. Um disparo nasce num corpo, corre pelos fios, pode soltar um arco até um vizinho e acordar esse vizinho
  type P3 = readonly [number, number, number]; const FIXAS = 3, calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, sorte = Math.random, dist = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const vizinhos = rede.corpos.map((c) => rede.corpos.map((o, i) => ({ i, d: dist(c, o) })).filter((x) => x.d > 0.17 && x.d < 0.46).sort((a, b) => a.d - b.d).slice(0, 7).map((x) => x.i));
  const disparos = Array.from({ length: NONDAS }, () => ({ c: 0, s: 0, idade: 9, vel: 1, f: 0, segue: -1, falta: 0 })), arcos = Array.from({ length: NARCOS }, () => ({ de: 0, ate: 0, s: 0, vida: 9, f: 0 })), acesas = [0, 1].map(() => ({ c: 0, idade: 9, f: 0 })); let espera = 0.6, vez = 0, economico = leve ? 1 : 0;
  const disparar = (c: number, f: number) => {
    const o = disparos.reduce((m, d) => (d.idade * d.vel > m.idade * m.vel ? d : m)), v = vizinhos[c]!; Object.assign(o, { c, s: sorte() * 90, idade: 0, vel: 0.42 + sorte() * 0.4, f, segue: -1 }); const l = acesas[vez++ % 2]!; if (l.f * Math.exp(-l.idade * 1.7) < f) Object.assign(l, { c, idade: 0, f });
    if (!v.length) return; const alvo = v[Math.floor(sorte() * v.length)]!, a = arcos.find((x) => x.vida > 1.1); if (f > 0.5 && !economico && !calmo && a && sorte() < 0.5) Object.assign(a, { de: c, ate: alvo, s: sorte() * 60, vida: 0, f: 0.55 + f * 0.45 });
    if (f > 0.45 && sorte() < 0.6) { o.segue = alvo; o.falta = dist(rede.corpos[c]!, rede.corpos[alvo]!); }
  };
  // partículas que andam pelas rotas: ao chegar, seguem por outra que comece ali perto
  const PORTADORES = calmo ? 0 : movel ? 54 : 110, rotas = rede.rotas.filter((r) => r.length > 5), carga = new Float32Array(PORTADORES * 4), porta = Array.from({ length: PORTADORES }, () => ({ r: Math.floor(sorte() * rotas.length), u: sorte(), v: 0.05 + sorte() * 0.13, f: 0.25 + sorte() ** 2 * 0.75, idade: sorte() * 3, volta: sorte() < 0.5 }));
  const andar = (dt: number, ritmo: number) => porta.forEach((x, i) => {
    let r = rotas[x.r]!; x.idade += dt; x.u += (x.v * ritmo * dt) / (r.length * 0.018) * (0.75 + 0.45 * Math.sin(x.idade * 2.3 + i));
    if (x.u >= 1) { const fim = x.volta ? r[0]! : r[r.length - 1]!; let m = Math.floor(sorte() * rotas.length), md = 9, inv = false; for (let k = 0; k < 14; k++) { const j = Math.floor(sorte() * rotas.length), q = rotas[j]!, a = dist(q[0]!, fim), b = dist(q[q.length - 1]!, fim); if (Math.min(a, b) < md) { md = Math.min(a, b); m = j; inv = b < a; } } x.r = m; x.u = 0; x.volta = inv; x.v = 0.05 + sorte() * 0.13; r = rotas[m]!; }
    const u = (x.volta ? 1 - x.u : x.u) * (r.length - 1), k = Math.min(r.length - 2, Math.floor(u)), w = u - k, a = r[k]!, b = r[k + 1]!, ponta = Math.min(1, x.u * 7, (1 - x.u) * 7); carga.set([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w, x.f * ponta], i * 4);
  });
  if (PORTADORES) { gl.bindVertexArray(vT); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[3]!); gl.bufferData(gl.ARRAY_BUFFER, carga.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); }
  /** passa o tempo da atividade; `vivo` é a energia do momento (repouso perto de 0,4; acordada ou falando, mais) */
  const agir = (dt: number, vivo: number) => {
    espera -= dt * (0.55 + vivo) * (calmo ? 0.45 : 1); // com menos movimento, só a luz percorre os fios, sem pressa
     if (espera <= 0) { espera = 0.22 + sorte() * 0.75 + (sorte() < 0.15 ? 0.8 : 0); disparar(Math.floor(sorte() * rede.corpos.length), sorte() < 0.28 ? 1.4 : 0.6 + sorte() * 0.55); }
    for (const d of disparos) { d.idade += dt; if (d.segue >= 0 && d.idade * d.vel > d.falta) { const c = d.segue, f = d.f * 0.72; d.segue = -1; disparar(c, f); } }
    for (const a of arcos) a.vida += dt; for (const l of acesas) l.idade += dt; if (PORTADORES) andar(dt, 0.7 + vivo * 1.1);
  };
  const GRAOS = movel ? 260 : 520, PONTOS = movel ? 1100 : 1700, focos = new Float32Array(NFOCOS * 4), orig = new Float32Array(NONDAS * 4), frente = new Float32Array(NONDAS * 2), deA = new Float32Array(NARCOS * 4), ateA = new Float32Array(NARCOS * 4), vidaA = new Float32Array(NARCOS * 2), html = document.documentElement;

  const quadro: Quadro = { cx: 0, cy: 0, r: 1 }, maquina = criarMaquina(aoMudar);
  const at: Alvo = { ...ALVOS.repouso }, vel = { aperto: 0, rede: 0 }, ondas = [0, 1, 2].map(() => ({ x: 0, y: 0, t: 0, f: 0 })), choque = { x: 0, y: 0, v: 0, w: 0 }, alvoP = { x: 0, y: 0, z: 0 }, p = { x: 0, y: 0, z: 0 };
  let chao = 1, chaoAlvo = 1, amb = 0, raf = 0, parado = false, ant = 0, t = 0, liq = 0, volta = 0, nv = 0, calor = 0, dpr = 1, ler: (() => number) | null = null, economia = true, prox = 0, media = 16, ritmo30 = leve, mexeu = performance.now();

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
    t += dt; agir(dt, at.brilho + nv * at.voz * 1.4 + at.varre * 0.5); liq += dt * at.fluxo * 1.6; volta += dt * at.gira * (calmo ? 0 : 1); const v = ler ? Math.min(1, Math.max(0, ler())) : 0; nv += (v - nv) * (v > nv ? 0.5 : 0.14); calor += (nv * at.voz - calor) * (1 - Math.exp(-dt * 2.2)); // a luz segue a voz devagar: sobe e desce, sem piscar
    const kp = 1 - Math.exp(-dt * 6); p.x += (alvoP.x - p.x) * kp; p.y += (alvoP.y - p.y) * kp; p.z += (alvoP.z - p.z) * (1 - Math.exp(-dt * 12));
    const resp = Math.sin(t * 0.95), som = nv * at.voz, raio = quadro.r * dpr * (1 - at.aperto + som * 0.02);
    // olha para o ponteiro; sem ninguém, vagueia devagar
    const anda = calmo ? 0 : 1, orbX = anda * (Math.sin(t * 0.37) * 0.075 + Math.sin(t * 0.83 + 2) * 0.016), orbY = anda * (Math.cos(t * 0.31 + 1) * 0.055 + Math.sin(t * 0.71) * 0.012), yaw = p.x * 0.42 + orbX + choque.x, tilt = p.y * 0.38 + orbY + choque.y;
    // a câmera orbita de leve em volta do globo; a marca sente só uma fração disso e continua estável
    const ym = yaw - orbX * 0.72, tm = tilt - orbY * 0.72, cy = Math.cos(ym), sy = Math.sin(ym), cx = Math.cos(tm), sx = Math.sin(tm);
    const giro = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
    // a rede gira em volta da marca, num eixo um pouco tombado, e acompanha o olhar
    const a1 = yaw * 1.3 + volta, a2 = tilt * 1.2 + 0.18, c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2), giroRede = [c1, s2 * s1, -c2 * s1, 0, c2, s2, s1, -s2 * c1, c2 * c1];
    const brilho = at.brilho * (1 + resp * 0.025) + calor * 0.4, esc = at.rede + resp * 0.006 + som * 0.03, o: number[] = []; for (const w of ondas) { if (w.f) { w.t += dt; if (w.t > 2.4) w.f = 0; } o.push(w.x, w.y, w.t, w.f); }
    // onde cada lâmpada está agora, já com a ampliação do vidro
    lampadas.forEach((fixa, i) => { const e = i < FIXAS ? null : acesas[i - FIXAS]!, c = e ? rede.corpos[e.c]! : fixa, pulso = e ? (1 - Math.exp(-e.idade * 13)) * Math.exp(-e.idade * 1.7) * e.f * 1.55 : 0; const g = giroRede, x = (g[0]! * c[0] + g[3]! * c[1] + g[6]! * c[2]) * esc, y = (g[1]! * c[0] + g[4]! * c[1] + g[7]! * c[2]) * esc, z = (g[2]! * c[0] + g[5]! * c[1] + g[8]! * c[2]) * esc, l = 1.16 - 0.17 * (x * x + y * y); focos.set([x * l, y * l, z, (e ? pulso : 0.44 + 0.09 * Math.sin(t * 0.31 + i * 2.1) + 0.05 * Math.sin(t * 0.87 + i * 4.3) + calor * 0.7) * (0.55 + brilho * 0.55)], i * 4); });
    telas(raio); const L = lado, E = L / 2 / QUADRO, escuro = html.dataset.tema === "escuro", ambAlvo = escuro ? 0.34 : 0.95, flutua = anda * 0.034 * Math.sin(t * 0.85) * chao; // flutua na página; no menu, assenta no centro da roda
    amb += (ambAlvo - amb) * (dt && amb ? 1 - Math.exp(-dt * 6) : 1);
    const tex = (i: number, x: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }, usar = (g: typeof pR) => { gl.useProgram(g.p); gl.uniform1f(g.u("uBri"), brilho); gl.uniform1f(g.u("uT"), t); gl.uniform1f(g.u("uSolto"), anda); gl.uniform1f(g.u("uNv"), som); gl.uniform1i(g.u("uSala"), 0); gl.uniform1f(g.u("uAmb"), amb); gl.uniform4fv(g.u("uFoco"), focos); };
    const comum = (g: typeof pR) => { usar(g); gl.uniformMatrix3fv(g.u("uGiro"), false, giro); gl.uniformMatrix3fv(g.u("uRede"), false, giroRede); gl.uniform2f(g.u("uTela"), L, L); gl.uniform3f(g.u("uE"), L / 2, L / 2, E); }, quad = () => { gl.bindVertexArray(vazio); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    // 1. o interior, em luz linear
    tex(0, sala); gl.bindFramebuffer(gl.FRAMEBUFFER, cena!.fb); gl.viewport(0, 0, L, L); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); comum(pF); quad(); gl.enable(gl.DEPTH_TEST);
    comum(pM); gl.bindVertexArray(vM); gl.uniform1f(pM.u("uMarca"), 0.49); gl.uniform1f(pM.u("uAlto"), 0.02); gl.drawArrays(gl.TRIANGLES, 0, marca.length / 7);
    comum(pR); gl.bindVertexArray(vR); gl.uniform1f(pR.u("uEsc"), esc); gl.uniform1f(pR.u("uVar"), at.varre); gl.uniform1f(pR.u("uPulso"), liq * 0.42); gl.uniform1f(pR.u("uNv"), calor);
    for (const [i, d] of disparos.entries()) { const c = rede.corpos[d.c]!, R = d.idade * d.vel; orig.set([c[0], c[1], c[2], d.s], i * 4); frente.set([R, d.f * Math.max(0, 1 - R / 1.15) * Math.min(1, d.idade * 9)], i * 2); } gl.uniform4fv(pR.u("uOrig"), orig); gl.uniform2fv(pR.u("uFrente"), frente);
    const d = Math.min(0.95, Math.hypot(p.x, p.y)); gl.uniform3f(pR.u("uDedo"), p.z > 0.05 ? p.x * p.z : 0, p.z > 0.05 ? -p.y * p.z : 0, p.z > 0.05 ? Math.sqrt(1 - d * d) * p.z : 0); gl.drawElements(gl.TRIANGLES, rede.indices.length, gl.UNSIGNED_INT, 0);
    gl.depthMask(false); comum(pP); gl.bindVertexArray(vazio); gl.drawArrays(gl.POINTS, 0, GRAOS >> economico);
    if (PORTADORES) { comum(pT); gl.uniform1f(pT.u("uEsc"), esc); gl.bindVertexArray(vT); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[3]!); gl.bufferSubData(gl.ARRAY_BUFFER, 0, carga); gl.drawArrays(gl.POINTS, 0, PORTADORES >> economico); gl.bindVertexArray(vazio); }
    if (arcos.some((a) => a.vida < 1.1)) { arcos.forEach((a, i) => { const x = rede.corpos[a.de]!, y = rede.corpos[a.ate]!; deA.set([x[0], x[1], x[2], 0], i * 4); ateA.set([y[0], y[1], y[2], a.s], i * 4); vidaA.set([a.vida, a.vida < 1.1 ? a.f * (0.7 + brilho * 0.5) : 0], i * 2); }); comum(pA); gl.uniform1f(pA.u("uEsc"), esc); gl.uniform4fv(pA.u("uDe"), deA); gl.uniform4fv(pA.u("uAte"), ateA); gl.uniform2fv(pA.u("uVida"), vidaA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (ARCO_N + 1) * 2, NARCOS * 3); }
    comum(pG); gl.uniform1f(pG.u("uN"), PONTOS); gl.uniform1f(pG.u("uNv"), calor); gl.uniform4fv(pG.u("uOnda"), o); gl.uniform3f(pG.u("uDedo"), p.z > 0.05 ? p.x * p.z : 0, p.z > 0.05 ? -p.y * p.z : 0, p.z > 0.05 ? Math.sqrt(1 - d * d) * p.z : 0); gl.drawArrays(gl.POINTS, 0, PONTOS); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cena!.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, limpa!.fb); gl.blitFramebuffer(0, 0, L, L, 0, 0, L, L, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cena!.fb); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); tex(1, limpa!.tx); gl.generateMipmap(gl.TEXTURE_2D);
    // 2. luz volumétrica, em um quarto do tamanho
    gl.disable(gl.BLEND); const em = (a: Alvo2) => { gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.viewport(0, 0, a.n, a.n); }; em(volume!); comum(pL); gl.uniform1f(pL.u("uNv"), calor); quad();
    // 3. bloom: desce quatro níveis e sobe somando
    gl.useProgram(pD.p); gl.uniform1i(pD.u("uI"), 1); desce.forEach((a, i) => { const de = i ? desce[i - 1]! : limpa!; em(a); tex(1, de.tx); gl.uniform2f(pD.u("uPx"), 1 / de.n, 1 / de.n); gl.uniform1f(pD.u("uCorte"), i ? 0 : 0.95); quad(); });
    gl.useProgram(pS.p); gl.uniform1i(pS.u("uI"), 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const i of [2, 1]) { const de = i === 2 ? desce[3]! : desce[2]!; em(i === 2 ? desce[2]! : desce[1]!); tex(1, de.tx); gl.uniform2f(pS.u("uPx"), 1 / de.n, 1 / de.n); quad(); }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    // 4. na tela: o chão e o cristal
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    chao += (chaoAlvo - chao) * (1 - Math.exp(-dt * 7)); if (chao > 0.004) { gl.useProgram(pC.p); gl.uniform2f(pC.u("uTela"), tela.width, tela.height); gl.uniform3f(pC.u("uE"), quadro.cx * dpr, quadro.cy * dpr, quadro.r * dpr); for (const [n, x] of [["uForca", chao], ["uEscuro", escuro ? 1 : 0], ["uAltura", flutua], ["uBri", brilho], ["uT", t]] as const) gl.uniform1f(pC.u(n), x); quad(); }
    tex(1, limpa!.tx); tex(2, volume!.tx); tex(3, desce[1]!.tx); usar(pV); ["uI", "uVol", "uGlow"].forEach((n, i) => gl.uniform1i(pV.u(n), i + 1)); gl.uniform4fv(pV.u("uOnda"), o);  tex(4, cascas[0]!); tex(5, cascas[1]!); gl.uniform1i(pV.u("uC0"), 4); gl.uniform1i(pV.u("uC1"), 5); gl.uniform1f(pV.u("uTema"), Math.min(1, Math.max(0, (0.95 - amb) / 0.61))); gl.uniform1f(pV.u("uNivel"), Math.max(0, Math.log2((E * 1.08) / raio)));
    gl.uniform2f(pV.u("uTela"), tela.width, tela.height); gl.uniform3f(pV.u("uE"), quadro.cx * dpr, (quadro.cy - flutua * quadro.r) * dpr, raio); quad();
  };
  const quieta = () => economia && maquina.estado === "repouso" && !ondas.some((w) => w.f) && Math.abs(vel.aperto) < 0.02 && Math.abs(alvoP.x - p.x) + Math.abs(alvoP.y - p.y) < 0.02;
  const laco = (agora: number) => {
    raf = 0; if (morto || parado || document.hidden) return; raf = requestAnimationFrame(laco);
    if (economia && agora < rolou) return; // a rolagem da página tem prioridade
    // 60 quadros enquanto o aparelho acompanha; quieta há um tempo, ou se ele não acompanha, 30 bastam e poupam bateria
    if (quieta() && (ritmo30 || agora - mexeu > 25_000) && agora < prox && prox - agora < 60) return; prox = agora + 30; if (ant && agora - ant < 200 && !ritmo30) { media += ((agora - ant) - media) * 0.04; if (media > 23) ritmo30 = true; }
    // aparelho que não acompanha: o interior passa a ser desenhado menor (o vidro e a borda continuam na resolução da tela)
    if (ant && agora - ant < 400) { lento += (agora - ant > 46 ? 1 : -1); lento = Math.max(0, lento); if (lento > 24 && nitidez > 0.5) { nitidez *= 0.75; lento = 0; economico = 1; } else if (lento > 260) { parado = true; aoPerder(); return; /* nem no mínimo ele acompanha: aí sim fica a imagem */ } }
    const dt = Math.min(0.05, Math.max(0, ant ? (agora - ant) / 1000 : 0.016)); ant = agora; desenhar(dt);
  };
  const pedir = () => { if (!raf && !morto && !parado && pronta) { ant = 0; raf = requestAnimationFrame(laco); } };
  const local = (x: number, y: number) => { const b = tela.getBoundingClientRect(), ex = b.width / (tela.clientWidth || 1), X = (x - b.left) / ex - quadro.cx, Y = (y - b.top) / ex - quadro.cy, d = Math.hypot(X, Y) / quadro.r, k = 1 / (quadro.r * Math.max(1, d / 0.92)); return [X * k, Y * k] as const; };
  let rolou = 0; const rolar = () => { rolou = performance.now() + 120; mexeu = performance.now(); }, tocou = () => { mexeu = performance.now(); }; window.addEventListener("pointerdown", tocou, { passive: true }); window.addEventListener("scroll", rolar, { passive: true });
  const vis = () => { if (!document.hidden) pedir(); }; document.addEventListener("visibilitychange", vis);
  const perdeu = (e: Event) => { e.preventDefault(); if (!morto) { parado = true; aoPerder(); } }; tela.addEventListener("webglcontextlost", perdeu);
  let visto = true; const io = new IntersectionObserver((es) => { visto = es[es.length - 1]!.isIntersecting; if (!visto) { cancelAnimationFrame(raf); raf = 0; } else pedir(); }); io.observe(tela);
  const ro = new ResizeObserver(medir); ro.observe(tela);
  // tudo é calculado: a esfera está pronta assim que o tamanho é conhecido
  chegou.then(() => requestAnimationFrame(() => { if (morto || parado) return; pronta = true; medir(); desenhar(0); aoPronto(); pedir(); }), () => { if (!morto) aoPerder(); });
  return {
    tela, quadro, maquina, medir,
    chao: (v, ja) => { chaoAlvo = v; if (ja) chao = v; pedir(); },
    onda: (x, y, forca = 1) => { const [a, b] = local(x, y); choque.v += a * 3.4 * forca; choque.w += b * 3.4 * forca; vel.rede += 0.7 * forca; const w = ondas.reduce((m, c) => (c.f === 0 ? c : m.f === 0 || m.t > c.t ? m : c)); w.x = a; w.y = -b; w.t = 0; w.f = forca; if (!calmo) disparar(Math.floor(sorte() * rede.corpos.length), 1.1 * forca); pedir(); },
    ponteiro: (x, y, aperta = false) => { [alvoP.x, alvoP.y] = local(x, y); alvoP.z = aperta ? 1 : 0.6; pedir(); },
    soltar: () => { alvoP.x = 0; alvoP.y = 0; alvoP.z = 0; },
    nivel: (f) => { ler = f; },
    calma: (s) => { economia = s; },
    pausar: (s) => { parado = s; if (s) { cancelAnimationFrame(raf); raf = 0; } else pedir(); },
    destruir: () => { morto = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); window.removeEventListener("scroll", rolar); window.removeEventListener("pointerdown", tocou); document.removeEventListener("visibilitychange", vis); tela.removeEventListener("webglcontextlost", perdeu); soltarTelas(); gl.deleteTexture(sala); cascas.forEach((c) => gl.deleteTexture(c)); for (const g of progs) gl.deleteProgram(g.p); for (const v of [vazio, vM, vR, vT]) gl.deleteVertexArray(v); buffers.forEach((b) => gl.deleteBuffer(b)); gl.getExtension("WEBGL_lose_context")?.loseContext(); tela.remove(); },
  };
}
