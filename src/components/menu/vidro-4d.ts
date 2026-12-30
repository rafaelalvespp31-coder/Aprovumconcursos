import type { Peca } from "@/components/vidro/contorno";
import { CRISTAL, ligarTabela, programa } from "@/components/vidro/estudio-gl";

/**
 * Vidro 4D do menu: a barra, o globo da aba escolhida e a gota do A são um líquido só, dentro de um tubo de cristal cuja luz é traçada
 * (traco.ts). Os ícones são desenhados DENTRO dele, então o globo os refrata de verdade.
 * A quarta dimensão é o tempo: a luz anda com a rolagem, com o dedo e com a inclinação do aparelho. Só desenha quando algo muda.
 * O fundo da página continua sendo desfocado pelo GlassEffect. Sem WebGL devolve null e o menu fica com o vidro em CSS.
 */
export interface Vidro4d { acordar: (ms?: number) => void; fim: () => void }
const F = 26; // px de folga em volta da barra
/** quanto o ícone sobe e o nome desce quando o globo emerge na aba (px); o CSS usa os mesmos valores */
const ICONE_SOBE = 10, NOME_DESCE = 3;
/** 0 a 1: quanto a aba em `cj` está tomada pelo globo em `x`, mergulhado `fundo` e com presença `on` */
export const elevacao = (x: number, cj: number, fundo: number, on: number) => { const q = Math.max(0, 1 - Math.abs(x - cj) / 32); return q * q * (3 - 2 * q) * Math.max(0, 1 - fundo) * on; };

