import { malhaFita, malhaNucleo, malhaPrato } from "./malha";
import { CAMPO_F, CAMPO_V, FIOS, FITA_V, fitaF, NUCLEO_V, nucleoF, PRATO_V, pratoF } from "./shaders";

/**
 * Desenha a base 4D no mesmo contexto da esfera (um só WebGL na página). Quem conta o tempo e os estados é o laço da esfera; a sequência
 * de abertura (sequencia.ts, com GSAP) só mexe em `cena`.
 */
export interface Cena {
  /** 0 = nada, 1 = todas as fitas tecidas */ abre: number;
  /** velocidade extra do giro duplo em 4D */ distorce: number;
  /** inclinação no quarto eixo: o anel engorda de um lado e afina do outro */ quarta: number;
  /** luz do núcleo */ luz: number;
}
export interface Montado { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }
export interface Entrada { dt: number; /** px por raio da esfera, centro dela na tela e tamanho da tela, em px do canvas */ raio: number; cx: number; cy: number; W: number; H: number; /** altura da flutuação, em raios */ flutua: number; brilho: number; som: number; gira: number; escuro: number; amb: number; sala: WebGLTexture; interior: WebGLTexture; vao: WebGLVertexArrayObject; nitidez: number }

/** A janela da base em volta da esfera, em raios: para os lados, de onde começa embaixo do centro e até onde vai. */
const LADO = 1.75, CIMA = -0.62, BAIXO = 2.42;

