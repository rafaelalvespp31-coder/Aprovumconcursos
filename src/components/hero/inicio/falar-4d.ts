import type { Peca } from "@/components/vidro/contorno";
import { CRISTAL, ligarTabela, programa } from "@/components/vidro/estudio-gl";

/**
 * O vidro do botão "Falar com o Mentor". Duas peças que se fundem: a lente, do mesmo cristal vermelho da esfera, com a onda da voz viva
 * dentro dela, e a cápsula transparente que leva o texto. A voz sai da lente e atravessa a cápsula em ondas; o toque solta uma luz no
 * ponto exato do dedo. O desfoque do que passa atrás é do GlassEffect. Sem WebGL devolve null e o botão fica com o vidro em CSS.
 */
export interface VidroFalar { acordar: (ms?: number) => void; animo: (n: number) => void; fim: () => void }
const F = 30; // px de folga em volta do botão
const BARRAS = [0.34, 0.72, 1, 0.6, 0.3] as const;

const FRAG = `precision highp float;
uniform vec2 res; uniform float px, esc, luz, giro, raio, t, animo; uniform vec4 bar; uniform vec3 glo, tq; uniform float nv[5]; uniform sampler2D luzes;
// bar: cápsula (centro e metades); glo: lente (centro e raio); tq: ponto tocado e quanto a luz dele já andou (0 a 1)
float cx(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float une(float a, float b){ float h = max(30. - abs(a - b), 0.) / 30.; return min(a, b) - h * h * 7.5; }
float trilho(vec2 p){ float g = length(p - glo.xy) - glo.z; return bar.z < 2. ? g : une(cx(p, bar.xy, bar.zw, raio), g); }
${CRISTAL}
float barras(vec2 l){ float d = 99.; for (int i = 0; i < 5; i++) { vec2 q = abs(l - vec2((float(i) - 2.) * 6.1, 0.)); d = min(d, length(vec2(q.x, max(q.y - nv[i], 0.))) - 1.75); } return d; }
float tinta(vec2 l){ return clamp(.5 - barras(l) * px, 0., 1.); }
/** fio de luz: a mesma voz vista mais ao fundo da lente */
float fio(vec2 q, float k){ float e = 1. - q.x * q.x, y = sin(q.x * (3.1 + k * 1.3) + t * (1.5 + k * .45) + k * 2.1) * e * (.26 + .20 * animo + .06 * k); return .030 / (.030 + abs(q.y - y)) * smoothstep(1., .5, abs(q.x)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y * px - gl_FragCoord.y) / px; vec4 o = vec4(0.); float d = trilho(p), e = .5; if (d > 2.) { gl_FragColor = o; return; }
  float dentro = clamp(.5 - d * px, 0., 1.), R = glo.z * .83, db = length(p - glo.xy) - R, kb = clamp(.5 - db * px, 0., 1.), foco = exp(-pow((p.x - luz) / 80., 2.)), B = bar.z < 2. ? glo.z : bar.w;
  vec2 g = normalize(vec2(trilho(p + vec2(e, 0.)) - trilho(p - vec2(e, 0.)), trilho(p + vec2(0., e)) - trilho(p - vec2(0., e))) + 1e-5), s = p - glo.xy; float r = length(s);
  if (kb < 1.) {
    // a sombra da lente e a luz vermelha que ela derrama para dentro da cápsula
    sobre(o, vec3(.06, 0., .02), smoothstep(R + 7., R - 6., length(s - vec2(-giro * 2., 4.))) * mix(.34, .55, esc) * dentro);
    sobre(o, vec3(.95, .06, .03), exp(-max(r - R, 0.) / 17.) * mix(.40, .46, esc) * dentro);
    // a voz atravessa o vidro: cristas largas que nascem na lente e somem antes do fim do texto
    float w = sin((r - R) * .235 - t * 2.6), some = smoothstep(R + 128., R + 6., r); sobre(o, mix(vec3(1.), vec3(1., .75, .72), esc), pow(max(w, 0.), 5.) * some * some * mix(.62, .15, esc) * (.55 + .45 * animo) * dentro);
    // a luz do toque
    float q = abs(length(p - tq.xy) - tq.z * 190.); sobre(o, vec3(1.), (exp(-q * q / 190.) * .8 + exp(-dot(p - tq.xy, p - tq.xy) / 900.) * .5) * (1. - tq.z) * mix(.8, .42, esc) * dentro);
    if (-d < B * .5) vestir(o, d, g, B, foco, .035, dentro);
  }
  if (kb > 0.) {
    vec2 q = s / R, m = normalize(q + 1e-5); float r2 = dot(q, q), z = sqrt(max(0., 1. - r2));
    // o miolo: vermelho fundo no alto, brasa embaixo, onde a luz do alto se junta
    vec3 c = mix(vec3(.10, 0., .01), vec3(.60, .012, .018), smoothstep(-.6, 1.05, q.y + giro * q.x * .2)); c += vec3(1., .12, .06) * exp(-dot(q - vec2(giro * .25, .80), (q - vec2(giro * .25, .80)) * vec2(1.7, 7.))) * .80; c *= .72 + .38 * z;
    vec2 f = q * (.80 + .20 * r2); c += vec3(1., .26, .18) * (fio(f, 0.) * .80 + fio(f * vec2(1., -1.) + .05, 1.) * .55 + fio(f + vec2(.1, 0.), 2.) * .45) * (.6 + .4 * animo);
    sobre(o, c, kb);
    // as barras da voz, na frente, dobradas pela lente e com a cor aberta perto da borda
    vec2 l = s / (1.04 + .05 * animo) * (1. + .15 * r2 * r2), a = m * r2 * .55; sobre(o, vec3(.12, 0., 0.), (tinta(l - vec2(-giro, 2.2)) + tinta(l - vec2(1.1, 1.7)) + tinta(l - vec2(-1.1, 1.7))) / 3. * .6 * kb);
    vec3 b = vec3(tinta(l + a), tinta(l), tinta(l - a)); float am = max(b.r, max(b.g, b.b)); sobre(o, mix(vec3(1., .42, .36), vec3(1.), b), am * kb);
    vestir(o, db, m, R, .82 + .18 * foco, .03 + .03 * animo, kb);
    vec2 h = q - vec2(-.40 + giro * .25, -.54); h = vec2(h.x * .84 + h.y * .54, h.y * .84 - h.x * .54); sobre(o, vec3(1.), smoothstep(1.35, .35, length(h / vec2(.31, .12))) * .66 * kb);
  }
  gl_FragColor = o;
}`;