const FRAG = `precision highp float;
uniform vec2 res; uniform float px, esc, luz, giro, onda; uniform vec4 bar, col, sobe; uniform vec3 got, glo, est; uniform vec3 tx, vm; uniform sampler2D icones, nomes, luzes;
// glo: globo (centro e raio); est: quanto ele está à tona, dedo apertando, raio da barra; col e sobe: centro e altura de cada aba
float cx(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float une(float a, float b){ float h = max(30. - abs(a - b), 0.) / 30.; return min(a, b) - h * h * 7.5; }
float trilho(vec2 p){ float a = cx(p, bar.xy, bar.zw, est.z); if (glo.z > 2.) a = une(a, length(p - glo.xy) - glo.z); return une(a, length(p - got.xy) - got.z); }
${CRISTAL}
vec2 aba(float x){ vec2 r = vec2(col.x, sobe.x); if (abs(x - col.y) < abs(x - r.x)) r = vec2(col.y, sobe.y); if (abs(x - col.z) < abs(x - r.x)) r = vec2(col.z, sobe.z); if (abs(x - col.w) < abs(x - r.x)) r = vec2(col.w, sobe.w); return r; }
float ic(vec2 p){ return texture2D(icones, (p + vec2(0., ${ICONE_SOBE.toFixed(1)} * aba(p.x).y)) / res).a; }
float no(vec2 p){ return texture2D(nomes, (p - vec2(0., ${NOME_DESCE.toFixed(1)} * aba(p.x).y)) / res).a; }
float tinta(vec2 p){ return max(ic(p), no(p)); }
float borrao(vec2 p){ float s = tinta(p) * 1.4; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 q = vec2(cos(a), sin(a)); s += tinta(p + q * 1.1) + tinta(p + q * 2.3) * .6; } return s / 14.2; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y * px - gl_FragCoord.y) / px; vec4 o = vec4(0.); float d = trilho(p), e = .5, foco = exp(-pow((p.x - luz) / 74., 2.)); if (d > 2.) { gl_FragColor = o; return; }
  float dentro = clamp(.5 - d * px, 0., 1.), R = glo.z * .83, db = length(p - glo.xy) - R, kb = glo.z > 2. ? clamp(.5 - db * px, 0., 1.) * smoothstep(0., .5, est.x) : 0.;
  vec2 g = normalize(vec2(trilho(p + vec2(e, 0.)) - trilho(p - vec2(e, 0.)), trilho(p + vec2(0., e)) - trilho(p - vec2(0., e))) + 1e-5);
  // o globo faz sombra dentro do líquido e, mergulhado, vira uma luz que corre por baixo da superfície
  if (glo.z > 2.) { vec2 s = p - glo.xy - vec2(-giro * 2., 5.); sobre(o, vec3(.05, .04, .10), smoothstep(R + 8., R - 9., length(s)) * mix(.30, .55, esc) * est.x * (1. - kb) * dentro); sobre(o, mix(vec3(1.), vec3(.8, .82, .9), esc), exp(-dot(s, s) / 420.) * (1. - est.x) * mix(.75, .30, esc) * dentro); }
  // ícones e nomes gravados dentro do vidro
  float fora = (1. - kb * smoothstep(.2, .6, aba(p.x).y)) * dentro, a = tinta(p); vec3 tom = mix(tx, vm, aba(p.x).y); sobre(o, vec3(0., 0., .06), borrao(p - vec2(-giro * 1.4, 2.1)) * mix(.24, .6, esc) * fora); sobre(o, tom, a * fora); sobre(o, vec3(1.), max(0., a - tinta(p + vec2(.35 + giro * .5, -.75))) * mix(.2, 0., esc) * fora);
  // a onda que ele levanta ao emergir corre pela superfície para os dois lados
  float w = abs(abs(p.x - glo.x) - onda * 210.); sobre(o, vec3(1.), exp(-w * w / 160.) * (1. - onda) * smoothstep(0., .06, onda) * (.25 + .75 * smoothstep(-14., 0., d)) * mix(.75, .42, esc) * dentro);
  vestir(o, d, g, bar.w, foco, .035, dentro);
  if (kb > 0.) {
    vec2 q = (p - glo.xy) / R, m = normalize(q + 1e-5); float r2 = dot(q, q), ap = est.y;
    // o globo: cristal leitoso no miolo, limpo na beira, com a luz se juntando embaixo
    sobre(o, mix(mix(vec3(1.), vec3(.90, .905, .93), smoothstep(-.9, 1., q.y)), vec3(.23, .235, .27) - .07 * q.y, esc), mix(.90, .62, r2 * r2) * kb);
    sobre(o, vec3(1.), exp(-dot(q - vec2(giro * .2, .78), (q - vec2(giro * .2, .78)) * vec2(1.3, 5.))) * mix(.75, .16, esc) * kb); sobre(o, vm, ap * .13 * (1. - r2 * .6) * kb);
    // o ícone visto por uma lente: maior no meio, dobrado e com a cor aberta perto da borda
    vec2 z = vec2(glo.x, bar.y - 8. - ${ICONE_SOBE.toFixed(1)} * aba(p.x).y) + (p - glo.xy) / (1.10 + ap * .10) * (1. + .16 * r2 * r2), c = m * r2 * .5; vec3 t = vec3(ic(z + c), ic(z), ic(z - c)); t *= smoothstep(.2, .6, aba(p.x).y); float am = max(t.r, max(t.g, t.b));
    sobre(o, vec3(.35, 0., .02), (ic(z - vec2(-giro, 2.4)) + ic(z - vec2(1.2, 2.)) + ic(z - vec2(-1.2, 2.))) / 3. * mix(.24, .5, esc) * kb);
    vec3 cv = mix(vm * 1.12 + .02, vm * mix(.86, 1., esc), smoothstep(-.6, .5, q.y)); sobre(o, (cv * t + mix(vec3(1.), vec3(.3), esc) * (am - t)) / max(am, .001), am * kb); sobre(o, vec3(1., .86, .84), max(0., t.g - ic(z + vec2(.3 + giro * .6, -.85))) * .42 * kb);
    vestir(o, db, m, R, .8 + .2 * foco, .03 + .03 * ap, kb);
    vec2 h = q - vec2(-.40 + giro * .25, -.56); h = vec2(h.x * .84 + h.y * .54, h.y * .84 - h.x * .54); sobre(o, vec3(1.), smoothstep(1.15, .75, length(h / vec2(.27, .11))) * mix(.85, .42, esc) * kb);
  }
  gl_FragColor = o;
}`;

const cor = (s: string): [number, number, number] => { const m = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; return [m[0]! / 255, m[1]! / 255, m[2]! / 255]; };

