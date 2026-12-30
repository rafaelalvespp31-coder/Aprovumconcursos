/** O que os vidros calculados (menu inferior e roda do Mentor) têm em comum: a luz do estúdio e a montagem do programa. */
export const ESTUDIO = `void sobre(inout vec4 o, vec3 c, float a){ a = clamp(a, 0., 1.); o = vec4(c * a, a) + o * (1. - a); }
float faixa(vec2 n, vec2 c, vec2 s, float f){ vec2 q = abs(n - c) - s; return smoothstep(f, 0., max(q.x, 0.) + max(q.y, 0.) * 1.6); }
// estúdio refletido no chanfro: janela grande em cima, rebote embaixo e duas tiras laterais
float estudio(vec2 n, float foco){ n.x -= giro * .35; return faixa(n, vec2(-.08, -.74), vec2(.5, .07), .26) * (.42 + .58 * foco) + faixa(n, vec2(.1, .86), vec2(.42, .03), .13) * (.36 + .3 * foco) + faixa(n, vec2(-.86, -.12), vec2(.02, .34), .14) * .5 + faixa(n, vec2(.88, .1), vec2(.02, .3), .13) * .42; }
vec3 cromo(vec2 n, float foco){ return vec3(estudio(n * 1.03, foco), estudio(n, foco), estudio(n * .97, foco)); }`;
const VERT = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";

/** Compila, liga e deixa pronto um triângulo que cobre a tela; null se a placa de vídeo recusar. */
export function programa<K extends string>(gl: WebGLRenderingContext, frag: string, nomes: readonly K[]): Record<K, WebGLUniformLocation | null> | null {
  const prog = gl.createProgram(); if (!prog) return null;
  for (const [t, f] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(t); if (!s) return null; gl.shaderSource(s, f); gl.compileShader(s); if (process.env.NODE_ENV !== "production" && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.bindAttribLocation(prog, 0, "a"); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null; gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return Object.fromEntries(nomes.map((k) => [k, gl.getUniformLocation(prog, k)])) as Record<K, WebGLUniformLocation | null>;
}
