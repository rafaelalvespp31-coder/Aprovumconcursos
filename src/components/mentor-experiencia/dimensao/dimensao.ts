import { calibre, DENTES, engrenar, RAIO, type Malha } from "./malha";
import { CAMPO_F, CAMPO_V, PECA_V, pecaF, SOMBRA_F, SOMBRA_V, INCLINA } from "./shaders";

/**
 * Desenha a base no mesmo contexto da esfera (um só WebGL na página). Quem conta o tempo e os estados é o laço da esfera; a sequência de
 * abertura (sequencia.ts, com GSAP) só mexe em `cena`.
 */
export interface Cena {
  /** 0 = tudo dentro da chapa, 1 = montada */ abre: number;
  /** aceleração do mecanismo */ distorce: number;
  /** o tempo correndo para trás */ quarta: number;
  /** luz da brasa */ luz: number;
}
export interface Montado { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }
export interface Entrada { dt: number; /** px por raio da esfera, centro dela na tela e tamanho da tela, em px do canvas */ raio: number; cx: number; cy: number; W: number; H: number; /** altura da flutuação, em raios */ flutua: number; brilho: number; som: number; gira: number; escuro: number; amb: number; sala: WebGLTexture; interior: WebGLTexture; vao: WebGLVertexArrayObject; nitidez: number }

/** A janela da base em volta da esfera, em raios: para os lados, de onde começa (as garras sobem pela esfera) e até onde vai. */
const LADO = 1.75, CIMA = 0.10, BAIXO = 2.62;
type M4 = Float32Array; type V3 = readonly [number, number, number];
/** Câmera ortográfica da luz: olha para o centro da base a partir de `d`. */
const luzDe = (d: V3, meia: number): M4 => {
  const l = Math.hypot(...d), z = d.map((v) => v / l) as unknown as V3, up: V3 = Math.abs(z[1]) > 0.95 ? [0, 0, -1] : [0, 1, 0], c = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], x0 = c(up, z), xl = Math.hypot(...x0), x = x0.map((v) => v / xl) as unknown as V3, y = c(z, x), o: V3 = [0, -1.1, 0], e = (a: V3) => -(a[0] * o[0] + a[1] * o[1] + a[2] * o[2]), k = 1 / meia, q = -0.45;
  return new Float32Array([x[0] * k, y[0] * k, z[0] * q, 0, x[1] * k, y[1] * k, z[1] * q, 0, x[2] * k, y[2] * k, z[2] * q, 0, e(x) * k, e(y) * k, e(z) * q, 1]);
};

