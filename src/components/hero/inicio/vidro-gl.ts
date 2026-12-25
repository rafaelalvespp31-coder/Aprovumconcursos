import { gsap } from "@/motion/gsap";
import { corGL, densidade, desenhar, IRIS_GLSL, ligar, programa, semMovimento, TELA, type Lamina, type Prog } from "@/components/meu-estudo/laminas/motor";
import { estadoIris } from "./fundo-iris";

/**
 * Cartões de vidro líquido da página inicial. Cada cartão tem o seu canvas, que rola junto com o texto. Dois passos por quadro:
 * 1) o que está atrás do vidro (o diafragma do fundo, na posição real, mais o objeto 3D);
 * 2) o vidro: a distância até a borda dobra a imagem, separa as cores, acende a aresta; o botão é uma segunda lente.
 */
export const FOLGA = { x: 16, t: 20, b: 40 };

const CENA = `#version 300 es
precision highp float; uniform vec2 uTela, uOrig; uniform float uS; uniform sampler2D uObj; uniform vec4 uO; uniform float uGira; uniform vec3 uHalo; out vec4 o;${IRIS_GLSL}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS; vec3 c = iris(p + uOrig);
  vec2 q = p - uO.xy; c = mix(c, vec3(1.,.05,.02), uHalo.x*exp(-dot(q, q)/(uO.z*uO.z*.20)));
  float s = sin(uGira), k = cos(uGira); q = mat2(k, -s, s, k)*q/uO.z + .5; vec4 t = vec4(0.);
  if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) t = texture(uObj, q);
  o = vec4(c*(1. - t.a) + t.rgb, t.a);
}`;
const VIDRO = `#version 300 es
precision highp float; uniform vec2 uTela; uniform float uS; uniform sampler2D uTex; uniform vec4 uCx, uBt; uniform float uRaio, uMole, uT, uAperta, uVida, uClaro; uniform vec3 uToque, uFiltro, uFundo, uBtCor; uniform vec2 uDens, uLuz; out vec4 o;
vec4 am(vec2 p, float l){ return textureLod(uTex, vec2(p.x/uTela.x*uS, 1. - p.y/uTela.y*uS), l + log2(uS)); }
vec3 fosco(vec2 p, float l){ float e = exp2(l)*.85; return (am(p, l).rgb*2. + am(p + vec2(e, e*.4), l).rgb + am(p + vec2(-e, -e*.4), l).rgb + am(p + vec2(-e*.4, e), l).rgb + am(p + vec2(e*.4, -e), l).rgb)/6.; }
float cx(vec2 p, vec4 b, float r){ vec2 q = abs(p - b.xy) - b.zw + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float D(vec2 p){
  vec2 v = p - uCx.xy; float a = atan(v.y, v.x);
  return cx(p, uCx, min(uRaio, min(uCx.z, uCx.w))) + uMole*(sin(a*3. + uT*5.)*.6 + sin(a*5. - uT*3.6)*.4);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS; vec4 fr = am(p, 0.); float d = D(p);
  // fora do vidro: só o objeto e a sombra do cartão
  float ds = D(p - vec2(0., 13.)), sb = (.26*exp(-max(ds, 0.)/9.) + .14*exp(-max(d, 0.)/4.))*uVida;
  vec2 bo = min(p, uTela/uS - p); sb *= smoothstep(0., 20., min(bo.x, bo.y));
  vec4 fora = vec4(fr.rgb*fr.a, fr.a); fora.a += (1. - fora.a)*sb*.8;
  float m = smoothstep(.75, -.75, d)*uVida; vec3 v = vec3(0.);
  if (m > 0.) {
    vec2 g = normalize(vec2(D(p + vec2(1.,0.)) - D(p - vec2(1.,0.)), D(p + vec2(0.,1.)) - D(p - vec2(0.,1.))) + 1e-5);
    float bez = min(24., min(uCx.z, uCx.w)*.8), t = clamp(-d/bez, 0., 1.), k = pow(1. - t, 2.5), y = (p.y - uCx.y)/uCx.w*.5 + .5;
    vec2 off = -g*k*bez*1.25;
    vec2 tq = p - uToque.xy; float rt = length(tq), fa = rt - uToque.z*460., on = uToque.z < 0. ? 0. : sin(fa*.05)*exp(-pow(fa/76., 2.))*exp(-uToque.z*2.3);
    off += tq/max(rt, 1.)*on*30.;
    // ondulação lenta do líquido: dobra o que está atrás, nunca o texto
    off += vec2(sin(p.y*.021 + uT*.9), cos(p.x*.019 - uT*.7))*2.6;
    float ler = smoothstep(.56, .38, (p.x - uCx.x)/uCx.z*.5 + .5), l = mix(.15, 4.3, ler)*smoothstep(.0, .8, t);
    v.r = fosco(p + off*1.05, l).r; v.g = fosco(p + off, l).g; v.b = fosco(p + off*.95, l).b;
    // o objeto atravessa o vidro com a cor quase inteira; quem tinge é o que está em volta dele
    float ob_ = am(p + off, l).a*(1. - ler);
    float yy = dot(v, vec3(.3,.6,.1)); v = mix(vec3(yy), v, 1.2 + .15*ob_);
    float de = mix(uDens.x, uDens.y, ler)*(1. - .62*k)*(1. - .85*ob_);
    v = mix(v*mix(vec3(1.), uFiltro, (.84 + .16*ler)*(1. - .86*ob_)), uFundo, de); v *= 1. + .22*ob_;
    // volume: claro no alto, sombra interna embaixo, faixa de estúdio que corre com a luz
    v += mix(.10, .0, uClaro)*(1. - y)*(1. - y); v *= 1. - .16*smoothstep(.72, 1., y)*(1. - uClaro*.6);
    float fx = (p.x - uCx.x)*.9 + (p.y - uCx.y)*.5 - uLuz.x*uCx.z*2.2; v += .10*exp(-pow(fx/(uCx.z*.34), 2.))*(1. - ler*.6);
    // o botão: uma lente dentro do vidro
    float db = cx(p, uBt, uBt.w);
    if (db < 14.) {
      vec2 gb = normalize(vec2(cx(p + vec2(1.,0.), uBt, uBt.w) - cx(p - vec2(1.,0.), uBt, uBt.w), cx(p + vec2(0.,1.), uBt, uBt.w) - cx(p - vec2(0.,1.), uBt, uBt.w)) + 1e-5);
      float mb = smoothstep(.7, -.7, db), tb = clamp(-db/13., 0., 1.), kb = pow(1. - tb, 2.2), lb = dot(gb, uLuz.y < 0. ? normalize(uLuz) : vec2(-.5,-.85));
      v *= 1. - .30*exp(-max(cx(p - vec2(0., 5.), uBt, uBt.w), 0.)/6.)*(1. - mb);
      vec3 vb; vec2 ob = -gb*kb*(20. + 10.*uAperta) + off; vb.r = fosco(p + ob*1.12, 2.6).r; vb.g = fosco(p + ob, 2.6).g; vb.b = fosco(p + ob*.88, 2.6).b;
      vb = mix(vb*mix(vec3(1.), uFiltro, .5), uBtCor, .96 - .20*kb); vb += .10*(1. - (p.y - uBt.y)/uBt.w)*.5;
      vb += exp(-pow((db + 1.3)/1.05, 2.))*(.80*pow(max(lb, 0.), 1.5) + .42*pow(max(-lb, 0.), 2.4) + .14) + .16*exp(-pow((db + 8.)/4., 2.))*pow(max(lb, 0.), 2.);
      v = mix(v, vb + on*.05, mb);
    }
    vec2 L = normalize(vec2(-.55 + uLuz.x*.5, -.84)); float lz = dot(g, L);
    v += exp(-pow((d + 1.4)/1.1, 2.))*(.92*pow(max(lz, 0.), 1.5) + .55*pow(max(-lz, 0.), 2.4) + .16);
    v += .24*exp(-pow((d + 11.)/5.5, 2.))*pow(max(lz, 0.), 2.) + vec3(.10,.03,.02)*exp(-pow((d + 20.)/9., 2.))*pow(max(-lz, 0.), 1.4);
    v *= 1. - .20*exp(-pow((d + 6.)/5., 2.))*pow(max(-lz, 0.), 1.2);
    v += on*.08;
  }
  o = vec4(mix(fora.rgb, v, m), mix(fora.a, 1., m));
}`;

