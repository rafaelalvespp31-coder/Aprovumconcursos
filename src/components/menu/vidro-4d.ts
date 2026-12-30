import type { Peca } from "@/components/vidro/contorno";

/**
 * Vidro 4D do menu: um shader calcula a barra, a gota do A e a cápsula como sólidos de vidro com espessura (normal da borda chanfrada,
 * reflexo de estúdio, segunda superfície, sombra e dispersão de cor) e desenha os ícones DENTRO dele, então a cápsula os refrata de verdade.
 * A quarta dimensão é o tempo: a luz anda com a rolagem, com o dedo e com a inclinação do aparelho. Só desenha quando algo muda.
 * O fundo da página continua sendo desfocado pelo GlassEffect. Sem WebGL devolve null e o menu fica com o vidro em CSS.
 */
export interface Vidro4d { acordar: (ms?: number) => void; fim: () => void }
const F = 26; // px de folga em volta da barra

const FRAG = `precision highp float;
uniform vec2 res; uniform float px, esc, luz, giro; uniform vec4 bar, got, cap; uniform vec4 est; uniform vec3 tx, vm; uniform sampler2D tex;
// est: estica, aperta, opacidade da cápsula, raio da barra
float cx(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float trilho(vec2 p){ float a = cx(p, bar.xy, bar.zw, est.w), b = length(p - got.xy) - got.z, k = 30., h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float chave(vec2 p){ return cx(p, cap.xy, cap.zw, min(cap.z, cap.w)); }
void sobre(inout vec4 o, vec3 c, float a){ a = clamp(a, 0., 1.); o = vec4(c * a, a) + o * (1. - a); }
float faixa(vec2 n, vec2 c, vec2 s, float f){ vec2 q = abs(n - c) - s; return smoothstep(f, 0., max(q.x, 0.) + max(q.y, 0.) * 1.6); }
// estúdio refletido no chanfro: janela grande em cima, rebote embaixo e duas tiras laterais
float estudio(vec2 n, float foco){ n.x -= giro * .35; return faixa(n, vec2(-.08, -.74), vec2(.5, .07), .26) * (.42 + .58 * foco) + faixa(n, vec2(.1, .86), vec2(.42, .03), .13) * (.36 + .3 * foco) + faixa(n, vec2(-.86, -.12), vec2(.02, .34), .14) * .5 + faixa(n, vec2(.88, .1), vec2(.02, .3), .13) * .42; }
vec3 cromo(vec2 n, float foco){ return vec3(estudio(n * 1.03, foco), estudio(n, foco), estudio(n * .97, foco)); }
float tinta(vec2 p){ return texture2D(tex, p / res).a; }
float borrao(vec2 p){ float s = tinta(p) * 1.4; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 q = vec2(cos(a), sin(a)); s += tinta(p + q * 1.1) + tinta(p + q * 2.3) * .6; } return s / 14.2; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y * px - gl_FragCoord.y) / px; vec4 o = vec4(0.);
  float d = trilho(p), e = .5, dc = chave(p), on = est.z, ap = est.y, foco = exp(-pow((p.x - luz) / 74., 2.));
  if (d > 2. && dc > 16.) { gl_FragColor = o; return; }
  float dentro = clamp(.5 - d * px, 0., 1.), kc = clamp(.5 - dc * px, 0., 1.) * on;
  if (dentro > 0.) {
    vec2 g = normalize(vec2(trilho(p + vec2(e, 0.)) - trilho(p - vec2(e, 0.)), trilho(p + vec2(0., e)) - trilho(p - vec2(0., e))) + 1e-5);
    float t = clamp(-d / 15., 0., 1.), u = 1. - t; vec2 n = g * u; float nz = sqrt(max(0., 1. - u * u));
    // corpo: mais denso na borda; escurece do lado oposto à luz, onde o vidro dobra a sombra
    sobre(o, mix(vec3(.16, .17, .24), vec3(0.), esc), (.17 * smoothstep(.25, 1., u) * smoothstep(-.5, .9, g.y) + .05 * u) * mix(1., 1.9, esc) * dentro);
    sobre(o, vec3(1.), pow(1. - nz, 2.2) * mix(.62, .2, esc) * dentro);
    // cáustica: a luz que atravessa se junta na parte de baixo
    sobre(o, vec3(1.), exp(-pow((d + 13.) / 5.5, 2.)) * smoothstep(.1, 1., g.y) * (.12 + .34 * foco) * mix(1., .4, esc) * dentro);
    // segunda superfície: o fundo da chapa visto através da frente
    float f2 = d + 5.2 + g.y * 1.7; sobre(o, vec3(1.), exp(-f2 * f2 * 2.2) * (.16 + .34 * smoothstep(.2, -1., g.y) * foco + .16 * max(0., g.y)) * mix(1., .55, esc) * dentro);
    sobre(o, mix(vec3(.12, .13, .2), vec3(0.), esc), exp(-pow(f2 - 1.5, 2.) * 1.1) * .09 * dentro);
    // sombra da cápsula pousada na chapa (sobe e abre quando o dedo aperta)
    float s = chave(p - vec2(-giro * 2., 4. + ap * 5.)); sobre(o, vec3(.05, .05, .12), smoothstep(9. + ap * 6., -7., s) * mix(.30, .5, esc) * (1. - kc) * on * dentro);
    // ícones e nomes gravados dentro do vidro, com a sombra caindo na segunda superfície
    float fora = (1. - kc) * dentro; sobre(o, vec3(0., 0., .06), borrao(p - vec2(-giro * 1.4, 2.1)) * mix(.24, .6, esc) * fora);
    float a = tinta(p); sobre(o, tx, a * fora); sobre(o, vec3(1.), max(0., a - tinta(p + vec2(.35 + giro * .5, -.75))) * mix(.2, 0., esc) * fora);
    // reflexos da frente, com a cor se abrindo nas pontas
    vec3 r = cromo(n, foco) * mix(1., .8, esc); float m = max(r.r, max(r.g, r.b)); sobre(o, mix(vec3(1.), r / max(m, .001), .34), m * smoothstep(0., .1, u) * dentro);
    sobre(o, vec3(1.), exp(-pow(d + .7, 2.) * 2.6) * (.34 + .5 * abs(g.y) + .25 * foco) * mix(1., .5, esc) * dentro);
  }
  if (kc > 0.) {
    vec2 g = normalize(vec2(chave(p + vec2(e, 0.)) - chave(p - vec2(e, 0.)), chave(p + vec2(0., e)) - chave(p - vec2(0., e))) + 1e-5);
    float B = 15. + ap * 5., t = clamp(-dc / B, 0., 1.), u = 1. - t, livre = clamp(ap + est.x * .8, 0., 1.); vec2 n = g * u; float nz = sqrt(max(0., 1. - u * u)), y = (p.y - cap.y) / cap.w;
    // parada: vidro leitoso, fácil de ler. Apertada: vidro limpo que deixa ver o que passa por baixo
    sobre(o, mix(vec3(.985, .985, .995) - .045 * (1. - y * y), vec3(.62, .63, .70), esc), mix(mix(.84, .30, livre), mix(.17, .10, livre), esc) * kc);
    sobre(o, vec3(1.), exp(-pow(length((p - cap.xy - vec2(giro * 6., cap.w * .72)) / vec2(cap.z * .75, cap.w * .55)), 2.) * 1.6) * mix(.6, .09, esc) * kc);
    sobre(o, mix(vec3(.20, .21, .32), vec3(0.), esc), (smoothstep(.45, 1., u) * (.10 + .16 * smoothstep(-.2, 1., g.y))) * kc);
    // refração: o miolo amplia e o chanfro puxa para dentro o que está em volta, cada cor num ponto
    vec2 z = cap.xy + (p - cap.xy) / (1.05 + ap * .10), b = g * u * u * u * 22. * livre, c = z + b; float ch = .012 + .045 * livre;
    vec3 a = vec3(tinta(c + b * ch * 1.6 + g * u * ch * 2.), tinta(c), tinta(c - b * ch * 1.6 - g * u * ch * 2.)); float am = max(a.r, max(a.g, a.b));
    sobre(o, vec3(.35, 0., .02), borrao(z - vec2(-giro * 1.6, 2.6 + ap * 2.)) * mix(.26, .5, esc) * kc);
    vec3 tom = mix(vm * 1.1 + .02, vm * mix(.88, 1., esc), smoothstep(-.55, .5, y)); sobre(o, (tom * a + mix(vec3(1.), vec3(.3), esc) * (am - a)) / max(am, .001), am * kc);
    sobre(o, vec3(1., .86, .84), max(0., tinta(c) - tinta(c + vec2(.3 + giro * .6, -.85))) * .42 * smoothstep(.2, -.05, y) * kc);
    // reflexos
    float fc = .55 + .45 * exp(-pow((p.x - mix(cap.x, luz, .5)) / 40., 2.));
    vec3 r = cromo(n, fc) * mix(1., .85, esc); float m = max(r.r, max(r.g, r.b)); sobre(o, mix(vec3(1.), r / max(m, .001), .42), m * smoothstep(0., .12, u) * kc);
    sobre(o, vec3(1.), pow(1. - nz, 2.4) * mix(.5, .22, esc) * kc);
    float f2 = dc + 5. + g.y * 1.6; sobre(o, vec3(1.), exp(-f2 * f2 * 2.4) * (.30 + .3 * fc) * mix(1., .4, esc) * kc); sobre(o, vec3(.16, .17, .28), exp(-pow(f2 - 1.5, 2.) * 1.3) * .12 * kc);
    sobre(o, vec3(1.), exp(-pow(dc + .6, 2.) * 3.) * mix(.95, .55, esc) * kc);
  }
  // contorno de contato da cápsula
  sobre(o, vec3(.1, .1, .2), smoothstep(1.6, 0., dc) * (1. - clamp(.5 - dc * px, 0., 1.)) * .20 * on);
  gl_FragColor = o;
}`;
const VERT = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";

