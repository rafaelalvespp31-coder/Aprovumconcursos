import { CRISTAL, ligarTabela, programa } from "@/components/vidro/estudio-gl";
import { NERVOS } from "./retrato";

/**
 * A órbita da esfera: oito globos de cristal da mesma família dela, calculados num shader. Cada um tem parede oca com a luz traçada
 * (vidro/traco.ts), miolo leitoso para o rótulo e, na beira, um pedaço dos nervos do cristal refratado. Eles nascem da esfera como gotas, com
 * o pescoço de líquido que se rompe, e ficam ligados a ela por filamentos onde corre luz. Quem move tudo é o menu (menu-radial.tsx); aqui só
 * se desenha. A placa de vídeo é preparada uma vez, com a página parada, e reaproveitada.
 */
const F = 24, LADO = 1024; // folga em px; lado da imagem dos nervos

const FRAG = `precision highp float;
uniform float px, lado, esfera, anel, esc, giro, t, qual, brasa; uniform vec2 luz; uniform vec4 glo[8]; uniform vec2 ext[8]; uniform sampler2D tex, luzes;
// glo: centro, raio e foco; ext: nascimento (0 dentro da esfera, 1 solto) e presença
${CRISTAL}
float forma(vec2 p, vec4 c, float b){ float d = length(p - c.xy) - c.z; if (b > .995) return d; float k = 6. + 40. * (1. - b), e = length(p) - esfera, h = max(k - abs(d - e), 0.) / k; return min(d, e) - h * h * k * .25; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, lado * px - gl_FragCoord.y) / px - lado * .5; float r = length(p); vec4 o = vec4(0.); float livre = smoothstep(esfera - .4, esfera + .9, r); if (livre <= 0.) { gl_FragColor = o; return; }
  float d = 1e4, I = 0., som = 0.; vec4 c = glo[0]; vec2 x = ext[0]; vec3 fio = mix(vec3(.42, .05, .035), vec3(.95, .34, .22), esc), vivo = vec3(1., .42, .20);
  for (int i = 0; i < 8; i++) {
    vec4 q = glo[i]; vec2 e = ext[i]; if (e.y < .01) continue; float fi = float(i), f = forma(p, q, e.x); if (f < d) { d = f; c = q; x = e; I = fi; }
    vec2 s = (p - q.xy - vec2(-giro * 3., q.z * (.30 + .10 * q.w))) / q.z; som = max(som, exp(-dot(s, s) * 1.15) * e.y * (.8 + .4 * q.w));
    // quatro raízes finas saem da esfera juntas e se abrem para abraçar o globo, com um sinal que anda por elas
    float l = length(q.xy), y = dot(p, q.xy) / l, w = (p.x * q.y - p.y * q.x) / l; if (y > 0. && y < l && abs(w) < 17.) { float a = clamp((y - esfera) / max(1., l - q.z - esfera), 0., 1.);
      for (int k = 0; k < 4; k++) { float fk = float(k), lado = fk - 1.5, z = lado * (1.5 + (6.2 + 1.8 * sin(fi * 2.4 + fk * 1.9)) * pow(a, 1.7)) + (.5 + .8 * a) * sin(a * 4.5 + fk * 2.6 + fi * 1.3 + t * .5), g = abs(w - z), sinal = pow(.5 + .5 * cos(6.2832 * (a * .55 - t * .30 + fi * .37 + fk * .21)), 10.) + q.w * .7;
        sobre(o, mix(fio, vivo, sinal), smoothstep(.95, .15, g) * mix(.70, .85, esc) * e.y); sobre(o, vivo, exp(-g * g * .22) * sinal * .34 * e.y); } }
  }
  // a órbita: uma fibra fina passa por trás dos globos, com luz correndo por ela
  float ro = abs(r - anel), ao = atan(p.x, -p.y), so = pow(.5 + .5 * cos(ao * 2. - t * .8), 24.), nasceu = ext[7].x * ext[0].x; sobre(o, mix(fio, vivo, so), smoothstep(1., .2, ro) * .42 * nasceu); sobre(o, vivo, exp(-ro * ro * .16) * so * .30 * nasceu);
  float sb = som * mix(.30, .62, esc) * smoothstep(-1., 1.5, d); vec4 chao = vec4(vec3(.06, .04, .09) * sb, sb); o = o + chao * (1. - o.a);
  float k = clamp(.5 - d * px, 0., 1.) * x.y;
  if (k > 0.) {
    vec2 e = vec2(.5, 0.), g = normalize(vec2(forma(p + e.xy, c, x.x) - forma(p - e.xy, c, x.x), forma(p + e.yx, c, x.x) - forma(p - e.yx, c, x.x)) + 1e-5), q = (p - c.xy) / c.z, m = -normalize(c.xy + 1e-4); float r2 = min(dot(q, q), 1.), s = c.w, eu = abs(I - qual) < .5 ? brasa : 0.;
    // o que se vê através: os nervos do cristal, ampliados e virados pela lente, cada globo com um trecho
    vec2 a = vec2(sin(I * .785), -cos(I * .785)), uv = .5 + a * .29 - q * (.10 + .10 * r2); vec3 nv = vec3(texture2D(tex, uv - q * .006 * r2, .8).r, texture2D(tex, uv, .8).g, texture2D(tex, uv + q * .006 * r2, .8).b), nb = texture2D(tex, uv, 4.6).rgb;
    float leite = mix(mix(.93, .98, s), mix(.80, .70, s), esc) - mix(.62, .62, esc) * smoothstep(.42, 1., r2); vec3 claro = mix(mix(vec3(1.), vec3(.915, .915, .935), smoothstep(-.9, 1., q.y)), vec3(.120, .120, .140) + .035 * (1. - q.y) + .05 * s, esc);
    vec3 cor = mix(mix(nb, nv, smoothstep(.35, .85, r2)) * mix(1.1, 1.25, esc), claro, leite);
    cor += vec3(.95, .16, .07) * pow(max(dot(q, m), 0.), 3.) * mix(.16, .34, esc) * (1. + s); // o calor da esfera bate no lado virado para ela
    cor = mix(cor, mix(vec3(1., .20, .14), vec3(.52, 0., 0.), smoothstep(-.8, 1., q.y)) + nv * .18, eu * .94); sobre(o, cor, k);
    sobre(o, vec3(1.), exp(-dot(q - vec2(giro * .2, .80), (q - vec2(giro * .2, .80)) * vec2(1.5, 6.))) * mix(.50, .15, esc) * k); // a luz se junta embaixo
    float foco = .55 + .45 * smoothstep(-.2, 1., dot(normalize(c.xy), luz)) + .2 * s; vestir(o, d, g, c.z, foco, .030, k);
    vec2 h = q - vec2(-.40 + giro * .22, -.66); h = vec2(h.x * .87 + h.y * .50, h.y * .87 - h.x * .50); sobre(o, vec3(1.), smoothstep(1.12, .80, length(h / vec2(.24, .075))) * mix(.88, .40, esc) * k);
  }
  gl_FragColor = o * livre;
}`;
const NOMES = ["px", "lado", "esfera", "anel", "esc", "giro", "t", "qual", "brasa", "luz", "glo", "ext", "tex", "luzes"] as const;