type RGB = [number, number, number];
interface Material { filtro: RGB; fundo: RGB; dens: [number, number]; bt: RGB; claro: number; halo: number }
/** Um só cristal para os três cartões: claro no tema claro, fumê no escuro. O vermelho fica nos objetos. */
const cristal = (escuro: boolean): Material => (escuro
  ? { filtro: [0.62, 0.63, 0.70], fundo: [0.085, 0.087, 0.102], dens: [0.10, 0.66], bt: [0.95, 0.95, 0.965], claro: 0, halo: 0 }
  : { filtro: [1, 1, 1], fundo: [0.985, 0.986, 0.992], dens: [0.14, 0.66], bt: [0.050, 0.050, 0.058], claro: 1, halo: 0 });
/** tamanho óptico de cada objeto, para os três pesarem igual, e o ajuste fino do centro */
const OBJETO: Record<string, { t: number; dy: number }> = { concursos: { t: 1, dy: -0.01 }, materias: { t: 1.04, dy: 0.0 }, "meu-estudo": { t: 0.95, dy: 0.0 } };

interface Peca { cena: Prog; vidro: Prog; fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number; objs: Map<string, WebGLTexture> }
const pecas = new WeakMap<WebGL2RenderingContext, Peca | null>();
function pecaDe(gl: WebGL2RenderingContext): Peca | null {
  if (!pecas.has(gl)) {
    const cena = programa(gl, TELA, CENA), vidro = programa(gl, TELA, VIDRO);
    pecas.set(gl, cena && vidro ? { cena, vidro, fbo: gl.createFramebuffer()!, tex: gl.createTexture()!, w: 0, h: 0, objs: new Map() } : null);
  }
  return pecas.get(gl)!;
}

