import { SALA } from "@/components/mentor-experiencia/cristal";
import { bola, feixes, hipercubo, plano, tubo, vezes, type M4 } from "./formas";
import { ARESTA_V, FACE_F, FACE_V, FIBRA_V, HALO_F, NO_V, SOLIDO_F } from "./shaders";

/**
 * O motor dos cards em 4D. Um contexto WebGL2 só para os dois cards: ele desenha numa tela escondida e o resultado é copiado para o canvas
 * de cada card. Nasce quando o primeiro card aparece e morre quando o último sai.
 */
export type Forma = "cubo" | "fibras";
export interface Pose { /** posição na sequência, em passos (2,5 = entre o terceiro e o quarto) */ idx: number; /** quantos itens a sequência tem */ n: number; /** inclinação do olhar, em radianos */ guinada: number; arfagem: number; /** giro lento na quarta dimensão, fora do plano do dedo */ deriva: number; brasa: number; /** 0 a 1: a forma se abre na entrada */ abre: number }
interface Motor { desenhar: (cv: HTMLCanvasElement, forma: Forma, p: Pose) => boolean; soltar: () => void }
let vivo: (Motor & { usos: number; matar: () => void }) | null = null;

export function pegarMotor(): Motor | null { vivo ??= criar(); if (vivo) vivo.usos++; return vivo; }

