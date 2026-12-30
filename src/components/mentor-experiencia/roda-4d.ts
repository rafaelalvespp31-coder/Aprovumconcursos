import type { Peca } from "@/components/vidro/contorno";
import { ESTUDIO, programa } from "@/components/vidro/estudio-gl";
import { RETRATO } from "./retrato";
import type { Roda } from "./recursos";

/**
 * A roda da esfera em vidro 4D. As oito placas e a moldura são sólidos calculados num shader: chanfro, segunda superfície, sombra, reflexo de
 * estúdio e, como a imagem dos nervos do cristal é conhecida, refração de verdade dela (com a cor se abrindo na borda). A luz gira com o dedo
 * e com a inclinação do aparelho. Só desenha quando algo muda. A placa de vídeo é preparada uma vez, com a página parada, e reaproveitada.
 */
const F = 16, LADO = 1024; // folga em px; lado da imagem dos nervos

const FRAG = `precision highp float;
uniform float px, lado, d, r0, r1, vao, ri, abre, esc, giro, luz, ang, g, brilho; uniform vec2 esco; uniform vec3 disco, gota; uniform float furo; uniform sampler2D tex;
${ESTUDIO}
const float P = .7853982;
vec3 fundo(vec2 p){ return mix(mix(vec3(.992, .992, .996), vec3(.914, .918, .933), clamp(length(p / vec2(.89, .76)) / d, 0., 1.)), mix(vec3(.168, .172, .196), vec3(.063, .063, .075), clamp(length(p / vec2(.89, .76)) / d, 0., 1.)), esc); }
vec4 nervo(vec2 p, float b){ return texture2D(tex, p / (1.27 * d) + .5, b); }
vec3 atras(vec2 p, float b){ vec4 n = nervo(p, b); return fundo(p) * (1. - n.a) + n.rgb; }
vec3 fosco(vec2 p, float b){ float k = b * d * .0032; return (atras(p + vec2(k, k), b) + atras(p + vec2(-k, k), b) + atras(p + vec2(k, -k), b) + atras(p - vec2(k, k), b)) * .25; }
float qual(vec2 p){ return floor(atan(p.x, -p.y) / P + .5); }
// placa i: oitavo de anel com vão paralelo e cantos arredondados; s é o quanto ela está erguida
float placa(vec2 p, float i, float s){
  float a = i * P, c = cos(a), n = sin(a); vec2 q = vec2(p.x * c + p.y * n, p.x * n - p.y * c); q = vec2(0., ri) + (q - vec2(0., ri)) / (1. + s * .034);
  float k = d * .036, lados = abs(q.x) * .9238795 - q.y * .3826834 + vao * .5, anel = abs(length(q) - (r0 + r1) * .5) - (r1 - r0) * .5; vec2 m = vec2(lados, anel) + k; return length(max(m, 0.)) + min(max(m.x, m.y), 0.) - k;
}
float eleita(float i){ return abs(mod(i + 8., 8.) - esco.x) < .5 ? esco.y : 0.; }
float ergue(float i){ float a = abs(mod(ang - i * P + 3.1415927, 6.2831853) - 3.1415927) / P * 1.125; return max(smoothstep(0., 1., 1. - min(a, 1.)) * min(1., g), eleita(i) * 1.5); }
float sombra(vec2 p, float i){ float s = ergue(i); return smoothstep(8. + s * 6., -6., placa(p - vec2(-giro * 2., 4. + s * 5.), i, s)); }
float moldura(vec2 p){ float a = length(p - disco.xy) - disco.z; if (gota.z > 0.) { float b = length(p - gota.xy) - gota.z, h = max(18. - abs(a - b), 0.) / 18.; a = min(a, b) - h * h * 4.5; } float b = furo - length(p), h = max(11. - abs(a - b), 0.) / 11.; return max(a, b) + h * h * 2.75; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, lado * px - gl_FragCoord.y) / px - lado * .5; float r = length(p); vec4 o = vec4(0.);
  if (r < r0 - 8. || r > d * .5 + 14.) { gl_FragColor = o; return; }
  float i = qual(p), s = ergue(i), eu = eleita(i);
  vec2 L = vec2(sin(luz), -cos(luz)); float foco = pow(max(0., dot(p / r, L)), 3.), corte = clamp(.5 + (abre * .5 - d * .03 - r) * px, 0., 1.);
  float x = placa(p, i, s), dentro = clamp(.5 - x * px, 0., 1.) * corte;
  // sombra das placas sobre os nervos, nos vãos
  float viz = i + (atan(p.x, -p.y) / P > i ? 1. : -1.), sb = max(sombra(p, i), sombra(p, viz)); sobre(o, vec3(.03, .02, .06), sb * mix(.34, .62, esc) * (1. - dentro) * corte * smoothstep(r0 - 6., r0, r));
  if (dentro > 0.) {
    vec2 e = vec2(.5, 0.), m = normalize(vec2(placa(p + e.xy, i, s) - placa(p - e.xy, i, s), placa(p + e.yx, i, s) - placa(p - e.yx, i, s)) + 1e-5);
    float B = d * .038, t = clamp(-x / B, 0., 1.), u = 1. - t, claro = smoothstep(.12, .95, u); vec2 n = m * u; float nz = sqrt(max(0., 1. - u * u)), y = dot(p, vec2(0., 1.)) / r;
    // corpo: miolo fosco para ler, borda limpa que dobra os nervos para dentro, cada cor num ponto
    vec2 dobra = -m * u * u * (B * 1.9 + s * 6.); vec3 c = fosco(p * .97, 4.1);
    vec3 v = vec3(atras(p + dobra * 1.12, 1.).r, atras(p + dobra, 1.).g, atras(p + dobra * .88, 1.).b); c = mix(c, v, claro);
    c = mix(c, mix(vec3(.985, .985, .995), vec3(.085, .085, .105), esc), mix(mix(mix(.80, .58, esc), mix(.90, .64, esc), min(s, 1.)), mix(.26, .14, esc), claro)); c += mix(.0, .05, esc) * min(s, 1.);
    // vermelho de vidro cheio quando escolhida
    vec3 brasa = mix(vec3(1., .20, .14), vec3(.56, .0, .0), smoothstep(-.8, .9, dot((p - vec2(sin(i * P), -cos(i * P)) * ri) / (d * .13), vec2(.35, .8)))); c = mix(c, brasa + v * .10 * claro, eu * .96);
    sobre(o, c, dentro);
    // espessura: sombra que o vidro dobra embaixo, luz que atravessa e a segunda superfície
    sobre(o, mix(vec3(.16, .11, .19), vec3(0.), esc), (.04 * u + .20 * smoothstep(.3, 1., u) * smoothstep(-.4, 1., m.y)) * dentro);
    sobre(o, vec3(1.), exp(-pow((x + B * .95) / (B * .42), 2.)) * smoothstep(.0, 1., m.y) * (.14 + .34 * foco) * mix(1., .34, esc) * dentro);
    float f2 = x + B * .42 + m.y * 1.8; sobre(o, vec3(1.), exp(-f2 * f2 * 1.9) * (.24 + .32 * foco) * mix(1., .5, esc) * dentro); sobre(o, vec3(.10, .08, .14), exp(-pow(f2 - 1.7, 2.) * 1.) * .13 * dentro);
    sobre(o, vec3(1.), pow(1. - nz, 2.3) * mix(.46, .20, esc) * dentro);
    vec3 k = cromo(n, .35 + .65 * foco) * mix(.92, .74, esc) * brilho; float q = max(k.r, max(k.g, k.b)); sobre(o, mix(vec3(1.), k / max(q, .001), .4), q * smoothstep(0., .1, u) * dentro);
    sobre(o, vec3(1.), exp(-pow(x + .7, 2.) * 2.6) * (.40 + .42 * abs(m.y) + .2 * foco) * mix(1., .55, esc) * dentro);
  }
  // moldura: um tubo de vidro que curva os nervos por dentro
  float z = moldura(p), tubo = clamp(.5 - z * px, 0., 1.);
  if (tubo > 0.) {
    vec2 e = vec2(.5, 0.), m = normalize(vec2(moldura(p + e.xy) - moldura(p - e.xy), moldura(p + e.yx) - moldura(p - e.yx)) + 1e-5);
    float B = d * .0205 - 3. + gota.z * .25 * step(length(p - gota.xy), gota.z + 6.), u = 1. - clamp(-z / B, 0., 1.); vec2 n = m * u; float nz = sqrt(max(0., 1. - u * u));
    vec2 dobra = -p / r * d * .035 - n * d * .05; vec4 a = nervo(p + dobra * 1.1, 1.4), b = nervo(p + dobra, 1.4), c = nervo(p + dobra * .9, 1.4); sobre(o, vec3(a.r / max(a.a, .04), b.g / max(b.a, .04), c.b / max(c.a, .04)), min(a.a, min(b.a, c.a)) * .62 * tubo);
    sobre(o, mix(vec3(.14, .13, .2), vec3(0.), esc), (.08 * u + .26 * smoothstep(.2, 1., u) * smoothstep(-.3, 1., m.y)) * tubo);
    sobre(o, vec3(1.), exp(-pow((length(n) - .45) / .22, 2.)) * smoothstep(.1, 1., m.y) * (.20 + .5 * foco) * mix(1., .45, esc) * tubo);
    vec3 k = cromo(n, .25 + .9 * foco) * mix(1., .9, esc) * brilho; float q = max(k.r, max(k.g, k.b)); sobre(o, mix(vec3(1.), k / max(q, .001), .28), q * tubo);
    sobre(o, vec3(1.), pow(1. - nz, 2.) * mix(.55, .24, esc) * tubo); sobre(o, vec3(1.), exp(-pow(z + .7, 2.) * 2.4) * (.45 + .4 * foco) * mix(1., .6, esc) * tubo);
  }
  gl_FragColor = o;
}`;
const NOMES = ["px", "lado", "d", "r0", "r1", "vao", "ri", "abre", "esc", "giro", "luz", "ang", "g", "brilho", "esco", "disco", "gota", "furo"] as const;