/** As lâminas do Meu Estudo, desenhadas pelo mesmo motor e usadas como objeto atrás do vidro. */
function leque(cv: HTMLCanvasElement, a: number) {
  const L: Lamina[] = [], N = 9, cor = corGL("#f00a04");
  for (let i = 0; i < N; i++) {
    const d = i - (N - 1) / 2, viva = i === 5 ? 1 : 0;
    L.push({ p: [d * (0.10 + 0.115 * a) * 0.92, 0.5 + viva * 0.16 * a, -d * (0.10 + 0.05 * a)], w: 0.78, h: 1, esp: 0.036, raio: 0.09, ry: -0.86 + d * 0.035 * a + viva * 0.34 * a, rx: 0, cor, luz: i < 5 ? 1 : 0, viva, opaca: 1 });
  }
  desenhar(cv, { laminas: L, brilho: a * 0.5, cam: { de: [-0.5, 1.32, 3.7], para: [0.02, 0.50, 0], fov: 0.44 } });
}

interface Cartao { el: HTMLElement; cv: HTMLCanvasElement; bt: HTMLElement; id: string; obj: TexImageSource | null; sujo: boolean; visivel: boolean; W: number; H: number; b: [number, number, number, number]; e: { nasce: number; mole: number; aperta: number; mx: number; my: number; abre: number; vida: number }; toque: [number, number, number]; pronto: boolean; tl: gsap.core.Timeline | null }

