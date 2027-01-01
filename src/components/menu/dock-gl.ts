import { programa } from "@/components/vidro/estudio-gl";
import { ESFERA, VAO, type Caixa } from "./dock-formas";

/**
 * O vidro do menu inferior em WebGL: uma superfície só que muda de forma (barra, menu expandido, gota e card de novidades), a lente
 * da aba e a lente central com a marca oficial dentro. Aqui fica só a luz do cristal (aresta, reflexos, sombra): a página aparece através dele, e quem a desfoca
 * e dobra na borda é o CSS (.ma-fosco e dock-lente.ts).
 */
export const FX = 26, FT = 34, FB = 48; // folga do canvas: lados, alto e base
export interface Quadro { barra: Caixa; card: Caixa; cardCor: number; cardOn: number; lente: { x: number; w: number; on: number; est: number }; aperto: number; giro: number; luz: number; escuro: number; aberto: number; /** menu radial: raio do disco, quanto a barra já sumiu e as opções [x, y (para cima, do centro da esfera), raio, toque] */ disco: number; sumiu: number; opcoes: Float32Array }
const FRAG = `precision highp float;
uniform vec2 res; uniform float px, esc, giro, luz, ap, aberto, br, kr, cor, kon, liga; uniform vec4 bar, card, len; uniform vec3 orb; uniform float disco, sumiu; uniform vec4 op[5]; uniform sampler2D marca, marcaE;
void sobre(inout vec4 o, vec3 c, float a){ a = clamp(a, 0., 1.); o = vec4(c * a, a) + o * (1. - a); }
float cx(vec2 p, vec4 b, float r){ vec2 q = abs(p - b.xy) - b.zw + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float smin(float a, float b, float k){ if (k < .5) return min(a, b); float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
// a barra: recortada em volta da lente central e, na troca, ligada à gota por um fio de vidro
float dis(vec2 p){ float l = length(p - orb.xy); return smax(l - disco, orb.z + 5. - l, 6.); }
vec4 qd(sampler2D t, vec2 z, float n){ return texture2D(t, (vec2(mod(n, 4.), floor(n / 4.)) + z) / 4.); }
float corpo(vec2 p){ float d = smax(cx(p, bar, br), ${VAO.toFixed(1)} - (length(p - orb.xy) - orb.z), 12.); return kon > 0. ? smin(d, cx(p, card, kr), liga) : d; }
vec2 gc(vec2 p){ vec2 e = vec2(.6, 0.); return normalize(vec2(corpo(p + e) - corpo(p - e), corpo(p + e.yx) - corpo(p - e.yx)) + 1e-5); }
vec2 gk(vec2 p, vec4 b, float r){ vec2 e = vec2(.6, 0.); return normalize(vec2(cx(p + e, b, r) - cx(p - e, b, r), cx(p + e.yx, b, r) - cx(p - e.yx, b, r)) + 1e-5); }
float fio(float d, float c, float w){ return exp(-pow((d - c) / w, 2.)); }
/** a aresta do cristal: um fio de luz que dá a volta, mais forte no alto e no lado oposto, aberto em cores, e o reflexo que ele joga para dentro */
void aresta(inout vec4 o, vec2 p, float d, vec2 g, float f, float k){
  if (d < -22. || k <= 0.) return; vec2 L = normalize(vec2(-.50 + giro * .55, -.86)); float a = dot(g, L), cima = pow(max(a, 0.), 1.4), baixo = pow(max(-a, 0.), 1.8), perto = exp(-pow((p.x - luz) / 120., 2.)) * .35, v = (.26 + .74 * cima + .58 * baixo + perto) * f * mix(1., .58, esc);
  sobre(o, vec3(0., 0., .04), fio(d, -3.2, 2.2) * (.05 + .13 * (1. - cima)) * mix(1., 1.6, esc) * k); // a linha fina e escura onde a luz não passa
  sobre(o, vec3(1.), exp(d / 7.) * (cima * .30 + baixo * .16) * mix(1., .5, esc) * f * k);           // a luz entra e se espalha
  sobre(o, vec3(1.), fio(d, -6.2, 1.1) * baixo * .42 * f * k);                                      // segunda reflexão, do outro lado
  vec3 c = vec3(fio(d, -.75, .80), fio(d, -1.0, .80), fio(d, -1.25, .80)); float m = max(c.r, max(c.g, c.b)); sobre(o, mix(vec3(1.), c / max(m, .01), .30), m * min(1., v) * k);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y * px - gl_FragCoord.y) / px; vec4 o = vec4(0.); float d = corpo(p), rO = length(p - orb.xy) - orb.z, dc = kon > 0. ? cx(p, card, kr) : 99.;
  float dd = disco > orb.z + 6. ? dis(p) : 99.; if (sumiu > .98) d = 99.; if (min(min(min(d, rO), dc), dd) > 30.) { gl_FragColor = o; return; }
  // vidro transparente quase não faz sombra: só um apoio leve do lado de fora
  float s = exp(-max(corpo(p - vec2(0., 8.)) + 2., 0.) / 8.) * mix(.13, .42, esc); if (d > 90.) s = 0.; if (dd < 90.) s = max(s, exp(-max(length(p - orb.xy - vec2(0., 4.)) - disco + 1., 0.) / 10.) * mix(.15, .45, esc)); s = max(s, exp(-max(length(p - orb.xy - vec2(0., 6.)) - orb.z + 1., 0.) / 6.) * mix(.20, .5, esc)); if (kon > 0.) s = max(s, exp(-max(cx(p - vec2(0., mix(10., 3., cor)), card, kr) + 1., 0.) / mix(9., 3., cor)) * mix(.16, .45, esc) * kon); sobre(o, vec3(.03, .03, .07), s * clamp(.5 + min(min(min(d, dc), rO), dd) * px, 0., 1.));
  if (d < 1.) {
    float k = clamp(.5 - d * px, 0., 1.), v = clamp((p.y - bar.y) / bar.w * .5 + .5, 0., 1.); vec2 g = gc(p);
    sobre(o, mix(vec3(1.), vec3(.05, .05, .065), esc), mix(mix(.26, .46, aberto), mix(.28, .50, aberto), esc) * k); sobre(o, vec3(1.), (pow(1. - v, 3.) * .16 + pow(v, 4.) * .10) * mix(1., .4, esc) * k); aresta(o, p, d, g, 1., k);
    if (len.z > 2.) { float r = min(len.z, len.w), dl = cx(p, len, r), kl = clamp(.5 - dl * px, 0., 1.) * k, w = (p.y - len.y) / len.w; // a lente da aba: outro cristal, mais claro, dentro do primeiro
      sobre(o, vec3(.02, .02, .06), exp(-max(cx(p - vec2(0., 4.), len, r) + 1., 0.) / 5.) * mix(.13, .35, esc) * k * clamp(.5 + dl * px, 0., 1.)); sobre(o, vec3(1.), mix(.46 + .16 * w, .17 - .05 * w, esc) * kl); aresta(o, p, dl, gk(p, len, r), 1.05, kl); }
  }
  if (dd < 1.) { // o disco do menu radial: uma placa de vidro com um sulco fino e uma lente para cada opção
    vec2 q = p - orb.xy; float l = length(q), k = clamp(.5 - dd * px, 0., 1.); vec2 u = q / max(l, .01);
    sobre(o, mix(vec3(1.), vec3(.05, .05, .065), esc), mix(.34, .42, esc) * k); sobre(o, vec3(1.), (pow(clamp(-u.y, 0., 1.), 3.) * smoothstep(.55, 1., l / disco) * .22 + exp(-pow((l - orb.z) / 30., 2.)) * .18) * mix(1., .35, esc) * k); aresta(o, p, dd, l < orb.z + 12. ? -u : u, 1.1, k);
    for (int i = 0; i < 5; i++) { vec4 c = op[i]; if (c.z < 2.) continue; vec2 e = p - c.xy; float h = length(e), dl = h - c.z, kl = clamp(.5 - dl * px, 0., 1.) * k; if (dl > 16.) continue; vec2 v = e / max(c.z, 1.);
      sobre(o, vec3(.02, .02, .06), exp(-max(length(e - vec2(0., 5.)) - c.z + 1., 0.) / 5.5) * mix(.16, .42, esc) * k * clamp(.5 + dl * px, 0., 1.)); if (dl > 1.) continue;
      sobre(o, mix(vec3(1.), vec3(1.), esc), mix(.34 + .22 * v.y, .13 - .04 * v.y, esc) * kl); sobre(o, vec3(.90, .05, .02), c.w * mix(.82, .80, esc) * kl); sobre(o, vec3(1., .62, .54), exp(-dot(v - vec2(0., .78), (v - vec2(0., .78)) * vec2(1.4, 6.))) * c.w * .55 * kl);
      sobre(o, vec3(1.), exp(-dot(v - vec2(giro * .2, .74), (v - vec2(giro * .2, .74)) * vec2(1.6, 8.))) * mix(.60, .20, esc) * (1. - c.w) * kl);
      vec2 j = v - vec2(-.06 + giro * .25, -.66); sobre(o, vec3(1.), smoothstep(1., .4, length(j / vec2(.56, .22))) * smoothstep(.05, -.12, j.y) * mix(.62, .34, esc) * kl); aresta(o, p, dl, e / max(h, .01), 1.15, kl); }
  }
  if (rO < 2.) { // a esfera: cristal renderizado com traçado de raios (16 ângulos); a inclinação escolhe o ângulo e mistura os dois vizinhos
    vec2 z = (p - orb.xy) / orb.z / 2.17 + .5; if (min(z.x, z.y) > .004 && max(z.x, z.y) < .996) { float f = clamp(giro * .5 + .5, 0., 1.) * 15., n = floor(min(f, 14.)); vec4 c = esc > .5 ? mix(qd(marca, z, n), qd(marca, z, n + 1.), f - n) : mix(qd(marcaE, z, n), qd(marcaE, z, n + 1.), f - n); o = c + o * (1. - c.a); }
  }
  if (kon > 0. && dc < 1.) { vec2 g = gk(p, card, kr); float k = clamp(.5 - dc * px, 0., 1.) * kon, v = (p.y - card.y) / card.w, c = 1. - cor;
    sobre(o, mix(vec3(1.), vec3(.05, .05, .065), esc), mix(.46, .52, esc) * k * c); sobre(o, vec3(1.), pow(max(0., -v), 3.) * .14 * mix(1., .4, esc) * k * c);
    sobre(o, mix(vec3(1., .20, .14), vec3(.78, .01, .0), smoothstep(-1., .8, v)), .84 * k * cor); sobre(o, vec3(1., .72, .66), exp(-pow((v - .75) / .35, 2.)) * .35 * k * cor); sobre(o, vec3(1.), smoothstep(-.15, -.75, v) * smoothstep(-1.5, -5., dc) * .42 * k * cor); aresta(o, p, dc, g, 1.1, k); }
  gl_FragColor = o;
}`;
const NOMES = ["res", "px", "esc", "giro", "luz", "ap", "aberto", "br", "kr", "cor", "kon", "liga", "bar", "card", "len", "orb", "marca", "marcaE", "disco", "sumiu", "op"] as const;
export interface DockGl { tamanho: (w: number, h: number) => void; pintar: (q: Quadro) => void; fim: () => void }