export function criarDimensao(gl: WebGL2RenderingContext, montar: (v: string, f: string) => Montado, luz: string, pbr: string, filme: string, movel: boolean) {
  const pP = montar(PECA_V, pecaF(luz, pbr, filme)), pS = montar(SOMBRA_V, SOMBRA_F), pC = montar(CAMPO_V, CAMPO_F);
  const peca = (m: Malha) => {
    const vao = gl.createVertexArray()!, b = [gl.createBuffer()!, gl.createBuffer()!]; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b[0]!); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[1]!); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ix, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, b, q: m.ix.length };
  };
  const K = calibre(!movel), fixo = peca(K.fixo), sol = peca(K.sol), planeta = peca(K.planeta), ponte = peca(K.ponte), garras = peca(K.garras);
  // dois mapas de profundidade: um visto da caixa de luz, outro visto do alto (o céu do estúdio)
  const mapa = (n: number) => { const t = gl.createTexture()!, f = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, n, n); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, f, n }; };
  const mSol = mapa(movel ? 640 : 1024), mCeu = mapa(movel ? 320 : 512), ci = Math.cos(INCLINA), si = Math.sin(INCLINA), kSol = luzDe([-0.605, 0.644 * ci + 0.468 * si, -0.644 * si + 0.468 * ci], 1.75), kCeu = luzDe([0, 1, 0], 1.45);
  const cena: Cena = { abre: 1, distorce: 0, quarta: 0, luz: 1 }; let w = 0, h = 0, fb: WebGLFramebuffer | null = null, rc: WebGLRenderbuffer | null = null, rz: WebGLRenderbuffer | null = null, tx: WebGLTexture | null = null, ft: WebGLFramebuffer | null = null, tf: WebGLTexture | null = null, ff: WebGLFramebuffer | null = null;
  let giro = 0.3, onda = 0, menu = 0, menuAlvo = 0, vis = 1, visAlvo = 1, agita = 0;
  const soltar = () => { gl.deleteFramebuffer(fb); gl.deleteFramebuffer(ft); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rz); gl.deleteTexture(tx); gl.deleteTexture(tf); gl.deleteFramebuffer(ff); fb = ft = rc = rz = tx = tf = ff = null; };
  const telas = (k: number) => {
    const nw = Math.ceil((LADO * 2 * k) / 64) * 64, nh = Math.ceil(((CIMA + BAIXO) * k) / 64) * 64; if (fb && nw <= w && nw > w * 0.6) return; soltar(); w = nw; h = nh; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
    rz = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rz);
    tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    ft = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ft); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
    // a frente das garras e do colar, que passa por cima da esfera
    tf = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tf); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b); ff = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ff); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tf, 0);
  };
  return {
    cena,
    /** toque: um anel de luz abre pelo metal e o mecanismo acelera por um momento */
    pulsar: () => { onda = 0.001; agita = 1; },
    /** 1 = o menu está aberto: a base recua para trás do vidro */
    menu: (v: number) => { menuAlvo = v; },
    /** 0 = a tela tem outra coisa a mostrar: nada é desenhado */
    mostrar: (v: number, ja = false) => { visAlvo = v; if (ja) vis = v; },
    /** Avança e desenha fora da tela. Devolve falso quando não há nada a mostrar. */
    preparar(e: Entrada): boolean {
      const q = (v: number) => 1 - Math.exp(-e.dt * v); menu += (menuAlvo - menu) * q(5); vis += (visAlvo - vis) * q(6); agita += -agita * q(1.3); if (onda) { onda += e.dt * 0.8; if (onda > 1.1) onda = 0; }
      const v = vis * (1 - menu * 0.35); giro = (giro + e.dt * (0.11 + cena.distorce * 1.5 - cena.quarta * 2 + agita * 0.9 + e.gira * 0.22 + e.som * 0.7)) % (Math.PI * 2 * DENTES.sol); if (v * Math.min(1, cena.abre * 4) < 0.004) return false;
      telas(Math.min(movel ? 200 : 260, e.raio) * Math.max(0.6, e.nitidez)); const k = w / (LADO * 2), g = engrenar(giro), falta = 1 - cena.abre, uma = (a: number, x = 0, z = 0) => [Math.cos(a), Math.sin(a), x, z];
      const poe = (p: { vao: WebGLVertexArrayObject; q: number }, prog: Montado, dados: number[], sobe: number, n = 1) => { gl.uniform4fv(prog.u("uPeca"), new Float32Array(dados)); gl.uniform1f(prog.u("uSobe"), sobe); gl.bindVertexArray(p.vao); if (n > 1) gl.drawElementsInstanced(gl.TRIANGLES, p.q, gl.UNSIGNED_INT, 0, n); else gl.drawElements(gl.TRIANGLES, p.q, gl.UNSIGNED_INT, 0); };
      const planetas = g.planetas.flatMap((a, i) => { const f = giro + (i / DENTES.planetas) * Math.PI * 2; return uma(a, RAIO.orbita * Math.cos(f), RAIO.orbita * Math.sin(f)); });
      const tudo = (prog: Montado) => { poe(fixo, prog, uma(0), 0); poe(sol, prog, uma(g.sol), falta * 0.24); poe(planeta, prog, planetas, falta * 0.24, DENTES.planetas); poe(ponte, prog, uma(giro), falta * 0.34); poe(garras, prog, uma(0), falta * 0.75); };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.useProgram(pS.p); for (const [m, l] of [[mSol, kSol], [mCeu, kCeu]] as const) { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.n, m.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(pS.u("uSol"), false, l); tudo(pS); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); [e.sala, e.interior, mSol.t, mCeu.t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.useProgram(pP.p); ["uSala", "uI", "uMapaSol", "uMapaCeu"].forEach((n, i) => gl.uniform1i(pP.u(n), i)); gl.uniform1f(pP.u("uAmb"), e.amb); gl.uniform1f(pP.u("uEscuro"), e.escuro); gl.uniform1f(pP.u("uInteraction"), onda); gl.uniform1f(pP.u("uFrente"), 0); gl.uniform1f(pP.u("uPx"), 1 / k); gl.uniform1f(pP.u("uLightIntensity"), cena.luz * (0.40 + e.brilho * 0.45) + agita * 0.7 + e.som * 0.9);
      gl.uniform2f(pP.u("uTela"), w, h); gl.uniform3f(pP.u("uE"), w / 2, CIMA * k, k); gl.uniform3f(pP.u("uSpherePosition"), 0, 0, 0); gl.uniformMatrix4fv(pP.u("uSol"), false, kSol); gl.uniformMatrix4fv(pP.u("uCeu"), false, kCeu); tudo(pP);
      const passar = (d: WebGLFramebuffer) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
      passar(ft!); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(pP.u("uFrente"), 1); poe(garras, pP, uma(0), falta * 0.75); passar(ff!); gl.disable(gl.DEPTH_TEST); return true;
    },
    /** Desenha na tela o que foi preparado (com o framebuffer da tela já ligado). */
    pintar(e: Entrada, frente = false) {
      gl.useProgram(pC.p); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, frente ? tf : tx); gl.uniform1i(pC.u("uTex"), 4); gl.uniform1f(pC.u("uChao"), frente ? 0 : 1); gl.uniform1f(pC.u("uSurge"), vis * (1 - menu * 0.35) * Math.min(1, cena.abre * 3)); gl.uniform1f(pC.u("uEscuro"), e.escuro);
      const x = (v: number) => (v / e.W) * 2 - 1, y = (v: number) => 1 - (v / e.H) * 2; gl.uniform4f(pC.u("uCaixa"), x(e.cx - LADO * e.raio), y(e.cy + BAIXO * e.raio), x(e.cx + LADO * e.raio), y(e.cy - CIMA * e.raio)); gl.bindVertexArray(e.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
destruir() { soltar(); for (const g of [pP, pS, pC]) gl.deleteProgram(g.p); for (const p of [fixo, sol, planeta, ponte, garras]) { gl.deleteVertexArray(p.vao); p.b.forEach((x) => gl.deleteBuffer(x)); } for (const m of [mSol, mCeu]) { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.f); } },
  };
}
export type Dimensao = ReturnType<typeof criarDimensao>;