export function criarDimensao(gl: WebGL2RenderingContext, montar: (v: string, f: string) => Montado, luz: string, pbr: string, filme: string, movel: boolean) {
  const pT = montar(FITA_V, fitaF(luz, pbr, filme)), pN = montar(NUCLEO_V, nucleoF(luz, pbr, filme)), pP = montar(PRATO_V, pratoF(luz, pbr, filme)), pC = montar(CAMPO_V, CAMPO_F);
  const peca = (m: { v: Float32Array; ix: Uint32Array }, partes: number[]) => {
    const vao = gl.createVertexArray()!, b = [gl.createBuffer()!, gl.createBuffer()!], n = partes.reduce((a, c) => a + c, 0); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b[0]!); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); let o = 0; partes.forEach((q, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, q, gl.FLOAT, false, n * 4, o * 4); o += q; });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[1]!); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ix, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, b, q: m.ix.length };
  };
  const fita = peca(malhaFita(movel ? 132 : 220, movel ? 6 : 8), [3]), nucleo = peca(malhaNucleo(movel ? 72 : 120, movel ? 14 : 22), [2]), prato = peca(malhaPrato(movel ? 120 : 200), [3, 2]);
  const cena: Cena = { abre: 1, distorce: 0, quarta: 0, luz: 1 }; let w = 0, h = 0, fb: WebGLFramebuffer | null = null, rc: WebGLRenderbuffer | null = null, rz: WebGLRenderbuffer | null = null, tx: WebGLTexture | null = null, ft: WebGLFramebuffer | null = null;
  let t = 0, rola = 0, onda = 0, menu = 0, menuAlvo = 0, vis = 1, visAlvo = 1, agita = 0;
  const soltar = () => { gl.deleteFramebuffer(fb); gl.deleteFramebuffer(ft); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rz); gl.deleteTexture(tx); fb = ft = rc = rz = tx = null; };
  const telas = (k: number) => {
    const nw = Math.ceil((LADO * 2 * k) / 64) * 64, nh = Math.ceil(((CIMA + BAIXO) * k) / 64) * 64; if (fb && nw <= w && nw > w * 0.6) return; soltar(); w = nw; h = nh; const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
    rz = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rz);
    tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    ft = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ft); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
  };
  return {
    cena,
    /** toque: um brilho corre por cada fita e o anel rola mais depressa por um momento */
    pulsar: () => { onda = 0.001; agita = 1; },
    /** 1 = o menu está aberto: a base sai de cena para os botões */
    menu: (v: number) => { menuAlvo = v; },
    /** 0 = a tela tem outra coisa a mostrar: nada é desenhado */
    mostrar: (v: number, ja = false) => { visAlvo = v; if (ja) vis = v; },
    /** Avança e desenha fora da tela. Devolve falso quando não há nada a mostrar. */
    preparar(e: Entrada): boolean {
      const q = (v: number) => 1 - Math.exp(-e.dt * v); menu += (menuAlvo - menu) * q(5); vis += (visAlvo - vis) * q(6); agita += -agita * q(1.3); if (onda) { onda += e.dt * 0.8; if (onda > 1.1) onda = 0; }
      const v = vis * (1 - menu); t += e.dt; rola += e.dt * (0.16 + cena.distorce * 0.9 + agita * 1.5 + e.gira * 0.45 + e.som * 1.2); if (v * Math.min(1, cena.abre * 4) < 0.004) return false;
      telas(Math.min(movel ? 200 : 260, e.raio) * Math.max(0.6, e.nitidez));
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.sala); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.interior);
      const k = w / (LADO * 2), por = (g: Montado, lado: number) => {
        gl.useProgram(g.p); gl.uniform1i(g.u("uSala"), 0); gl.uniform1i(g.u("uI"), 1); gl.uniform1f(g.u("uAmb"), e.amb); gl.uniform1f(g.u("uEscuro"), e.escuro); gl.uniform1f(g.u("uLado"), lado); gl.uniform1f(g.u("uInteraction"), onda); gl.uniform1f(g.u("uExpansion"), cena.abre);
        gl.uniform2f(g.u("uFluxo"), t * 0.035, rola); // os dois giros ao mesmo tempo: em volta do eixo e para dentro de si
        gl.uniform1f(g.u("uDimension"), 0.055 * Math.sin(t * 0.43) + cena.quarta * 0.30 + agita * 0.10); gl.uniform1f(g.u("uFio"), 1 + agita * 0.10); gl.uniform1f(g.u("uLightIntensity"), cena.luz * (0.40 + e.brilho * 0.45) + agita * 0.7 + e.som * 0.9);
        gl.uniform2f(g.u("uTela"), w, h); gl.uniform3f(g.u("uE"), w / 2, CIMA * k, k); gl.uniform3f(g.u("uSpherePosition"), 0, e.flutua, 0);
      };
      const anel = (lado: number) => { por(pN, lado); gl.bindVertexArray(nucleo.vao); gl.drawElements(gl.TRIANGLES, nucleo.q, gl.UNSIGNED_INT, 0); por(pT, lado); gl.bindVertexArray(fita.vao); gl.drawElementsInstanced(gl.TRIANGLES, fita.q, gl.UNSIGNED_INT, 0, FIOS * 2); };
      // reflexo plano de verdade: primeiro o anel espelhado, depois o prato de laca por cima dele, e então o anel
      anel(-1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); por(pP, 1); gl.bindVertexArray(prato.vao); gl.drawElements(gl.TRIANGLES, prato.q, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); anel(1); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ft); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.generateMipmap(gl.TEXTURE_2D); return true;
    },
    /** Desenha na tela o que foi preparado (com o framebuffer da tela já ligado). */
    pintar(e: Entrada) {
      gl.useProgram(pC.p); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(pC.u("uTex"), 4); gl.uniform1f(pC.u("uSurge"), vis * (1 - menu) * Math.min(1, cena.abre * 3)); gl.uniform1f(pC.u("uEscuro"), e.escuro);
      const x = (v: number) => (v / e.W) * 2 - 1, y = (v: number) => 1 - (v / e.H) * 2; gl.uniform4f(pC.u("uCaixa"), x(e.cx - LADO * e.raio), y(e.cy + BAIXO * e.raio), x(e.cx + LADO * e.raio), y(e.cy - CIMA * e.raio)); gl.bindVertexArray(e.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
destruir() { soltar(); for (const g of [pT, pN, pP, pC]) gl.deleteProgram(g.p); for (const p of [fita, nucleo, prato]) { gl.deleteVertexArray(p.vao); p.b.forEach((x) => gl.deleteBuffer(x)); } },
  };
}
export type Dimensao = ReturnType<typeof criarDimensao>;