export function montarVidros(raiz: HTMLElement): () => void {
  if (!ligar()) return () => {};
  const calmo = semMovimento(), leve = document.documentElement.hasAttribute("data-leve"), solto: (() => void)[] = [];
  let raf = 0, vivo = true, lentos = 0, economia = leve, ant = 0, yAnt = window.scrollY, veloc = 0, T = 0;
  const cards: Cartao[] = [...raiz.querySelectorAll<HTMLElement>(".in-card")].map((el) => ({
    el, cv: el.querySelector("canvas")!, bt: el.querySelector<HTMLElement>(".in-acao")!, id: el.dataset.card!, obj: null, sujo: false, visivel: false, W: 0, H: 0, b: [0, 0, 0, 0],
    e: { nasce: calmo ? 1 : 0, mole: 0, aperta: 0, mx: 0, my: 0, abre: calmo ? 0.8 : 0, vida: calmo ? 1 : 0 }, toque: [0, 0, -1], pronto: false, tl: null,
  }));

  const pintar = (c: Cartao) => {
    const m = ligar(), ctx = c.cv.getContext("2d"); if (!m || !ctx || !c.obj || !c.W) return;
    const { gl } = m, pc = pecaDe(gl), w = c.cv.width, h = c.cv.height; if (!pc) return;
    const r = c.cv.getBoundingClientRect(), zoom = r.width / c.cv.clientWidth || 1, S = w / c.cv.clientWidth, e = c.e;
    if (c.id === "meu-estudo" && c.obj instanceof HTMLCanvasElement && c.sujo) leque(c.obj, e.abre);
    if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
    if (pc.w !== w || pc.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, pc.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pc.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pc.tex, 0); pc.w = w; pc.h = h;
    }
    let to = pc.objs.get(c.id);
    if (!to || c.sujo) {
      if (!to) { to = gl.createTexture()!; pc.objs.set(c.id, to); }
      gl.bindTexture(gl.TEXTURE_2D, to); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.obj); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      c.sujo = false;
    }
    const mt = cristal(estadoIris.escuro), O = OBJETO[c.id]!, pos = Math.max(-1, Math.min(1, ((r.top + r.height / 2) / window.innerHeight - 0.5) * 1.4));
    const alt = Math.min(c.H, c.b[1] + c.b[3] + 20), lado = Math.min(alt * 0.74, c.W * 0.36); // o objeto cabe inteiro na coluna da direita, na altura do texto
    const sobe = calmo ? 0 : pos * 7 + (1 - e.nasce) * 22, gira = calmo ? 0 : pos * -0.05 + e.mx * 0.05;
    gl.disable(gl.BLEND); gl.viewport(0, 0, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pc.fbo); gl.useProgram(pc.cena.p); const u = pc.cena.u;
    gl.uniform2f(u("uTela"), w, h); gl.uniform1f(u("uS"), S); gl.uniform2f(u("uOrig"), r.left / zoom, r.top / zoom);
    gl.uniform2f(u("uC"), estadoIris.cx, estadoIris.cy); gl.uniform1f(u("uR"), Math.max(1, estadoIris.r)); gl.uniform1f(u("uRola"), estadoIris.rola); gl.uniform1f(u("uEscuro"), estadoIris.escuro ? 1 : 0); gl.uniform1f(u("uVoz"), estadoIris.voz);
    gl.uniform4f(u("uO"), FOLGA.x + c.W - lado * 0.5 - 24 + e.mx * -7, FOLGA.t + alt * (0.5 + O.dy) + sobe + e.my * -5, lado * O.t, 0); gl.uniform1f(u("uGira"), gira);
    gl.uniform3f(u("uHalo"), mt.halo * e.vida * (0.62 + 0.38 * Math.sin(T * 3.6)), 0, 0); gl.uniform1i(u("uObj"), 0);
    gl.bindTexture(gl.TEXTURE_2D, to); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, pc.tex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(pc.vidro.p); const v = pc.vidro.u, n = e.nasce;
    // a gota: nasce pequena no alto e se estica até virar cartão
    const lw = c.W / 2 * (0.20 + 0.80 * n), lh = c.H / 2 * (0.16 + 0.84 * n);
    gl.uniform2f(v("uTela"), w, h); gl.uniform1f(v("uS"), S); gl.uniform1i(v("uTex"), 0);
    gl.uniform4f(v("uCx"), FOLGA.x + c.W / 2, FOLGA.t + c.H / 2 - (1 - n) * c.H * 0.20, lw, lh); gl.uniform1f(v("uRaio"), 30 + (1 - n) * 70);
    gl.uniform1f(v("uMole"), e.mole + (calmo || economia ? 0 : 0.35) + Math.min(2.4, Math.abs(veloc) * 0.8)); gl.uniform1f(v("uT"), T); gl.uniform1f(v("uAperta"), e.aperta); gl.uniform1f(v("uVida"), Math.min(1, e.vida * 1.4)); gl.uniform1f(v("uClaro"), mt.claro);
    const [bx, by, bw, bh] = c.b, q = 1 - e.aperta * 0.03; gl.uniform4f(v("uBt"), FOLGA.x + bx + bw / 2, FOLGA.t + by + bh / 2, Math.max(0.01, (bw / 2) * q * Math.max(0, n * 1.6 - 0.6)), Math.max(0.01, (bh / 2) * q * Math.max(0, n * 1.6 - 0.6)));
    gl.uniform3f(v("uToque"), ...c.toque); gl.uniform3f(v("uFiltro"), ...mt.filtro); gl.uniform3f(v("uFundo"), ...mt.fundo); gl.uniform3f(v("uBtCor"), ...mt.bt); gl.uniform2f(v("uDens"), ...mt.dens);
    gl.uniform2f(v("uLuz"), pos * 0.9 + e.mx * 1.2, -0.84);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.globalCompositeOperation = "copy"; ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h);
    if (!c.pronto) { c.pronto = true; c.el.dataset.gl = ""; }
  };

  const quadro = (t: number) => {
    raf = 0; if (!vivo) return;
    if (ant && !economia) { lentos = t - ant > 27 ? lentos + 1 : Math.max(0, lentos - 0.5); if (lentos > 28) { economia = true; medir(); } } // aparelho não acompanha: menos resolução e sem movimento em repouso
    const dt = Math.min(0.05, ant ? (t - ant) / 1000 : 0.016), y = window.scrollY; ant = t;
    // o líquido segue vivo a 30 quadros por segundo no cartão que está no centro; rolando ou tocando, vai na taxa da tela
    const rola = Math.abs(y - yAnt); veloc += ((y - yAnt) / (dt * 1000) - veloc) * 0.25; yAnt = y; T += dt;
    const naTela = cards.filter((c) => c.visivel); let agir = rola > 0 || Math.abs(veloc) > 0.02;
    for (const c of naTela) { if (c.toque[2] >= 0) { c.toque[2] += dt; if (c.toque[2] > 1.9) c.toque[2] = -1; else agir = true; } if (c.tl?.isActive() || gsap.isTweening(c.e)) agir = true; }
    par = !par;
    if (agir || !calmo) {
      const meio = window.innerHeight / 2, centro = naTela.reduce<Cartao | null>((a, c) => { const r = c.el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - meio); return !a || d < dist ? ((dist = d), c) : a; }, null); dist = 1e9;
      for (const c of naTela) if (agir || pedido || (!economia && par && (c === centro || window.innerWidth > 999))) pintar(c);
    }
    pedido = false;
    if (naTela.length && !calmo && (!economia || agir)) raf = requestAnimationFrame(quadro); else ant = 0;
  };
  let par = false, pedido = false, dist = 1e9;
  const pedir = () => { pedido = true; if (calmo) { cards.forEach((c) => c.visivel && pintar(c)); return; } raf ||= requestAnimationFrame(quadro); };
  const medir = () => {
    for (const c of cards) {
      c.W = c.el.offsetWidth; c.H = c.el.offsetHeight; c.b = [c.bt.offsetLeft, c.bt.offsetTop, c.bt.offsetWidth, c.bt.offsetHeight];
      const S = economia ? 1 : window.innerWidth > 999 ? Math.min(1.5, densidade()) : Math.min(1.75, densidade()), w = Math.round((c.W + FOLGA.x * 2) * S), h = Math.round((c.H + FOLGA.t + FOLGA.b) * S);
      if (c.cv.width !== w || c.cv.height !== h) { c.cv.width = w; c.cv.height = h; if (c.visivel) pintar(c); }
    }
  };
  const nascer = (c: Cartao) => {
    if (c.tl || calmo) return;
    c.tl = gsap.timeline({ onStart: pedir }).to(c.e, { vida: 1, duration: 0.25, ease: "none" }, 0).to(c.e, { nasce: 1, duration: 1.25, ease: "elastic.out(1,0.72)" }, 0.02).fromTo(c.e, { mole: 6 }, { mole: 0, duration: 1.5, ease: "power2.out" }, 0.02)
      .to(c.e, { abre: 0.8, duration: 1.2, ease: "power2.out", onUpdate: () => { if (c.id === "meu-estudo") c.sujo = true; } }, 0.25)
      .fromTo(c.el.querySelectorAll(".in-nome,.in-texto,.in-extras,.in-acao"), { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.06, ease: "power3.out", clearProps: "transform" }, 0.38);
  };
  if (!calmo) gsap.set(raiz.querySelectorAll(".in-nome,.in-texto,.in-extras,.in-acao"), { autoAlpha: 0 });

  const io = new IntersectionObserver((xs) => {
    for (const x of xs) { const c = cards.find((k) => k.el === x.target); if (!c) continue; c.visivel = x.isIntersecting; if (x.intersectionRatio > 0.16 && c.obj) nascer(c); if (c.visivel) pedir(); }
  }, { threshold: [0, 0.18, 0.4], rootMargin: "40px 0px 40px 0px" });
  for (const c of cards) {
    const src = c.cv.dataset.objeto;
    const chegou = () => { c.sujo = true; if (!vivo) return; const r = c.el.getBoundingClientRect(); if (r.top < window.innerHeight * 0.84 && r.bottom > 0) nascer(c); pedir(); };
    if (src) { const i = new Image(); i.onload = () => { c.obj = i; chegou(); }; i.onerror = () => { gsap.set(c.el.querySelectorAll(".in-nome,.in-texto,.in-extras,.in-acao"), { clearProps: "all" }); }; i.src = src; }
    else { const k = document.createElement("canvas"); k.width = k.height = 480; c.obj = k; leque(k, c.e.abre); chegou(); }
    const local = (ev: PointerEvent) => { const r = c.el.getBoundingClientRect(), z = r.width / c.el.offsetWidth || 1; return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z] as const; };
    const baixo = (ev: PointerEvent) => { const [x, y] = local(ev); c.toque = [FOLGA.x + x, FOLGA.t + y, 0]; gsap.to(c.e, { aperta: 1, duration: 0.12, overwrite: "auto" }); pedir(); };
    const solta = () => { gsap.to(c.e, { aperta: 0, duration: 0.7, ease: "elastic.out(1,0.45)", overwrite: "auto" }); pedir(); };
    const move = (ev: PointerEvent) => { if (ev.pointerType !== "mouse") return; const [x, y] = local(ev); gsap.to(c.e, { mx: x / c.W - 0.5, my: y / c.H - 0.5, duration: 0.7, ease: "power2.out", overwrite: "auto" }); pedir(); };
    const sai = () => { gsap.to(c.e, { mx: 0, my: 0, aperta: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" }); pedir(); };
    c.el.addEventListener("pointerdown", baixo); c.el.addEventListener("pointerup", solta); c.el.addEventListener("pointercancel", sai); c.el.addEventListener("pointermove", move); c.el.addEventListener("pointerleave", sai);
    solto.push(() => { c.el.removeEventListener("pointerdown", baixo); c.el.removeEventListener("pointerup", solta); c.el.removeEventListener("pointercancel", sai); c.el.removeEventListener("pointermove", move); c.el.removeEventListener("pointerleave", sai); });
    io.observe(c.el);
  }
  const ro = new ResizeObserver(medir); cards.forEach((c) => ro.observe(c.el)); medir();
  estadoIris.aviso = pedir;
  return () => {
    vivo = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); solto.forEach((f) => f()); if (estadoIris.aviso === pedir) estadoIris.aviso = null;
    cards.forEach((c) => { c.tl?.kill(); gsap.killTweensOf(c.e); delete c.el.dataset.gl; });
    gsap.set(raiz.querySelectorAll(".in-nome,.in-texto,.in-extras,.in-acao"), { clearProps: "all" });
    const m = ligar(), pc = m && pecas.get(m.gl); if (m && pc) { pc.objs.forEach((t) => m.gl.deleteTexture(t)); pc.objs.clear(); }
  };
}