export function ligarVidro4d(nav: HTMLElement, barra: HTMLElement, pecas: () => { pecas: Peca[]; folga: number }): Vidro4d | null {
  if (matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
  const tela = document.createElement("canvas"); tela.className = "ma-4d"; tela.setAttribute("aria-hidden", "true");
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) return null;
  const solta = () => gl.getExtension("WEBGL_lose_context")?.loseContext(), u = programa(gl, FRAG, ["res", "px", "esc", "luz", "giro", "onda", "bar", "col", "sobe", "got", "glo", "est", "tx", "vm", "icones", "nomes", "luzes"]); if (!u) { solta(); return null; }
  ligarTabela(gl, u.luzes, 2); const folhas = [u.icones, u.nomes].map((l, n) => { gl.activeTexture(gl.TEXTURE0 + n); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(l, n); return n; });

  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, imgs = new Map<string, HTMLImageElement>();
  let vivo = true, pronto = false, raf = 0, antes = 0, ate = 0, W = 0, H = 0, px = 1, esc = -1, luz = 0, vl = 0, alvo = 0, giro = 0, vg = 0, tg = 0, inclina = 0, toque: number | null = null, rolou = scrollY;
  let tx = [0, 0, 0], vm = [0, 0, 0], colunas: number[] = [0, 0, 0, 0];

  /** ícones e nomes desenhados no lugar exato do HTML (que continua ali para leitor de tela, teclado e toque) */
  const gravar = async () => {
    await document.fonts.ready; const itens = [...barra.querySelectorAll<HTMLElement>(":scope > .ma-i")];
    const urls = itens.map((a) => /url\(["']?([^"')]+)/.exec(a.querySelector<HTMLElement>(".ma-ic")!.style.getPropertyValue("--m"))?.[1] ?? "");
    await Promise.all(urls.map(async (s) => { if (imgs.has(s)) return; const i = new Image(); i.src = s; await i.decode(); imgs.set(s, i); }));
    if (!vivo || !barra.offsetWidth) return; W = barra.offsetWidth + F * 2; H = barra.offsetHeight + F * 2; px = Math.min(devicePixelRatio || 1, 3); tela.width = Math.round(W * px); tela.height = Math.round(H * px); tela.style.width = `${W}px`; tela.style.height = `${H}px`;
    const z = Math.min(px * 2, 5), [x, y] = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = Math.round(W * z); c.height = Math.round(H * z); const g = c.getContext("2d")!; g.scale(c.width / W, c.height / H); g.translate(F, F); return g; }) as [CanvasRenderingContext2D, CanvasRenderingContext2D], o = barra.getBoundingClientRect();
    barra.dataset.mede = ""; colunas = itens.map((a) => a.offsetLeft + a.offsetWidth / 2);
    itens.forEach((a, i) => {
      const ic = a.querySelector(".ma-ic")!.getBoundingClientRect(), im = imgs.get(urls[i]!)!, k = Math.min(ic.width / im.naturalWidth, ic.height / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k; x.drawImage(im, ic.left - o.left + (ic.width - iw) / 2, ic.top - o.top + (ic.height - ih) / 2, iw, ih);
      const s = a.querySelector("span")!, r = s.getBoundingClientRect(), e = getComputedStyle(s); y.font = `${e.fontWeight} ${e.fontSize} ${e.fontFamily}`; y.textBaseline = "alphabetic"; const m = y.measureText(s.textContent!), sobe = m.fontBoundingBoxAscent ?? 10, desce = m.fontBoundingBoxDescent ?? 3;
      y.save(); y.translate(r.left - o.left, r.top - o.top + (r.height - sobe - desce) / 2 + sobe); y.scale(r.width / m.width, 1); y.fillText(s.textContent!, 0, 0); y.restore();
    }); delete barra.dataset.mede;
    folhas.forEach((n) => { gl.activeTexture(gl.TEXTURE0 + n); gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, (n ? y : x).canvas); }); if (!pronto) { pronto = true; luz = alvo = W * 0.3; desenhar(0); nav.dataset.vidro4d = ""; } acordar(200);
  };

  const v = (k: string, p = 0) => { const n = parseFloat(barra.style.getPropertyValue(k)); return Number.isFinite(n) ? n : p; };
  const desenhar = (dt: number) => {
    const { pecas: ps, folga } = pecas(), b = ps[0], g = ps[ps.length - 1], q0 = ps.length > 2 ? ps[1] : undefined; if (!b || !g || b === g) return false; const escuro = nav.dataset.tom === "escuro" ? 1 : 0, cs = getComputedStyle(nav), T = cor(cs.getPropertyValue("--tx-rgb")), V = cor(cs.getPropertyValue("--vm-rgb"));
    const q = esc < 0 || !dt ? 1 : 1 - Math.exp(-dt * 11); esc = esc < 0 ? escuro : esc + (escuro - esc) * q; tx = tx.map((n, i) => n + (T[i]! - n) * q); vm = vm.map((n, i) => n + (V[i]! - n) * q);
    const x = v("--cx"), cy = v("--cy"), on = v("--co"), k = F - folga;
    gl.viewport(0, 0, tela.width, tela.height); gl.uniform2f(u.res, W, H); gl.uniform1f(u.px, tela.width / W); gl.uniform1f(u.esc, esc); gl.uniform1f(u.luz, luz); gl.uniform1f(u.giro, giro);
    gl.uniform4f(u.bar, b.x + b.w / 2 + k, b.y + b.h / 2 + k, b.w / 2, b.h / 2); gl.uniform3f(u.got, g.x + g.w / 2 + k, g.y + g.h / 2 + k, g.w / 2); gl.uniform3f(u.glo, q0 ? q0.x + q0.w / 2 + k : 0, q0 ? q0.y + q0.h / 2 + k : 0, q0 ? Math.min(q0.w, q0.h) / 2 : 0); gl.uniform3f(u.est, on * (1 - cy), v("--ap"), b.r); gl.uniform1f(u.onda, v("--on", 1));
    gl.uniform4fv(u.col, colunas.map((c) => c + F)); gl.uniform4fv(u.sobe, colunas.map((c) => elevacao(x, c, cy, on))); gl.uniform3fv(u.tx, tx); gl.uniform3fv(u.vm, vm);
    gl.drawArrays(gl.TRIANGLES, 0, 3); return Math.abs(escuro - esc) > 0.004;
  };
  const passo = (t: number) => {
    const dt = Math.min(0.032, (t - (antes || t - 16)) / 1000); antes = t;
    const x = toque ?? alvo; vl += ((x - luz) * 90 - vl * 15) * dt; luz += vl * dt; const y = tg + inclina; vg += ((y - giro) * 110 - vg * 13) * dt; giro += vg * dt; tg *= Math.exp(-dt * 5);
    const mexe = desenhar(dt) || Math.abs(x - luz) > 0.3 || Math.abs(vl) > 2 || Math.abs(y - giro) > 0.004 || Math.abs(vg) > 0.02;
    if (mexe || t < ate) raf = requestAnimationFrame(passo); else raf = antes = 0;
  };
  const acordar = (ms = 0) => { ate = Math.max(ate, performance.now() + ms); if (!raf && pronto && vivo && !document.hidden && tela.offsetParent !== null) raf = requestAnimationFrame(passo); };

  const lim = (n: number, m: number) => Math.max(-m, Math.min(m, n));
  const rola = () => { const dy = scrollY - rolou; rolou = scrollY; if (calmo) return; tg = lim(tg + dy * 0.006, 0.9); alvo = W * (0.5 + 0.36 * Math.sin(scrollY * 0.0042 - 0.6)); acordar(); };
  const dedo = (e: PointerEvent) => { if (calmo) return; const x = e.clientX - barra.getBoundingClientRect().left + F; if (toque !== null) tg = lim(tg + (x - toque) * 0.03, 0.9); toque = x; acordar(200); }, larga = () => { if (toque === null) return; alvo = toque; toque = null; acordar(200); };
  const inclinar = (e: DeviceOrientationEvent) => { if (calmo || e.gamma === null) return; const n = lim(e.gamma / 45, 0.8); if (Math.abs(n - inclina) > 0.03) { inclina = n; acordar(); } };
  const caiu = (e: Event) => { e.preventDefault(); pronto = false; delete nav.dataset.vidro4d; };
  nav.insertBefore(tela, nav.querySelector(".ma-gota")); tela.addEventListener("webglcontextlost", caiu);
  barra.addEventListener("pointerdown", dedo); barra.addEventListener("pointermove", dedo); for (const t of ["pointerup", "pointercancel"] as const) window.addEventListener(t, larga);
  window.addEventListener("scroll", rola, { passive: true, capture: true }); window.addEventListener("deviceorientation", inclinar); const volta = () => acordar(100); document.addEventListener("visibilitychange", volta);
  const falha = () => { if (vivo) { pronto = false; delete nav.dataset.vidro4d; } }, ro = new ResizeObserver(() => { gravar().catch(falha); }); ro.observe(barra);
  const mo = new MutationObserver(() => acordar(300)); mo.observe(nav, { attributes: true, attributeFilter: ["data-tom"] }); const mv = new MutationObserver(() => acordar(60)); mv.observe(barra, { attributes: true, attributeFilter: ["style"] }); const mp = new MutationObserver(() => acordar(600)); mp.observe(document.documentElement, { attributes: true, attributeFilter: ["data-ma-press", "data-tema"] });
  return { acordar, fim: () => {
    vivo = false; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); mv.disconnect(); mp.disconnect(); barra.removeEventListener("pointerdown", dedo); barra.removeEventListener("pointermove", dedo); for (const t of ["pointerup", "pointercancel"] as const) window.removeEventListener(t, larga);
    window.removeEventListener("scroll", rola, { capture: true }); window.removeEventListener("deviceorientation", inclinar); document.removeEventListener("visibilitychange", volta); tela.removeEventListener("webglcontextlost", caiu); delete nav.dataset.vidro4d; tela.remove(); solta();
  } };
}