export function criarDockGl(tela: HTMLCanvasElement, aoPronto: () => void, aoCair: () => void): DockGl | null {
  if (matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) return null;
  const solta = () => gl.getExtension("WEBGL_lose_context")?.loseContext(), u = programa(gl, FRAG, NOMES); if (!u) { solta(); return null; }
  const tmp = new Float32Array(20); let W = 0, H = 0, vivo = true, S = 1;
  // a esfera renderizada, com a marca oficial em relevo: uma folha de ângulos para fundo escuro e outra para fundo claro
  void Promise.all(["esfera-escuro", "esfera-claro"].map(async (n) => { const i = new Image(); i.src = `/menu/glass/botao/${n}.webp`; await i.decode(); return i; })).then((is) => {
    if (!vivo) return; is.forEach((img, n) => {
      gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(n ? u.marcaE : u.marca, n);
    }); aoPronto();
  }).catch(() => { if (vivo) aoCair(); });
  const caiu = (e: Event) => { e.preventDefault(); aoCair(); }; tela.addEventListener("webglcontextlost", caiu);
  return {
    tamanho(w, h) { const s = Math.min(devicePixelRatio || 1, document.documentElement.hasAttribute("data-leve") ? 1.5 : h > 220 ? 2 : 3); if (w === W && h === H && s === S) return; W = w; H = h; S = s; tela.width = Math.round(w * s); tela.height = Math.round(h * s); tela.style.width = `${w}px`; tela.style.height = `${h}px`; },
    pintar(q) {
      const y = (b: number) => H - FB - b, r4 = (l: WebGLUniformLocation | null, c: Caixa) => gl.uniform4f(l, FX + c.x + c.w / 2, y(c.y + c.h / 2), c.w / 2, c.h / 2), mola = 1 - q.aperto * 0.035;
      gl.viewport(0, 0, tela.width, tela.height); gl.uniform2f(u.res, W, tela.height / (tela.width / W)); gl.uniform1f(u.px, tela.width / W); gl.uniform1f(u.esc, q.escuro); gl.uniform1f(u.giro, q.giro); gl.uniform1f(u.luz, FX + q.luz); gl.uniform1f(u.ap, q.aperto); gl.uniform1f(u.aberto, q.aberto); gl.uniform1f(u.disco, q.disco); gl.uniform1f(u.sumiu, q.sumiu);
      r4(u.bar, q.barra); gl.uniform1f(u.br, q.barra.r); r4(u.card, q.card); gl.uniform1f(u.kr, q.card.r); gl.uniform1f(u.cor, q.cardCor); gl.uniform1f(u.kon, q.cardOn); gl.uniform1f(u.liga, q.cardCor > 0.98 ? 0 : 26 * Math.min(1, q.cardCor * 2.2));
      const a = q.lente, lw = a.w * (1 + a.est * 0.3) * a.on, lh = 54 * (1 - a.est * 0.12) * a.on; gl.uniform4f(u.len, FX + a.x, y(33), lw / 2, lh / 2); const ox = FX + q.barra.x + q.barra.w / 2, oy = y(ESFERA.y); for (let i = 0; i < 5; i++) { const j = i * 4; tmp[j] = ox + q.opcoes[j]!; tmp[j + 1] = oy - q.opcoes[j + 1]!; tmp[j + 2] = q.opcoes[j + 2]!; tmp[j + 3] = q.opcoes[j + 3]!; } gl.uniform4fv(u.op, tmp); gl.uniform3f(u.orb, ox, oy, ESFERA.r * mola); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    fim() { vivo = false; tela.removeEventListener("webglcontextlost", caiu); solta(); },
  };
}