export interface Quadro4d { /** diâmetro da órbita inteira, raio da esfera e raio da fibra */ d: number; esfera: number; anel: number; /** x, y, raio e foco de cada globo */ globos: Float32Array; /** nascimento e presença */ vidas: Float32Array; luz: readonly [number, number]; giro: number; t: number; escolhida: number; brasa: number }
interface Oficina { tela: HTMLCanvasElement; gl: WebGLRenderingContext; u: Record<(typeof NOMES)[number], WebGLUniformLocation | null>; imagem: Promise<boolean> }
let oficina: Oficina | null = null, desistiu = false;
/** Monta o vidro com antecedência; chamar de novo não custa nada. */
export function prepararRoda(): Oficina | null {
  if (oficina || desistiu) return oficina; if (matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
  const tela = document.createElement("canvas"); tela.className = "mr-4d"; tela.setAttribute("aria-hidden", "true");
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }), u = gl && programa(gl, FRAG, NOMES); if (!gl || !u) { desistiu = true; return null; }
  ligarTabela(gl, u.luzes, 1); gl.uniform1i(u.tex, 0);
  const o: Oficina = { tela, gl, u, imagem: Promise.resolve(false) };
  o.imagem = (async () => {
    const i = new Image(); i.src = NERVOS; await i.decode(); const c = document.createElement("canvas"); c.width = c.height = LADO; c.getContext("2d")!.drawImage(i, 0, 0, LADO, LADO);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); return true;
  })().catch(() => false);
  tela.addEventListener("webglcontextlost", () => { if (oficina === o) oficina = null; tela.dispatchEvent(new Event("caiu")); }); oficina = o; return o;
}

export interface Orbita4d { desenhar: (q: Quadro4d) => void; fim: () => void }
/** Liga o desenho à roda. Enquanto a imagem não chega (ou sem WebGL), os globos em CSS ficam no lugar. */
export function ligarOrbita4d(nav: HTMLElement, roda: HTMLElement, aoPronto: () => void): Orbita4d | null {
  const of = prepararRoda(); if (!of) return null; const { tela, gl, u } = of; let vivo = true, pronta = false;
  const caiu = () => { vivo = false; delete nav.dataset.vidro4d; tela.remove(); }; tela.addEventListener("caiu", caiu);
  void of.imagem.then((ok) => { if (!ok || !vivo) return; pronta = true; roda.insertBefore(tela, roda.firstChild); aoPronto(); nav.dataset.vidro4d = ""; });
  return {
    desenhar: (q) => {
      if (!vivo || !pronta) return; const l = q.d + F * 2, px = Math.min(devicePixelRatio || 1, document.documentElement.dataset.leve !== undefined ? 1.5 : 2, 1300 / l), n = Math.round(l * px); if (tela.width !== n) tela.width = tela.height = n; const w = `${l}px`; if (tela.style.width !== w) { tela.style.width = tela.style.height = w; tela.style.left = tela.style.top = `${-F}px`; }
      gl.viewport(0, 0, n, n); gl.uniform1f(u.px, n / l); gl.uniform1f(u.lado, l); gl.uniform1f(u.esfera, q.esfera); gl.uniform1f(u.anel, q.anel); gl.uniform1f(u.esc, document.documentElement.dataset.tema === "escuro" ? 1 : 0); gl.uniform1f(u.giro, q.giro); gl.uniform1f(u.t, q.t); gl.uniform1f(u.qual, q.escolhida); gl.uniform1f(u.brasa, q.brasa); gl.uniform2f(u.luz, q.luz[0], q.luz[1]); gl.uniform4fv(u.glo, q.globos); gl.uniform2fv(u.ext, q.vidas); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    fim: () => { vivo = false; tela.removeEventListener("caiu", caiu); delete nav.dataset.vidro4d; tela.remove(); },
  };
}