interface Oficina { tela: HTMLCanvasElement; gl: WebGLRenderingContext; u: Record<(typeof NOMES)[number], WebGLUniformLocation | null>; imagem: Promise<boolean>; pronta: boolean }
let oficina: Oficina | null = null, desistiu = false;
/** Monta o vidro com antecedência; chamar de novo não custa nada. */
export function prepararRoda(): Oficina | null {
  if (oficina || desistiu) return oficina; if (matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
  const tela = document.createElement("canvas"); tela.className = "mr-4d"; tela.setAttribute("aria-hidden", "true");
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }), u = gl && programa(gl, FRAG, NOMES); if (!gl || !u) { desistiu = true; return null; }
  const o: Oficina = { tela, gl, u, pronta: false, imagem: Promise.resolve(false) };
  o.imagem = (async () => {
    const i = new Image(); i.src = RETRATO; await i.decode(); const c = document.createElement("canvas"); c.width = c.height = LADO; c.getContext("2d")!.drawImage(i, 0, 0, LADO, LADO);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    o.pronta = true; return true;
  })().catch(() => false);
  tela.addEventListener("webglcontextlost", () => { if (oficina === o) oficina = null; tela.dispatchEvent(new Event("caiu")); }); oficina = o; return o;
}

export interface Roda4d { acordar: (ms?: number) => void; fim: () => void }
interface Leitura { medidas: () => Roda | null; lupa: () => { ang: number; g: number }; pecas: () => { pecas: Peca[]; folga: number }; escolhida: () => number }
export function ligarRoda4d(nav: HTMLElement, roda: HTMLElement, ler: Leitura): Roda4d | null {
  const of = prepararRoda(); if (!of) return null; const { tela, gl, u } = of, calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let vivo = true, raf = 0, antes = 0, ate = 0, luz = calmo ? -0.7 : -3.4, vl = 0, alvo = -0.7, giro = 0, inclina = 0, tg = 0, vermelho = 0, qual = -1, lado = 0;
  const desenhar = () => {
    const m = ler.medidas(); if (!m) return; const l = m.d + F * 2, px = Math.min(devicePixelRatio || 1, document.documentElement.dataset.leve !== undefined ? 2 : 2.5, 1400 / l);
    if (l !== lado || tela.width !== Math.round(l * px)) { lado = l; tela.width = tela.height = Math.round(l * px); tela.style.width = tela.style.height = `${l}px`; }
    const { pecas: ps, folga } = ler.pecas(), c = ps.filter((p) => !p.furo), f = ps.find((p) => p.furo), k = folga + m.d / 2, D = c[0], G = c[1], abre = parseFloat(roda.style.getPropertyValue("--abre")), { ang, g } = ler.lupa(), furo = m.furo * 2, diam = furo + m.d * 0.075 + (m.d * 0.925 - furo) * (Number.isFinite(abre) ? abre : 1); if (!D || !f) return;
    gl.viewport(0, 0, tela.width, tela.height); gl.uniform1f(u.px, tela.width / l); gl.uniform1f(u.lado, l); gl.uniform1f(u.d, m.d); gl.uniform1f(u.r0, m.r0); gl.uniform1f(u.r1, m.r1); gl.uniform1f(u.vao, m.vao); gl.uniform1f(u.ri, m.itens); gl.uniform1f(u.abre, diam);
    gl.uniform1f(u.esc, document.documentElement.dataset.tema === "escuro" ? 1 : 0); gl.uniform1f(u.giro, giro); gl.uniform1f(u.luz, luz); gl.uniform1f(u.ang, (ang * Math.PI) / 180); gl.uniform1f(u.g, Math.max(0, g)); gl.uniform1f(u.brilho, 0.9); gl.uniform2f(u.esco, qual, vermelho);
    gl.uniform3f(u.disco, D.x + D.w / 2 - k, D.y + D.h / 2 - k, D.w / 2); gl.uniform3f(u.gota, G ? G.x + G.w / 2 - k : 0, G ? G.y + G.h / 2 - k : 0, G ? G.w / 2 : 0); gl.uniform1f(u.furo, f.w / 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const passo = (t: number) => {
    if (!vivo) return; const dt = Math.min(0.032, (t - (antes || t - 16)) / 1000); antes = t; const { ang, g } = ler.lupa(), i = ler.escolhida(); if (i >= 0) qual = i;
    const quer = g > 0.05 ? (ang * Math.PI) / 180 : alvo, para = luz + ((((quer - luz + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI, x = luz < -2 && g <= 0.05 ? alvo : para; if (calmo) luz = x; else { vl += ((x - luz) * 26 - vl * 9) * dt; luz += vl * dt; }
    const y = tg + inclina; giro += (y - giro) * (1 - Math.exp(-dt * 9)); tg *= Math.exp(-dt * 5); const v = i >= 0 ? 1 : 0; vermelho += (v - vermelho) * (calmo ? 1 : 1 - Math.exp(-dt * 16)); desenhar();
    if (t < ate || Math.abs(x - luz) > 0.004 || Math.abs(vl) > 0.01 || Math.abs(y - giro) > 0.004 || Math.abs(v - vermelho) > 0.01) raf = requestAnimationFrame(passo); else raf = antes = 0;
  };
  const acordar = (ms = 0) => { ate = Math.max(ate, performance.now() + ms); if (!raf && vivo && of.pronta && !document.hidden) raf = requestAnimationFrame(passo); };
  const inclinar = (e: DeviceOrientationEvent) => { if (calmo || e.gamma === null) return; const n = Math.max(-0.8, Math.min(0.8, e.gamma / 45)); if (Math.abs(n - inclina) > 0.03) { inclina = n; alvo = -0.7 + n * 0.9; acordar(); } };
  let ux: number | null = null; const dedo = (e: PointerEvent) => { if (calmo) return; if (ux !== null) tg = Math.max(-0.8, Math.min(0.8, tg + (e.clientX - ux) * 0.014)); ux = e.clientX; acordar(120); };
  const caiu = () => { if (raf) cancelAnimationFrame(raf); vivo = false; delete nav.dataset.vidro4d; tela.remove(); }, volta = () => acordar(80);
  tela.addEventListener("caiu", caiu); void of.imagem.then((ok) => { if (!ok || !vivo) return; roda.insertBefore(tela, roda.querySelector("ul")); desenhar(); nav.dataset.vidro4d = ""; acordar(400); });
  roda.addEventListener("pointermove", dedo); window.addEventListener("deviceorientation", inclinar); document.addEventListener("visibilitychange", volta);
  const mo = new MutationObserver(() => acordar(80)); mo.observe(roda, { attributes: true, attributeFilter: ["style", "data-escolhido"], subtree: true }); const mt = new MutationObserver(() => acordar(80)); mt.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  return { acordar, fim: () => { vivo = false; cancelAnimationFrame(raf); mo.disconnect(); mt.disconnect(); roda.removeEventListener("pointermove", dedo); window.removeEventListener("deviceorientation", inclinar); document.removeEventListener("visibilitychange", volta); tela.removeEventListener("caiu", caiu); delete nav.dataset.vidro4d; tela.remove(); } };
}