const cor = (s: string): [number, number, number] => { const m = s.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; return [m[0]! / 255, m[1]! / 255, m[2]! / 255]; };

export function ligarVidro4d(nav: HTMLElement, barra: HTMLElement, pecas: () => { pecas: Peca[]; folga: number }): Vidro4d | null {
  if (matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
  const tela = document.createElement("canvas"); tela.className = "ma-4d"; tela.setAttribute("aria-hidden", "true");
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) return null;
  const prog = gl.createProgram()!, solta = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  for (const [t, f] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, f); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && process.env.NODE_ENV !== "production") console.error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { solta(); return null; }
  gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["res", "px", "esc", "luz", "giro", "bar", "got", "cap", "est", "tx", "vm"].map((k) => [k, gl.getUniformLocation(prog, k)])) as Record<string, WebGLUniformLocation>;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, imgs = new Map<string, HTMLImageElement>();
  let vivo = true, pronto = false, raf = 0, antes = 0, ate = 0, W = 0, H = 0, px = 1, esc = -1, luz = 0, vl = 0, alvo = 0, giro = 0, vg = 0, tg = 0, inclina = 0, toque: number | null = null, rolou = scrollY;
  let tx = [0, 0, 0], vm = [0, 0, 0];

  /** ícones e nomes desenhados no lugar exato do HTML (que continua ali para leitor de tela, teclado e toque) */
  const gravar = async () => {
    await document.fonts.ready; const itens = [...barra.querySelectorAll<HTMLElement>(":scope > .ma-i")];
    const urls = itens.map((a) => /url\(["']?([^"')]+)/.exec(a.querySelector<HTMLElement>(".ma-ic")!.style.getPropertyValue("--m"))?.[1] ?? "");
    await Promise.all(urls.map(async (s) => { if (imgs.has(s)) return; const i = new Image(); i.src = s; await i.decode(); imgs.set(s, i); }));
    if (!vivo || !barra.offsetWidth) return; W = barra.offsetWidth + F * 2; H = barra.offsetHeight + F * 2; px = Math.min(devicePixelRatio || 1, 3); tela.width = Math.round(W * px); tela.height = Math.round(H * px); tela.style.width = `${W}px`; tela.style.height = `${H}px`;
    const c = document.createElement("canvas"), z = Math.min(px * 2, 5); c.width = Math.round(W * z); c.height = Math.round(H * z); const x = c.getContext("2d")!; x.scale(c.width / W, c.height / H); x.translate(F, F); const o = barra.getBoundingClientRect();
    itens.forEach((a, i) => {
      const ic = a.querySelector(".ma-ic")!.getBoundingClientRect(), im = imgs.get(urls[i]!)!, k = Math.min(ic.width / im.naturalWidth, ic.height / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k; x.drawImage(im, ic.left - o.left + (ic.width - iw) / 2, ic.top - o.top + (ic.height - ih) / 2, iw, ih);
      const s = a.querySelector("span")!, r = s.getBoundingClientRect(), e = getComputedStyle(s); x.font = `${e.fontWeight} ${e.fontSize} ${e.fontFamily}`; x.textBaseline = "alphabetic"; const m = x.measureText(s.textContent!), sobe = m.fontBoundingBoxAscent ?? 10, desce = m.fontBoundingBoxDescent ?? 3;
      x.save(); x.translate(r.left - o.left, r.top - o.top + (r.height - sobe - desce) / 2 + sobe); x.scale(r.width / m.width, 1); x.fillText(s.textContent!, 0, 0); x.restore();
    });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, c); if (!pronto) { pronto = true; luz = alvo = W * 0.3; desenhar(0); nav.dataset.vidro4d = ""; } acordar(200);
  };

  const v = (k: string, p = 0) => { const n = parseFloat(barra.style.getPropertyValue(k)); return Number.isFinite(n) ? n : p; };
  const desenhar = (dt: number) => {
    const { pecas: ps, folga } = pecas(), b = ps[0], g = ps[1]; if (!b || !g) return false; const escuro = nav.dataset.tom === "escuro" ? 1 : 0, cs = getComputedStyle(nav), T = cor(cs.getPropertyValue("--tx-rgb")), V = cor(cs.getPropertyValue("--vm-rgb"));
    const q = esc < 0 || !dt ? 1 : 1 - Math.exp(-dt * 11); esc = esc < 0 ? escuro : esc + (escuro - esc) * q; tx = tx.map((n, i) => n + (T[i]! - n) * q); vm = vm.map((n, i) => n + (V[i]! - n) * q);
    const es = v("--es"), ap = v("--ap"), on = v("--co"), k = F - folga;
    gl.viewport(0, 0, tela.width, tela.height); gl.uniform2f(u.res!, W, H); gl.uniform1f(u.px!, tela.width / W); gl.uniform1f(u.esc!, esc); gl.uniform1f(u.luz!, luz); gl.uniform1f(u.giro!, giro);
    gl.uniform4f(u.bar!, b.x + b.w / 2 + k, b.y + b.h / 2 + k, b.w / 2, b.h / 2); gl.uniform4f(u.got!, g.x + g.w / 2 + k, g.y + g.h / 2 + k, g.w / 2, 0);
    gl.uniform4f(u.cap!, v("--cx") + F, H / 2 - ap * 1.5, (v("--cw", 70) / 2 + 1) * (1 + es * 0.2 + ap * 0.1), 26 * (1 - es * 0.12 + ap * 0.27)); gl.uniform4f(u.est!, es, ap, on, b.r); gl.uniform3fv(u.tx!, tx); gl.uniform3fv(u.vm!, vm);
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
