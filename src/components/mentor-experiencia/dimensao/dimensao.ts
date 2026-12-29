import { malhaFolha } from "./malha";
import { CAMPO_F, CAMPO_V, FOLHA_V, FOLHA_Z, folhaF } from "./shaders";

/**
 * Controla e desenha o campo 4D no mesmo contexto da esfera (um só WebGL na página). Quem conta o tempo e os estados é o laço da esfera;
 * a sequência de abertura (sequencia.ts, com GSAP) só mexe em `cena`.
 */
export interface Cena {
  /** 0 = ainda não existe, 1 = aberto */ abre: number;
  /** quanto o ruído 4D deforma a folha */ distorce: number;
  /** giro extra nos planos do quarto eixo (a transformação) */ quarta: number;
  /** luz própria */ luz: number;
}
export interface Montado { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }
export interface Entrada { dt: number; /** px por raio da esfera, centro dela na tela e tamanho da tela, em px do canvas */ raio: number; cx: number; cy: number; W: number; H: number; /** altura da flutuação, em raios */ flutua: number; brilho: number; som: number; gira: number; escuro: number; amb: number; sala: WebGLTexture; interior: WebGLTexture; vao: WebGLVertexArrayObject; nitidez: number }

/** A janela do campo em volta da esfera, em raios: esquerda/direita, cima, baixo. */
const LADO = 2.75, CIMA = 0.35, BAIXO = 3.0;

export function criarDimensao(gl: WebGL2RenderingContext, montar: (v: string, f: string) => Montado, luz: string, filme: string, movel: boolean) {
  const pF = montar(FOLHA_V, folhaF(luz, filme)), pZ = montar(FOLHA_V, FOLHA_Z), pC = montar(CAMPO_V, CAMPO_F), m = malhaFolha(movel ? 40 : 66, movel ? 96 : 150), vao = gl.createVertexArray()!, bufs = [gl.createBuffer()!, gl.createBuffer()!];
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]!); gl.bufferData(gl.ARRAY_BUFFER, m.vertices, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[1]!); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const cena: Cena = { abre: 1, distorce: 1, quarta: 0, luz: 1 }; let w = 0, h = 0, fb: WebGLFramebuffer | null = null, rc: WebGLRenderbuffer | null = null, rz: WebGLRenderbuffer | null = null, tx: WebGLTexture | null = null, ft: WebGLFramebuffer | null = null;
  let t = 0, fase = 0, onda = 0, menu = 0, menuAlvo = 0, vis = 1, visAlvo = 1, agita = 0;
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
    /** toque: uma onda parte do centro e a folha se agita por um momento */
    pulsar: () => { onda = 0.001; agita = 1; },
    /** 1 = o menu está aberto: o campo recua e se estabiliza */
    menu: (v: number) => { menuAlvo = v; },
    /** 0 = a tela tem outra coisa a mostrar: nada é desenhado */
    mostrar: (v: number, ja = false) => { visAlvo = v; if (ja) vis = v; },
    /** Avança e desenha fora da tela. Devolve falso quando não há nada a mostrar. */
    preparar(e: Entrada): boolean {
      const q = (v: number) => 1 - Math.exp(-e.dt * v); menu += (menuAlvo - menu) * q(3.2); vis += (visAlvo - vis) * q(6); agita += -agita * q(1.1); if (onda) { onda += e.dt * 0.62; if (onda > 1.7) onda = 0; }
      const ritmo = (1 - menu * 0.6) * (1 + agita * 1.5 + e.gira * 0.7 + e.som); t += e.dt * ritmo; fase += e.dt * ritmo * 0.085; if (vis * cena.abre < 0.004) return false;
      const k = Math.min(movel ? 125 : 210, e.raio) * Math.max(0.6, e.nitidez); telas(k); const Q = Math.PI * 2, d = cena.quarta;
      // duplo giro: três planos que contêm o quarto eixo, em ritmos que não se repetem
      const ang = [0.34 * Math.sin(fase * 1.7) + d * 0.75 + agita * 0.16, 0.30 * Math.sin(fase * 1.1 + 1.9) - d * 0.6, 0.45 * Math.sin(fase * 0.8 + 0.7) + d * Q * 0.5] as const;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.sala); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.interior); gl.bindVertexArray(vao);
      const por = (g: Montado) => { gl.useProgram(g.p); gl.uniform1f(g.u("uTime"), t); gl.uniform1f(g.u("uActivation"), onda); gl.uniform1f(g.u("uExpansion"), (0.35 + 0.65 * cena.abre) * (1 + agita * 0.05) * (1 - menu * 0.12)); gl.uniform1f(g.u("uDistortion"), cena.distorce * (1 - menu * 0.45) + agita * 0.35); gl.uniform3f(g.u("uDimension"), ...ang); gl.uniform2f(g.u("uTela"), w, h); gl.uniform3f(g.u("uE"), w / 2, CIMA * (h / (CIMA + BAIXO)), w / (LADO * 2)); };
      const cor = (frente: number) => { por(pF); gl.uniform1i(pF.u("uSala"), 0); gl.uniform1i(pF.u("uI"), 1); gl.uniform1f(pF.u("uAmb"), e.amb); gl.uniform1f(pF.u("uEscuro"), e.escuro); gl.uniform1f(pF.u("uLightIntensity"), (cena.luz * (0.45 + e.brilho * 0.5) + agita * 0.5 + e.som * 0.6) * (1 - menu * 0.45)); gl.uniform1f(pF.u("uMenuState"), menu); gl.uniform1f(pF.u("uFrente"), frente); gl.uniform3f(pF.u("uSpherePosition"), 0, e.flutua, 0); gl.drawElementsInstanced(gl.TRIANGLES, m.indices.length, gl.UNSIGNED_INT, 0, 3); };
      // vidro em camadas: primeiro o que se vê através, depois a face da frente por cima
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); cor(0.5);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.colorMask(false, false, false, false); por(pZ); gl.drawElementsInstanced(gl.TRIANGLES, m.indices.length, gl.UNSIGNED_INT, 0, 3); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); cor(1); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ft); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.generateMipmap(gl.TEXTURE_2D); return true;
    },
    /** Desenha na tela o que foi preparado (com o framebuffer da tela já ligado). */
    pintar(e: Entrada) {
      gl.useProgram(pC.p); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(pC.u("uTex"), 4); gl.uniform1f(pC.u("uSurge"), vis * Math.min(1, cena.abre * 1.6)); gl.uniform1f(pC.u("uEscuro"), e.escuro);
      const x = (v: number) => (v / e.W) * 2 - 1, y = (v: number) => 1 - (v / e.H) * 2; gl.uniform4f(pC.u("uCaixa"), x(e.cx - LADO * e.raio), y(e.cy + BAIXO * e.raio), x(e.cx + LADO * e.raio), y(e.cy - CIMA * e.raio)); gl.bindVertexArray(e.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destruir() { soltar(); for (const g of [pF, pZ, pC]) gl.deleteProgram(g.p); gl.deleteVertexArray(vao); bufs.forEach((b) => gl.deleteBuffer(b)); },
  };
}
export type Dimensao = ReturnType<typeof criarDimensao>;