function criar(): NonNullable<typeof vivo> | null {
  const tela = document.createElement("canvas"), gl = tela.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) return null;
  const falhas: string[] = [], montar = (vs: string, fs: string) => { const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) falhas.push(gl.getShaderInfoLog(x) ?? "?"); gl.attachShader(p, x); gl.deleteShader(x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) falhas.push(gl.getProgramInfoLog(p) ?? "?"); const l = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!l.has(n)) l.set(n, gl.getUniformLocation(p, n)); return l.get(n)!; } }; };
  const P = { aresta: montar(ARESTA_V, SOLIDO_F), no: montar(NO_V, SOLIDO_F), face: montar(FACE_V, FACE_F), fibra: montar(FIBRA_V, SOLIDO_F), haloA: montar(ARESTA_V, HALO_F), haloN: montar(NO_V, HALO_F), haloF: montar(FIBRA_V, HALO_F) };
  if (falhas.length) { if (process.env.NODE_ENV !== "production") console.error(falhas.join("\n")); gl.getExtension("WEBGL_lose_context")?.loseContext(); return null; }
  const movel = matchMedia("(pointer: coarse)").matches, buf = (alvo: number, d: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(alvo, b); gl.bufferData(alvo, d, gl.STATIC_DRAW); return b; };
  /** malha base + atributos por instância (blocos de vec4) */
  const malha = (v: Float32Array, dim: number, ix: Uint16Array, inst: Float32Array, blocos: number) => { const a = gl.createVertexArray()!; gl.bindVertexArray(a); buf(gl.ARRAY_BUFFER, v as BufferSource); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, dim, gl.FLOAT, false, 0, 0); buf(gl.ARRAY_BUFFER, inst as BufferSource); for (let i = 0; i < blocos; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, blocos * 16, i * 16); gl.vertexAttribDivisor(i + 1, 1); } buf(gl.ELEMENT_ARRAY_BUFFER, ix as BufferSource); return { a, n: ix.length, q: inst.length / 4 / blocos }; };
  const h = hipercubo(), cil = tubo(14, 2), anel = tubo(movel ? 7 : 10, movel ? 111 : 161, Math.PI * 2), esf = bola(), NF = 8;
  const M = { aresta: malha(cil.v, 3, cil.ix, h.arestas, 2), trama: malha(tubo(6, 2).v, 3, tubo(6, 2).ix, h.trama, 2), no: malha(esf.v, 3, esf.ix, h.nos, 1), miolo: malha(bola(18, 26).v, 3, bola(18, 26).ix, new Float32Array([0, 1, 2, 3].flatMap((e) => [-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => (i === e ? s : 0))))), 1), face: malha(new Float32Array([0.03, 0.03, 1.03, 0.03, 0.03, 1.03, 1.03, 1.03]), 2, new Uint16Array([0, 1, 2, 1, 3, 2]), h.faces, 3), fibra: malha(anel.v, 3, anel.ix, feixes(NF, movel ? 7 : 8), 1) };
  // a mesma sala que a esfera reflete
  const sala = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, sala); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 120, 126, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const foto = new Image(); foto.src = SALA; foto.decode().then(() => { if (gl.isContextLost()) return; gl.bindTexture(gl.TEXTURE_2D, sala); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, foto); gl.generateMipmap(gl.TEXTURE_2D); }, () => {});
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);

  const desenhar: Motor["desenhar"] = (cv, forma, p) => {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height; if (!g || !W || !H || gl.isContextLost()) return false;
    if (tela.width < W || tela.height < H) { tela.width = Math.max(tela.width, W); tela.height = Math.max(tela.height, H); }
    gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cg = Math.cos(p.guinada), sg = Math.sin(p.guinada), ca = Math.cos(p.arfagem), sa = Math.sin(p.arfagem), V = [cg, sa * sg, -ca * sg, 0, ca, sa, sg, -sa * cg, ca * cg], cubo = forma === "cubo";
    // o dedo gira no plano que mistura a largura com a quarta dimensão; a deriva mexe nos outros planos
    const R: M4 = cubo ? vezes(plano(2, 3, Math.sin(p.deriva) * 0.10), vezes(plano(1, 3, Math.sin(p.deriva * 0.7 + 1) * 0.07), plano(0, 3, p.idx * (Math.PI / 2)))) : vezes(plano(0, 3, 0.62 + Math.sin(p.deriva) * 0.10), vezes(plano(1, 2, 1.05 + Math.sin(p.deriva * 0.8) * 0.14), plano(2, 3, Math.sin(p.deriva * 0.42) * 0.3)));
    const d4 = cubo ? 2.75 : 1.5, esc = (cubo ? 0.60 : 1.06) * (0.72 + 0.28 * p.abre), raio = cubo ? 0.036 : 0.0265;
    const usar = (q: (typeof P)["no"], r: number, gordo = 1) => { gl.useProgram(q.p); gl.uniformMatrix4fv(q.u("uR"), false, R); gl.uniformMatrix3fv(q.u("uV"), false, V); gl.uniform1f(q.u("uD4"), d4); gl.uniform1f(q.u("uEsc"), esc); gl.uniform1f(q.u("uRaio"), r); gl.uniform1f(q.u("uGordo"), gordo * (0.25 + 0.75 * p.abre)); gl.uniform2f(q.u("uAsp"), 1.0 * 1.72, (1.72 * W) / H); gl.uniform1f(q.u("uBrasa"), p.brasa); gl.uniform1f(q.u("uAmb"), 0.95); gl.uniform1i(q.u("uSala"), 0); gl.uniform1f(q.u("uTipo"), cubo ? 0 : 1); gl.uniform1f(q.u("uIdx"), p.idx); gl.uniform1f(q.u("uN"), NF); };
    const dar = (m: (typeof M)["no"]) => { gl.bindVertexArray(m.a); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, m.q); };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sala);
    // o hipercubo: arestas, trama, quinas e uma esfera no centro de cada um dos oito cubos
    if (cubo) { usar(P.aresta, raio); dar(M.aresta); usar(P.aresta, 0.0085); dar(M.trama); usar(P.no, raio * 1.95); dar(M.no); usar(P.no, 0.15); gl.uniform1f(P.no.u("uTipo"), -1); dar(M.miolo); } else { usar(P.fibra, raio); dar(M.fibra); }
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (cubo) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); usar(P.face, raio); dar(M.face); }
    gl.blendFunc(gl.ONE, gl.ONE); usar(cubo ? P.haloA : P.haloF, raio, cubo ? 8 : 6); dar(cubo ? M.aresta : M.fibra); if (cubo) { usar(P.haloN, 0.15, 2.3); dar(M.miolo); }
    g.clearRect(0, 0, W, H); g.drawImage(tela, 0, tela.height - H, W, H, 0, 0, W, H); return true;
  };
  const motor = { usos: 0, desenhar, soltar: () => { if (--motor.usos <= 0) { motor.matar(); } }, matar: () => { if (vivo === motor) vivo = null; gl.getExtension("WEBGL_lose_context")?.loseContext(); } };
  return motor;
}