export function ligarVidroFalar(bt: HTMLElement, pecas: () => { pecas: Peca[]; folga: number }): VidroFalar | null {
  if (matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)").matches) return null;
  const tela = document.createElement("canvas"); tela.className = "fm-4d"; tela.setAttribute("aria-hidden", "true");
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) return null;
  const solta = () => gl.getExtension("WEBGL_lose_context")?.loseContext(), u = programa(gl, FRAG, ["res", "px", "esc", "luz", "giro", "raio", "t", "animo", "bar", "glo", "tq", "nv", "luzes"]); if (!u) { solta(); return null; }
  ligarTabela(gl, u.luzes, 0);

  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, lim = (n: number, m: number) => Math.max(-m, Math.min(m, n));
  let vivo = true, visto = true, raf = 0, antes = 0, ate = 0, W = 0, H = 0, px = 1, esc = -1, t = 0, luz = 0, giro = 0, vg = 0, tg = 0, inclina = 0, an = 0, anAlvo = 0, rolou = scrollY, tx = 0, ty = 0, onda = 1;

  const desenhar = (dt: number) => {
    const { pecas: ps, folga } = pecas(), g = ps[ps.length - 1], b = ps.length > 1 ? ps[0] : undefined; if (!g || !W) return; const k = F - folga, escuro = bt.dataset.tom === "escuro" ? 1 : 0; esc = esc < 0 ? escuro : esc + (escuro - esc) * (dt ? 1 - Math.exp(-dt * 11) : 1);
    gl.viewport(0, 0, tela.width, tela.height); gl.uniform2f(u.res, W, H); gl.uniform1f(u.px, tela.width / W); gl.uniform1f(u.esc, esc); gl.uniform1f(u.luz, luz); gl.uniform1f(u.giro, giro); gl.uniform1f(u.t, t); gl.uniform1f(u.animo, an); gl.uniform1f(u.raio, b?.r ?? 0);
    gl.uniform4f(u.bar, b ? b.x + b.w / 2 + k : 0, b ? b.y + b.h / 2 + k : 0, b ? b.w / 2 : 0, b ? b.h / 2 : 0); gl.uniform3f(u.glo, g.x + g.w / 2 + k, g.y + g.h / 2 + k, Math.min(g.w, g.h) / 2); gl.uniform3f(u.tq, tx, ty, onda);
    // cada barra tem o próprio compasso: a soma de dois senos nunca repete igual, como numa voz
    gl.uniform1fv(u.nv, BARRAS.map((a, i) => a * (8.6 + an * 2.2) * (0.7 + 0.3 * Math.sin(t * (2.3 + i * 0.31) + i * 1.9) * Math.cos(t * 0.9 + i)))); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** em repouso são 30 quadros por segundo; com o dedo ou uma animação em curso, todos */
  const passo = (agora: number) => {
    raf = requestAnimationFrame(passo); const solto = agora < ate; if (!solto && agora - antes < 31) return; if (calmo && !solto) { cancelAnimationFrame(raf); raf = 0; return; }
    const dt = Math.min(0.05, (agora - (antes || agora - 16)) / 1000); antes = agora; if (!calmo) t += dt * (1 + an * 1.4); an += (anAlvo - an) * (1 - Math.exp(-dt * 9)); onda = Math.min(1, onda + dt * 1.5);
    const y = tg + inclina; for (let i = 0; i < 2; i++) { vg += ((y - giro) * 110 - vg * 13) * (dt / 2); giro += vg * (dt / 2); } tg *= Math.exp(-dt * 5); luz = calmo ? W * 0.3 : W * (0.5 + 0.42 * Math.sin(t * 0.32 + scrollY * 0.004)); desenhar(dt);
  };
  const acordar = (ms = 0) => { ate = Math.max(ate, performance.now() + ms); if (!raf && vivo && visto && !document.hidden) { antes = 0; raf = requestAnimationFrame(passo); } };
  const dormir = () => { cancelAnimationFrame(raf); raf = 0; };

  const medir = () => { if (!bt.offsetWidth) return; W = bt.offsetWidth + F * 2; H = bt.offsetHeight + F * 2; px = Math.min(devicePixelRatio || 1, document.documentElement.hasAttribute("data-leve") ? 2 : 3); tela.width = Math.round(W * px); tela.height = Math.round(H * px); tela.style.width = `${W}px`; tela.style.height = `${H}px`; desenhar(0); acordar(400); };
  const onde = (e: PointerEvent) => { const r = bt.getBoundingClientRect(); return [e.clientX - r.left + F, e.clientY - r.top + F] as const; };
  const baixo = (e: PointerEvent) => { [tx, ty] = onde(e); if (!calmo) onda = 0; acordar(900); }, move = (e: PointerEvent) => { if (calmo) return; const [x] = onde(e); tg = lim((x - W / 2) / W, 0.7); acordar(200); };
  const rola = () => { const dy = scrollY - rolou; rolou = scrollY; if (!calmo) tg = lim(tg + dy * 0.006, 0.9); }, inclinar = (e: DeviceOrientationEvent) => { if (!calmo && e.gamma !== null) inclina = lim(e.gamma / 45, 0.8); };
  const visivel = () => { if (document.hidden || !visto) dormir(); else acordar(100); };
  const caiu = (e: Event) => { e.preventDefault(); vivo = false; dormir(); delete bt.dataset.vidro4d; tela.remove(); };
  bt.append(tela); bt.dataset.vidro4d = ""; tela.addEventListener("webglcontextlost", caiu); bt.addEventListener("pointerdown", baixo); bt.addEventListener("pointermove", move);
  window.addEventListener("scroll", rola, { passive: true }); window.addEventListener("deviceorientation", inclinar); document.addEventListener("visibilitychange", visivel);
  const ro = new ResizeObserver(medir), io = new IntersectionObserver(([e]) => { visto = !!e?.isIntersecting; visivel(); }), mo = new MutationObserver(() => acordar(500)); ro.observe(bt); io.observe(bt); mo.observe(bt, { attributes: true, attributeFilter: ["data-tom"] });
  return { acordar, animo: (n) => { anAlvo = n; acordar(300); }, fim: () => {
    vivo = false; dormir(); ro.disconnect(); io.disconnect(); mo.disconnect(); tela.removeEventListener("webglcontextlost", caiu); bt.removeEventListener("pointerdown", baixo); bt.removeEventListener("pointermove", move); window.removeEventListener("scroll", rola); window.removeEventListener("deviceorientation", inclinar); document.removeEventListener("visibilitychange", visivel); delete bt.dataset.vidro4d; tela.remove(); solta();
  } };
}
