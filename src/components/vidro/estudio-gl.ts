import { PASSOS, tabela } from "./traco";

/** O que os vidros calculados (menu inferior e órbita do Mentor) têm em comum: a luz do estúdio, o tubo de cristal e a montagem do programa. */
/** Precisa dos uniforms giro, esc, px (float) e luzes (a tabela de traco.ts, posta por `ligarTabela`). */
export const CRISTAL = `void sobre(inout vec4 o, vec3 c, float a){ a = clamp(a, 0., 1.); o = vec4(c * a, a) + o * (1. - a); }
// o estúdio em volta (x direita, y para baixo, z para quem olha): janela no alto à esquerda, contraluz atrás, tira à direita e bandeiras escuras
float caixa(vec3 d, vec3 k, vec3 x, vec2 t, float s){ float z = dot(d, k); if (z <= .05) return 0.; vec2 q = vec2(dot(d, x), dot(d, cross(k, x))) / z, m = q / t; q = smoothstep(t + s, t - s, abs(q)); return q.x * q.y * (.35 + .8 * exp(-dot(m, m))); }
vec3 ceu(vec3 d, float foco){ float ca = cos(giro * .5), sa = sin(giro * .5); d = vec3(d.x * ca - d.z * sa, d.y, d.x * sa + d.z * ca); float a = length(d.xy), tras = smoothstep(.25, -.2, d.z), aro = smoothstep(.40, .66, a) * smoothstep(1.02, .86, a);
  vec3 c = mix(mix(vec3(.30, .30, .32), vec3(.97, .97, .985), tras) * (1. - .60 * aro * tras * (.55 + .45 * smoothstep(-.9, .5, d.y))), vec3(.020, .020, .024) + vec3(.10, .10, .115) * aro * tras, esc);
  c += vec3(2.6, 2.6, 2.7) * mix(.8, .62, esc) * (.35 + .65 * foco) * smoothstep(.10, .0, abs(a - .735) - .035) * smoothstep(.30, -.75, d.y) * tras; // contraluz
  c += vec3(1.5, 1.45, 1.42) * mix(.6, .55, esc) * (.3 + .7 * foco) * smoothstep(.09, 0., abs(a - .62) - .015) * smoothstep(.2, .95, d.y) * tras; // rebote do chão
  c += vec3(9., 8.9, 8.7) * caixa(d, normalize(vec3(-.52, -.58, .63)), normalize(vec3(.77, 0., .64)), vec2(.62, .26), .05) * (.45 + .55 * foco); c += vec3(6.5, 6.6, 6.8) * caixa(d, normalize(vec3(.72, .30, .62)), normalize(vec3(-.65, 0., .76)), vec2(.10, .75), .05); return c; }
vec4 ponto(float x, float l){ return texture2D(luzes, vec2((floor(x * 255.) + .5) / 256., (l + .5) / 4.)); }
/** luz que o tubo devolve (rgb) e quanto dele tapa a página (a), traçada em quatro pontos por pixel */
vec4 cristal(float d, vec2 g, float B, float foco, float cor){ vec4 t = vec4(0.); for (int i = 0; i < 4; i++) { float x = clamp((-d + (float(i) - 1.5) * .25 / px) / B, 0., 1.), passa = ponto(x, 3.).r; vec3 c = vec3(0.);
    for (int l = 0; l < 3; l++) { vec4 q = ponto(x, float(l)); if (q.b < .004) continue; float a = (q.r * 65280. + q.g * 255.) / 65535. * 6.2831853 - 3.1415927; for (int k = 0; k < 3; k++) { float w = a + (float(k) - 1.) * cor; c[k] += ceu(normalize(vec3(-g * cos(w), sin(w))), foco)[k] * q.b; } }
    c *= smoothstep(.42, .26, x); float u = 1. - x, nz = sqrt(max(0., 1. - u * u)), F = .04 + .96 * pow(1. - nz, 5.); vec3 n = vec3(g * u, nz); c += ceu(reflect(vec3(0., 0., -1.), n), foco) * F * smoothstep(.75, .35, x); t += vec4(c, (1. - passa) * smoothstep(.42, .26, x)); }
  t *= .25; return vec4(1. - exp(-t.rgb * 1.55), t.a); }
/** soma o tubo à imagem: o que ele tapa e o brilho que passa por cima */
void vestir(inout vec4 o, float d, vec2 g, float B, float foco, float cor, float k){ vec4 v = cristal(d, g, B, foco, cor); v.a = max(v.a - .16, 0.) / .84 * mix(.80, .92, esc); o = vec4(v.rgb * v.a, v.a) * k + o * (1. - v.a * k); sobre(o, vec3(1.), max(0., dot(v.rgb, vec3(.333)) - mix(.55, .10, esc)) * (1. - v.a) * k); }`;
const VERT = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";

/** Compila, liga e deixa pronto um triângulo que cobre a tela; null se a placa de vídeo recusar. */
export function programa<K extends string>(gl: WebGLRenderingContext, frag: string, nomes: readonly K[]): Record<K, WebGLUniformLocation | null> | null {
  const prog = gl.createProgram(); if (!prog) return null;
  for (const [t, f] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(t); if (!s) return null; gl.shaderSource(s, f); gl.compileShader(s); if (process.env.NODE_ENV !== "production" && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.bindAttribLocation(prog, 0, "a"); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null; gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return Object.fromEntries(nomes.map((k) => [k, gl.getUniformLocation(prog, k)])) as Record<K, WebGLUniformLocation | null>;
}
/** Põe a tabela da luz no tubo na unidade `n`. As direções ocupam 16 bits, por isso nada de interpolação. */
export function ligarTabela(gl: WebGLRenderingContext, onde: WebGLUniformLocation | null, n: number) {
  gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PASSOS, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, tabela());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(onde, n); gl.activeTexture(gl.TEXTURE0);
}
